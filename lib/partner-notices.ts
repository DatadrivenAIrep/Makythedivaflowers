// The text that tells a partner funeral home its commission report is ready.
import "server-only";
import { randomUUID } from "node:crypto";
import { commissionMoney, monthName } from "@/lib/commission-format";
import { getStatement } from "@/lib/commission-statements";
import { phoneOptedOut } from "@/lib/customer-storage";
import { getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { withTransaction } from "@/lib/db-tx";
import { readPartner } from "@/lib/funeral-partners";
import { listPeople, portalOpen } from "@/lib/partner-people";
import { partnerPhone10 } from "@/lib/partner-phone";
import { siteBaseUrl } from "@/lib/site-url";
import { shopDateStr } from "@/lib/tv-slots";
import { twilioDryRun, twilioSmsEnabled } from "@/lib/twilio-config";
import { sendSms } from "@/lib/twilio-server";
import type { PartnerPerson } from "@/types/funeral-partner";
import type { Locale } from "@/types/locale";

const REPEAT_AFTER_MS = 10 * 60_000;
/** Twilio's code for a number that replied STOP. */
const UNSUBSCRIBED = "21610";
/** Saved as the error of every test-mode row: nobody was really told, or failed to be. */
const TEST_MODE = "dry_run";

/** The last real attempt for each person of a report, whether or not they still have access. */
export type NoticeSummary = {
  statementId: string;
  people: { name: string; outcome: "sent" | "unconfirmed" | "failed" | "skipped"; at: string; hasAccess: boolean }[];
};
export type NoticeResult = {
  sent: number; skipped: number; failed: number; recent: number;
  /** No clear answer from Twilio: it may have gone out. */
  unknown: number;
  /** Of `recent`, those whose earlier notice was never confirmed. */
  recentUnconfirmed: number;
  /** Asked for by id, but without access any more. */
  gone: number;
  /** Twilio's test mode was on: `sent` counts who would have got it, and nothing went out. */
  dryRun: boolean;
};

type NoticeErrorCode = "sms_disabled" | "not_found" | "statement_void" | "portal_closed" | "no_people";

export class NoticeError extends Error {
  code: NoticeErrorCode;
  constructor(code: NoticeErrorCode) {
    super(code);
    this.name = "NoticeError";
    this.code = code;
  }
}

/** Plain characters only: one accent or a real minus sign doubles what the SMS costs. */
export function noticeText(s: { number: string; month: string; totalCents: number }, slug: string, locale: Locale): string {
  const month = monthName(s.month, locale);
  const money = commissionMoney(Math.abs(s.totalCents), locale);
  const url = `${siteBaseUrl()}/${locale}/partners/${slug}/reports`;
  if (locale === "es") {
    const total = s.totalCents > 0 ? money : `sin pago esta vez${s.totalCents < 0 ? ` (-${money} pasa al siguiente)` : ""}`;
    return `Maky The Diva Flowers: ya puedes ver tu reporte de comisiones ${s.number} de ${month}, ${total}. ${url} Responde STOP para no recibir mas.`;
  }
  const total = s.totalCents > 0 ? money : `with no payment this time${s.totalCents < 0 ? ` (-${money} carries over)` : ""}`;
  return `Maky The Diva Flowers: your ${month} commission report ${s.number} is ready, ${total}. See it at ${url} Reply STOP to opt out.`;
}

const phoneKey = (phone: string) => partnerPhone10(phone) ?? phone;

type Reserved = { noticeId: string; person: PartnerPerson; text: string };

/** Everyone who gets it now, each with a `sending` row already saved. */
function reserve(statementId: string, now: Date, dryRun: boolean, personIds?: string[]):
  { reserved: Reserved[]; recent: number; recentUnconfirmed: number; gone: number } {
  runMigrations();
  return withTransaction(() => {
    const statement = getStatement(statementId);
    if (!statement) throw new NoticeError("not_found");
    if (statement.status === "void") throw new NoticeError("statement_void");
    const home = readPartner(statement.homeId);
    if (!home?.slug || !portalOpen(home, shopDateStr(now))) throw new NoticeError("portal_closed");

    const byPhone = new Map<string, PartnerPerson>();
    const people = listPeople(home.id);
    for (const p of people) {
      if ((!personIds || personIds.includes(p.id)) && !byPhone.has(phoneKey(p.phone))) byPhone.set(phoneKey(p.phone), p);
    }
    if (byPhone.size === 0) throw new NoticeError("no_people");
    const gone = [...new Set(personIds)].filter((id) => !people.some((p) => p.id === id)).length;

    const db = getDb();
    // By phone, not by person: someone removed and added again is still the same reader.
    // A test-mode notice reached nobody, so it only holds back another test.
    const told = db.prepare(
      `SELECT p.phone, n.status FROM commission_statement_notices n JOIN funeral_home_people p ON p.id = n.person_id
        WHERE n.statement_id = ? AND n.created_at > ?
          AND n.status IN ('sending', 'sent') AND (n.error IS NOT '${TEST_MODE}' OR ? = 1)`,
    ).all(statementId, new Date(now.getTime() - REPEAT_AFTER_MS).toISOString(), dryRun ? 1 : 0) as { phone: string; status: string }[];
    const toldRecently = new Set(told.map((r) => phoneKey(r.phone)));
    const unconfirmed = new Set(told.filter((r) => r.status === "sending").map((r) => phoneKey(r.phone)));
    const insert = db.prepare(
      "INSERT INTO commission_statement_notices (id, statement_id, person_id, status, error, created_at) VALUES (?, ?, ?, 'sending', ?, ?)",
    );
    const reserved: Reserved[] = [];
    let recent = 0, recentUnconfirmed = 0;
    for (const [phone, person] of byPhone) {
      if (toldRecently.has(phone)) {
        recent++;
        if (unconfirmed.has(phone)) recentUnconfirmed++;
        continue;
      }
      const noticeId = randomUUID();
      insert.run(noticeId, statementId, person.id, dryRun ? TEST_MODE : null, now.toISOString());
      reserved.push({ noticeId, person, text: noticeText(statement, home.slug, person.locale) });
    }
    return { reserved, recent, recentUnconfirmed, gone };
  });
}

/** A short code, never Twilio's own message: that one can carry the number. */
function errorCode(e: unknown): string {
  const { code, status, name } = (e ?? {}) as { code?: unknown; status?: unknown; name?: unknown };
  return String(code ?? status ?? name ?? "unknown").slice(0, 40);
}

/** What stops a text before anything is asked of Twilio. */
const NOT_ASKED: Record<string, string> = {
  twilio_not_configured: "twilio_not_configured",
  twilio_from_missing: "twilio_from_missing",
  "accountSid must start with AC": "twilio_account_invalid",
};

type Outcome = { result: "sent" | "skipped" | "failed" | "unknown"; error?: string };

/** `failed` only when it surely did not go out, since that can be repeated at once. */
function sendError(e: unknown): Outcome {
  const { code, status, message } = (e ?? {}) as { code?: unknown; status?: unknown; message?: unknown };
  const ours = typeof message === "string" ? NOT_ASKED[message] : undefined;
  if (ours) return { result: "failed", error: ours };
  const error = errorCode(e);
  // 408 is a timeout too. Twilio's codes are numbers; a dropped connection's is text («ECONNRESET»).
  const rejected = typeof status === "number" ? status >= 400 && status < 500 && status !== 408 : typeof code === "number";
  if (!rejected) return { result: "unknown", error };
  return { result: error === UNSUBSCRIBED ? "skipped" : "failed", error };
}

async function send({ person, text }: Reserved, dryRun: boolean): Promise<Outcome> {
  try {
    if (phoneOptedOut(person.phone)) return { result: "skipped", error: "opted_out" };
  } catch (e) {
    return { result: "failed", error: errorCode(e) };
  }
  if (!partnerPhone10(person.phone)) return { result: "failed", error: "phone_invalid" };
  if (dryRun) return { result: "sent" };
  try {
    await sendSms(person.phone, text);
    return { result: "sent" };
  } catch (e) {
    return sendError(e);
  }
}

/**
 * Texts each person of the home, once per phone; with `personIds`, only those
 * of them who still have access. The rows are saved before anything is sent, so
 * a second tap finds them. If the server dies midway, or nobody knows whether a
 * text went out, they stay `sending` and hold back a repeat for ten minutes.
 */
export async function notifyStatement(statementId: string, now: Date = new Date(), personIds?: string[]): Promise<NoticeResult> {
  if (!twilioSmsEnabled()) throw new NoticeError("sms_disabled");
  const dryRun = twilioDryRun();
  const { reserved, ...before } = reserve(statementId, now, dryRun, personIds);
  const result: NoticeResult = { sent: 0, skipped: 0, failed: 0, unknown: 0, ...before, dryRun };
  const log = (event: string, r: Reserved, error: string) =>
    console.error(JSON.stringify({ event, statementId, personId: r.person.id, error }));

  await Promise.all(reserved.map(async (r) => {
    const { result: came, error } = await send(r, dryRun);
    result[came]++;
    if (came === "failed" || came === "unknown") log(`partner_notice_${came}`, r, error ?? "unknown");
    const status = came === "unknown" ? "sending" : came;
    try {
      getDb().prepare("UPDATE commission_statement_notices SET status = ?, error = ? WHERE id = ?")
        .run(status, dryRun ? TEST_MODE : error ?? null, r.noticeId);
    } catch (e) {
      // It stays `sending`: what happened is still told, and a repeat waits.
      log("partner_notice_not_saved", r, errorCode(e));
    }
  }));
  return result;
}

/** A later attempt replaces an earlier one; what was not confirmed stays so, however long ago. */
export function listNotices(homeId: string): NoticeSummary[] {
  runMigrations();
  const rows = getDb()
    .prepare(
      `SELECT n.statement_id AS statementId, p.name, p.phone, n.status, n.created_at AS at
         FROM commission_statement_notices n
         JOIN commission_statements s ON s.id = n.statement_id
         JOIN funeral_home_people p ON p.id = n.person_id
        WHERE s.home_id = ? AND n.error IS NOT '${TEST_MODE}'
        ORDER BY n.created_at, n.rowid`,
    )
    .all(homeId) as { statementId: string; name: string; phone: string; status: "sending" | "sent" | "skipped" | "failed"; at: string }[];
  const inside = new Set(listPeople(homeId).map((p) => phoneKey(p.phone)));
  const reports = new Map<string, Map<string, NoticeSummary["people"][number]>>();
  for (const { statementId, name, phone, status, at } of rows) {
    const people = reports.get(statementId) ?? new Map();
    const key = phoneKey(phone);
    reports.set(statementId, people.set(key, {
      name, outcome: status === "sending" ? "unconfirmed" : status, at, hasAccess: inside.has(key),
    }));
  }
  return [...reports].map(([statementId, people]) => ({ statementId, people: [...people.values()] }));
}

/**
 * Whether this number asked for no messages. The shop only records a STOP from
 * someone it has as a customer; for the rest, Twilio's last answer tells.
 */
export function askedForNoTexts(phone: string): boolean {
  if (phoneOptedOut(phone)) return true;
  const last = getDb()
    .prepare(
      `SELECT n.error FROM commission_statement_notices n JOIN funeral_home_people p ON p.id = n.person_id
        WHERE p.phone = ? AND n.error IS NOT '${TEST_MODE}' ORDER BY n.created_at DESC, n.rowid DESC LIMIT 1`,
    )
    .get(phone) as { error: string | null } | undefined;
  return last?.error === UNSUBSCRIBED;
}
