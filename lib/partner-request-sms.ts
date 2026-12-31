// The text that takes a family to review and pay for what the funeral home chose.
import "server-only";
import { randomUUID } from "node:crypto";
import { getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { withTransaction } from "@/lib/db-tx";
import { readPartner } from "@/lib/funeral-partners";
import { RequestError, getRequest } from "@/lib/partner-requests";
import { TEST_MODE, errorCode, textPerson } from "@/lib/partner-sms";
import { plainSms } from "@/lib/sms-plain";
import { siteBaseUrl } from "@/lib/site-url";
import { twilioDryRun, twilioSmsEnabled } from "@/lib/twilio-config";

export const MAX_RESENDS = 3;
const WAIT_MS = 2 * 60_000;
const WAIT_UNCONFIRMED_MS = 10 * 60_000;
const NAME_MAX = 40;

export type SendState = {
  /** Of the last attempt. */
  outcome: "sent" | "blocked" | "failed" | "unconfirmed" | "not_sent";
  resendsLeft: number;
  /** Null when it can go now, or when no resends are left. */
  canResendAt: string | null;
};

type Row = { status: "sending" | "sent" | "skipped" | "failed"; created_at: string };

const OUTCOME = { sending: "unconfirmed", sent: "sent", skipped: "blocked", failed: "failed" } as const;

export function requestUrl(code: string): string {
  return `${siteBaseUrl()}/p/${code}`;
}

export function requestText(homeName: string, code: string, locale: "en" | "es"): string {
  const home = plainSms(homeName).slice(0, NAME_MAX).trim();
  const url = requestUrl(code);
  return locale === "es"
    ? `Maky The Diva Flowers: ${home || "La funeraria"} preparo un pedido de flores para usted. Reviselo y pague aqui: ${url} Preguntas? 516 484 3456. Responda STOP para no recibir mas.`
    : `Maky The Diva Flowers: ${home || "The funeral home"} prepared a flower order for you. Review it and pay here: ${url} Questions? 516 484 3456. Reply STOP to opt out.`;
}

/** A test-mode send reached nobody, so it only counts while test mode is on. */
function readState(requestId: string, now: Date, dryRun: boolean): SendState {
  const rows = getDb()
    .prepare(
      `SELECT status, created_at FROM partner_request_sends
        WHERE request_id = ? AND (error IS NOT '${TEST_MODE}' OR ? = 1) ORDER BY created_at, rowid`,
    )
    .all(requestId, dryRun ? 1 : 0) as Row[];
  // One without confirmation may have gone out, so it counts too.
  const out = rows.filter((r) => r.status === "sent" || r.status === "sending");
  const resendsLeft = Math.max(0, MAX_RESENDS - Math.max(0, out.length - 1));
  const free = Math.max(0, ...out.map((r) =>
    Date.parse(r.created_at) + (r.status === "sending" ? WAIT_UNCONFIRMED_MS : WAIT_MS)));
  const last = rows.at(-1);
  return {
    outcome: last ? OUTCOME[last.status] : "not_sent",
    resendsLeft,
    canResendAt: resendsLeft > 0 && free > now.getTime() ? new Date(free).toISOString() : null,
  };
}

export function sendState(requestId: string, now: Date = new Date()): SendState {
  runMigrations();
  return readState(requestId, now, twilioDryRun());
}

type Reserved = { sendId: string; phone: string; text: string };

/** Saves the `sending` row; null when nothing may go now: SMS off, too soon, or no resends left. */
function reserve(requestId: string, actor: string, now: Date, dryRun: boolean): Reserved | null {
  return withTransaction(() => {
    const request = getRequest(requestId, now);
    if (!request) throw new RequestError("not_found");
    const home = readPartner(request.homeId);
    if (home?.status !== "active") throw new RequestError("not_active");
    if (request.state !== "waiting") throw new RequestError("not_waiting");
    if (!twilioSmsEnabled()) return null;
    const { resendsLeft, canResendAt } = readState(requestId, now, dryRun);
    if (resendsLeft === 0 || canResendAt) return null;

    const sendId = randomUUID();
    const text = requestText(home.name, request.code, request.payer.locale);
    getDb()
      .prepare(
        `INSERT INTO partner_request_sends (id, request_id, status, error, body, actor, created_at)
         VALUES (?, ?, 'sending', ?, ?, ?, ?)`,
      )
      .run(sendId, requestId, dryRun ? TEST_MODE : null, text, actor, now.toISOString());
    return { sendId, phone: request.payer.phone, text };
  });
}

/**
 * Texts the link to whoever pays. Too soon, or without resends left, it sends
 * nothing and gives back how things stand. The row is saved before the text goes
 * out, so a second tap finds it, and it stays `sending` while nobody knows if it did.
 */
export async function sendRequestLink(requestId: string, actor: string, now: Date = new Date()): Promise<SendState> {
  return (await attemptRequestLink(requestId, actor, now)).state;
}

/** The same, saying whether this very call sent something: `sent` is also true when it may have gone out. */
export async function attemptRequestLink(
  requestId: string,
  actor: string,
  now: Date = new Date(),
): Promise<{ state: SendState; sent: boolean }> {
  runMigrations();
  const dryRun = twilioDryRun();
  const reserved = reserve(requestId, actor, now, dryRun);
  if (!reserved) {
    const state = readState(requestId, now, dryRun);
    return { state: twilioSmsEnabled() ? state : { ...state, outcome: "not_sent" }, sent: false };
  }
  const log = (event: string, error: string) =>
    console.error(JSON.stringify({ event, requestId, sendId: reserved.sendId, error }));

  const { result, error } = await textPerson(reserved.phone, reserved.text, dryRun);
  if (result === "failed" || result === "unknown") log(`partner_request_sms_${result}`, error ?? "unknown");
  const status = result === "unknown" ? "sending" : result;
  try {
    getDb().prepare("UPDATE partner_request_sends SET status = ?, error = ? WHERE id = ?")
      .run(status, dryRun ? TEST_MODE : error ?? null, reserved.sendId);
  } catch (e) {
    // It stays `sending`: what happened is still told, and a repeat waits.
    log("partner_request_sms_not_saved", errorCode(e));
  }
  return {
    state: { ...readState(requestId, now, dryRun), outcome: OUTCOME[status] },
    sent: status === "sent" || status === "sending",
  };
}
