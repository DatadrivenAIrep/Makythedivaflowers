// The text that tells a partner funeral home its commission report is ready.
import "server-only";
import { randomUUID } from "node:crypto";
import { commissionMoney, monthName } from "@/lib/commission-format";
import { getStatement } from "@/lib/commission-statements";
import { getByPhoneUS } from "@/lib/customer-storage";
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

export type NoticeSummary = { statementId: string; sent: number; lastAt: string };
export type NoticeResult = {
  sent: number; skipped: number; failed: number; recent: number;
  /** No clear answer from Twilio: it may have gone out. */
  unknown: number;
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
function reserve(statementId: string, now: Date, dryRun: boolean, personIds?: string[]): { reserved: Reserved[]; recent: number } {
  runMigrations();
  return withTransaction(() => {
    const statement = getStatement(statementId);
    if (!statement) throw new NoticeError("not_found");
    if (statement.status === "void") throw new NoticeError("statement_void");
    const home = readPartner(statement.homeId);
    if (!home?.slug || !portalOpen(home, shopDateStr(now))) throw new NoticeError("portal_closed");

    const byPhone = new Map<string, PartnerPerson>();
    for (const p of listPeople(home.id)) {
      if ((!personIds || personIds.includes(p.id)) && !byPhone.has(phoneKey(p.phone))) byPhone.set(phoneKey(p.phone), p);
    }
    if (byPhone.size === 0) throw new NoticeError("no_people");

    const db = getDb();
    // By phone, not by person: someone removed and added again is still the same reader.
    // A test-mode notice reached nobody, so it only holds back another test.
    const told = db.prepare(
      `SELECT p.phone FROM commission_statement_notices n JOIN funeral_home_people p ON p.id = n.person_id
        WHERE n.statement_id = ? AND n.created_at > ?
          AND (n.status = 'sending' OR (n.status = 'sent' AND (n.error IS NULL OR ? = 1)))`,
    ).all(statementId, new Date(now.getTime() - REPEAT_AFTER_MS).toISOString(), dryRun ? 1 : 0) as { phone: string }[];
    const toldRecently = new Set(told.map((r) => phoneKey(r.phone)));
    const insert = db.prepare(
      "INSERT INTO commission_statement_notices (id, statement_id, person_id, status, created_at) VALUES (?, ?, ?, 'sending', ?)",
    );
    const reserved: Reserved[] = [];
    let recent = 0;
    for (const [phone, person] of byPhone) {
      if (toldRecently.has(phone)) {
        recent++;
        continue;
      }
      const noticeId = randomUUID();
      insert.run(noticeId, statementId, person.id, now.toISOString());
      reserved.push({ noticeId, person, text: noticeText(statement, home.slug, person.locale) });
    }
    return { reserved, recent };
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
  // Twilio's codes are numbers; a dropped connection's is text («ECONNRESET»).
  const rejected = typeof status === "number" ? status >= 400 && status < 500 : typeof code === "number";
  if (!rejected) return { result: "unknown", error };
  return { result: error === UNSUBSCRIBED ? "skipped" : "failed", error };
}

async function send({ person, text }: Reserved, dryRun: boolean): Promise<Outcome> {
  try {
    if (getByPhoneUS(person.phone)?.messagingChannel === "none") return { result: "skipped", error: "opted_out" };
  } catch (e) {
    return { result: "failed", error: errorCode(e) };
  }
  if (!partnerPhone10(person.phone)) return { result: "failed", error: "phone_invalid" };
  if (dryRun) return { result: "sent", error: "dry_run" };
  try {
    await sendSms(person.phone, text);
    return { result: "sent" };
  } catch (e) {
    return sendError(e);
  }
}

/**
 * Texts each person of the home, once per phone. The rows are saved before
 * anything is sent, so a second tap finds them; if the server dies midway,
 * or nobody knows whether a text went out, they stay `sending` and hold back a
 * repeat for ten minutes. With `personIds`, only
 * those of them who still have access.
 */
export async function notifyStatement(statementId: string, now: Date = new Date(), personIds?: string[]): Promise<NoticeResult> {
  if (!twilioSmsEnabled()) throw new NoticeError("sms_disabled");
  const dryRun = twilioDryRun();
  const { reserved, recent } = reserve(statementId, now, dryRun, personIds);
  const result: NoticeResult = { sent: 0, skipped: 0, failed: 0, unknown: 0, recent, dryRun };
  const log = (event: string, r: Reserved, error: string) =>
    console.error(JSON.stringify({ event, statementId, personId: r.person.id, error }));

  await Promise.all(reserved.map(async (r) => {
    const { result: came, error } = await send(r, dryRun);
    result[came]++;
    if (came === "failed" || came === "unknown") log(`partner_notice_${came}`, r, error ?? "unknown");
    const status = came === "unknown" ? "sending" : came;
    try {
      getDb().prepare("UPDATE commission_statement_notices SET status = ?, error = ? WHERE id = ?").run(status, error ?? null, r.noticeId);
    } catch (e) {
      // It stays `sending`: what happened is still told, and a repeat waits.
      log("partner_notice_not_saved", r, errorCode(e));
    }
  }));
  return result;
}

/** How many people were told about each report, and when it was last done. */
export function listNotices(homeId: string): NoticeSummary[] {
  runMigrations();
  const rows = getDb()
    .prepare(
      `SELECT n.statement_id AS statementId, COUNT(DISTINCT p.phone) AS sent, MAX(n.created_at) AS lastAt
         FROM commission_statement_notices n
         JOIN commission_statements s ON s.id = n.statement_id
         JOIN funeral_home_people p ON p.id = n.person_id
        WHERE s.home_id = ? AND n.status = 'sent' AND n.error IS NULL
        GROUP BY n.statement_id ORDER BY lastAt DESC`,
    )
    .all(homeId) as NoticeSummary[];
  return rows.map(({ statementId, sent, lastAt }) => ({ statementId, sent, lastAt }));
}
