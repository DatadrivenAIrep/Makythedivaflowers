// The chat between each person of a partner funeral home and the shop. A thread
// belongs to a home and a number, so it outlives the person's access.
import "server-only";
import { randomUUID } from "node:crypto";
import { portalOrderId } from "@/lib/commission-ledger";
import { getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { withTransaction } from "@/lib/db-tx";
import { formatPhoneUS } from "@/lib/format";
import { readPartner } from "@/lib/funeral-partners";
import { personFor, portalOpen } from "@/lib/partner-people";
import type { RequestTitle } from "@/lib/partner-requests";
import { TEST_MODE, errorCode, textPerson, type SmsOutcome } from "@/lib/partner-sms";
import { SMS_TEXT_MAX, type Thread } from "@/lib/partner-thread";
import { siteBaseUrl } from "@/lib/site-url";
import { plainSms } from "@/lib/sms-plain";
import { shopDateStr } from "@/lib/tv-slots";
import { twilioDryRun, twilioSmsEnabled } from "@/lib/twilio-config";
import type { Partner } from "@/types/funeral-partner";
import type { Locale } from "@/types/locale";

export { parseThreadKey, threadKey, type Thread } from "@/lib/partner-thread";

const MAX_LENGTH = 1_000;
const MAX_SHOWN = 500;
const SEND_WINDOW_MS = 15 * 60_000;
const MAX_PER_WINDOW = 30;
const SMS_WAIT_MS = 2 * 60_000;

export type ChatMessage = { id: string; author: "home" | "shop"; body: string; about: string | null; at: string };
export type About = { orderNumber: number } | { requestCode: string };
type NewMessage = { author: ChatMessage["author"]; body: string; clientKey: string; about?: About };

type ChatErrorCode = "not_found" | "empty" | "too_long" | "rate_limited" | "no_access";

export class ChatError extends Error {
  code: ChatErrorCode;
  constructor(code: ChatErrorCode) {
    super(code);
    this.name = "ChatError";
    this.code = code;
  }
}

/** What became of the text that carries a reply; `off`: the shop has texts turned off. */
export type ReplySms = SmsOutcome["result"] | "off";

type Row = {
  id: string; home_id: string; phone: string; author: ChatMessage["author"];
  body: string; about_label: string | null; created_at: string;
  sms_status: ReplySms | "sending" | null; sms_error: string | null;
};

const toMessage = (r: Row): ChatMessage => ({
  id: r.id, author: r.author, body: r.body, about: r.about_label, at: r.created_at,
});

function readByKey(clientKey: string): Row | undefined {
  return getDb().prepare("SELECT * FROM partner_messages WHERE client_key = ?").get(clientKey) as Row | undefined;
}

type AboutRow = { orderId: string | null; requestId: string | null; label: string | null };

/** Another home's order or request answers like one that does not exist. */
function resolveAbout(t: Thread, about: About | undefined): AboutRow {
  if (!about) return { orderId: null, requestId: null, label: null };
  if ("orderNumber" in about) {
    const orderId = portalOrderId(t.homeId, about.orderNumber);
    if (!orderId) throw new ChatError("not_found");
    return { orderId, requestId: null, label: `#${about.orderNumber}` };
  }
  const db = getDb();
  const request = db
    .prepare("SELECT id, titles_json FROM partner_requests WHERE code = ? AND home_id = ?")
    .get(about.requestCode, t.homeId) as { id: string; titles_json: string } | undefined;
  if (!request) throw new ChatError("not_found");
  const person = db
    .prepare("SELECT locale FROM funeral_home_people WHERE home_id = ? AND phone = ? AND removed_at IS NULL")
    .get(t.homeId, t.phone) as { locale: "en" | "es" } | undefined;
  const [first, ...rest] = JSON.parse(request.titles_json) as RequestTitle[];
  const more = rest.length > 0 ? ` +${rest.length}` : "";
  return { orderId: null, requestId: request.id, label: first[person?.locale ?? "en"] + more };
}

/**
 * The same `clientKey` always gives back the message it first saved, whatever
 * else changed: it is a second tap, or a retry after the signal was lost.
 */
export function addMessage(
  t: Thread,
  m: NewMessage,
  now?: Date,
): { message: ChatMessage; created: boolean } {
  runMigrations();
  return withTransaction(() => {
    const before = readByKey(m.clientKey);
    if (before) {
      if (before.home_id !== t.homeId || before.phone !== t.phone || before.author !== m.author) {
        throw new ChatError("not_found");
      }
      return { message: toMessage(before), created: false };
    }
    const body = m.body.trim();
    if (!body) throw new ChatError("empty");
    if (body.length > MAX_LENGTH) throw new ChatError("too_long");
    const about = resolveAbout(t, m.about);
    // Read here, once the lock is held: between processes, the time follows the order of saving.
    const at = (now ?? new Date()).toISOString();
    const message: ChatMessage = { id: randomUUID(), author: m.author, body, about: about.label, at };
    getDb()
      .prepare(
        `INSERT INTO partner_messages
           (id, client_key, home_id, phone, author, body, about_order_id, about_request_id, about_label, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(message.id, m.clientKey, t.homeId, t.phone, m.author, body, about.orderId, about.requestId, about.label, message.at);
    return { message, created: true };
  });
}

/** What the portal sends: 30 new messages every 15 minutes for each person. A retry always gets its answer. */
export function sendFromHome(
  t: Thread,
  m: Omit<NewMessage, "author">,
  now?: Date,
): { message: ChatMessage; created: boolean } {
  runMigrations();
  return withTransaction(() => {
    const at = now ?? new Date();
    if (!readByKey(m.clientKey)) {
      const { n } = getDb()
        .prepare(
          `SELECT COUNT(*) AS n FROM partner_messages
            WHERE home_id = ? AND phone = ? AND author = 'home' AND created_at > ?`,
        )
        .get(t.homeId, t.phone, new Date(at.getTime() - SEND_WINDOW_MS).toISOString()) as { n: number };
      if (n >= MAX_PER_WINDOW) throw new ChatError("rate_limited");
    }
    return addMessage(t, { ...m, author: "home" }, at);
  });
}

/** The last 500, oldest first. */
function readRows(t: Thread): Row[] {
  runMigrations();
  const rows = getDb()
    .prepare(
      `SELECT * FROM partner_messages WHERE home_id = ? AND phone = ?
        ORDER BY created_at DESC, rowid DESC LIMIT ${MAX_SHOWN}`,
    )
    .all(t.homeId, t.phone) as Row[];
  return rows.reverse();
}

export function readThread(t: Thread): ChatMessage[] {
  return readRows(t).map(toMessage);
}

/**
 * `upTo` is the newest message on the reader's screen, from either side: one
 * that arrived after it stays unread. Returns how many it marked.
 */
export function markThreadRead(t: Thread, reader: "home" | "shop", upTo: string, now: Date = new Date()): number {
  runMigrations();
  const { changes } = getDb()
    .prepare(
      `UPDATE partner_messages SET read_at = ?
        WHERE home_id = ? AND phone = ? AND author != ? AND read_at IS NULL
          AND (created_at, rowid) <= (SELECT created_at, rowid FROM partner_messages WHERE id = ? AND home_id = ? AND phone = ?)`,
    )
    .run(now.toISOString(), t.homeId, t.phone, reader, upTo, t.homeId, t.phone);
  return Number(changes);
}

/** What the shop wrote and this person has not read. */
export function unreadFor(t: Thread): number {
  runMigrations();
  const { n } = getDb()
    .prepare(
      `SELECT COUNT(*) AS n FROM partner_messages
        WHERE home_id = ? AND phone = ? AND author = 'shop' AND read_at IS NULL`,
    )
    .get(t.homeId, t.phone) as { n: number };
  return n;
}

/** Who reads this thread in the portal today, or null if nobody can any more. */
function threadAccess(t: Thread, home: Partner | null, now: Date): { slug: string; locale: Locale } | null {
  if (!home?.slug || !portalOpen(home, shopDateStr(now))) return null;
  const person = personFor(t.homeId, t.phone);
  return person && { slug: home.slug, locale: person.locale };
}

export type ThreadSummary = {
  thread: Thread; name: string; canReply: boolean;
  /** Of the whole thread, or only of what the home wrote and the shop has not read. */
  count: number; unread: number; last: ChatMessage;
};

type SummaryRow = Row & { count: number; unread: number };

/** The threads of the messages that `where` lets through, each with the newest of them. */
function summaryRows(where: string, ...params: string[]): SummaryRow[] {
  return getDb()
    .prepare(
      `SELECT * FROM (
         SELECT *, COUNT(*) OVER thread AS count, SUM(author = 'home' AND read_at IS NULL) OVER thread AS unread,
                ROW_NUMBER() OVER (PARTITION BY home_id, phone ORDER BY created_at DESC, rowid DESC) AS place
           FROM partner_messages ${where}
         WINDOW thread AS (PARTITION BY home_id, phone)
       ) WHERE place = 1 ORDER BY created_at DESC`,
    )
    .all(...params) as SummaryRow[];
}

function describeThread(thread: Thread, home: Partner | null, now: Date): Pick<ThreadSummary, "thread" | "name" | "canReply"> {
  // Someone who no longer has access keeps their name here.
  const person = getDb()
    .prepare(
      `SELECT name FROM funeral_home_people WHERE home_id = ? AND phone = ?
        ORDER BY removed_at IS NULL DESC, removed_at DESC LIMIT 1`,
    )
    .get(thread.homeId, thread.phone) as { name: string } | undefined;
  return {
    thread,
    name: `${person?.name ?? formatPhoneUS(thread.phone)} · ${home?.name ?? ""}`,
    canReply: threadAccess(thread, home, now) !== null,
  };
}

function toSummary(r: SummaryRow, now: Date): ThreadSummary {
  const described = describeThread({ homeId: r.home_id, phone: r.phone }, readPartner(r.home_id), now);
  return { ...described, count: r.count, unread: r.unread, last: toMessage(r) };
}

/** Every thread, by its newest message; with `unreadOnly`, by the newest one the shop has not read. */
export function listThreads({ unreadOnly = false } = {}, now: Date = new Date()): ThreadSummary[] {
  runMigrations();
  return summaryRows(unreadOnly ? "WHERE author = 'home' AND read_at IS NULL" : "").map((r) => toSummary(r, now));
}

/** Only this thread. One of the home's people with no messages yet has an empty one; for anyone else, null. */
export function readThreadSummary(
  t: Thread,
  now: Date = new Date(),
): ThreadSummary | (Omit<ThreadSummary, "last"> & { last: null }) | null {
  runMigrations();
  const [row] = summaryRows("WHERE home_id = ? AND phone = ?", t.homeId, t.phone);
  if (row) return toSummary(row, now);
  if (!personFor(t.homeId, t.phone)) return null;
  return { ...describeThread(t, readPartner(t.homeId), now), count: 0, unread: 0, last: null };
}

/** `dryRun`: Twilio's test mode was on, so a `sent` reached nobody. */
type SmsState = { sms: ReplySms | "sending" | null; dryRun?: true };

/** One left `sending` is from a server that died midway: nobody knows if it went out. */
function smsState(r: Row, now: Date): SmsState {
  const lost = r.sms_status === "sending" && now.getTime() - Date.parse(r.created_at) > SMS_WAIT_MS;
  return { sms: lost ? "unknown" : r.sms_status, ...(r.sms_error === TEST_MODE && { dryRun: true as const }) };
}

/** The thread as the shop sees it, with what became of the text of each of its replies. */
export function readShopThread(t: Thread, now: Date = new Date()): (ChatMessage & SmsState)[] {
  return readRows(t).map((r) => ({ ...toMessage(r), ...smsState(r, now) }));
}

function shorten(text: string): string {
  if (text.length <= SMS_TEXT_MAX) return text;
  const room = SMS_TEXT_MAX - 3;
  const space = text.lastIndexOf(" ", room);
  return `${text.slice(0, space > 0 ? space : room)}...`;
}

export function replyText(body: string, slug: string, locale: Locale): string {
  const url = `${siteBaseUrl()}/${locale}/partners/${slug}/messages`;
  const invite = locale === "es" ? "Responde en el portal:" : "Reply in the portal:";
  return ["Maky The Diva Flowers:", shorten(plainSms(body)), invite, url].filter(Boolean).join(" ");
}

/**
 * Saves the shop's reply and texts it. The row is saved as `sending` before the
 * text goes out, and only the call that saved it sends: a repeat answers with
 * what became of the first one, and a server that dies midway never sends twice.
 */
export async function replyToThread(
  t: Thread,
  input: { body: string; clientKey: string },
  now?: Date,
): Promise<{ message: ChatMessage; sms: ReplySms; dryRun?: true }> {
  runMigrations();
  const enabled = twilioSmsEnabled();
  const dryRun = enabled && twilioDryRun();
  const { message, text } = withTransaction(() => {
    const at = now ?? new Date();
    const reply = { author: "shop", body: input.body, clientKey: input.clientKey } as const;
    if (readByKey(input.clientKey)) return { message: addMessage(t, reply, at).message, text: null };
    const access = threadAccess(t, readPartner(t.homeId), at);
    if (!access) throw new ChatError("no_access");
    const saved = addMessage(t, reply, at).message;
    getDb().prepare("UPDATE partner_messages SET sms_status = ?, sms_error = ? WHERE id = ?")
      .run(enabled ? "sending" : "off", dryRun ? TEST_MODE : null, saved.id);
    return { message: saved, text: enabled ? replyText(saved.body, access.slug, access.locale) : null };
  });
  if (text === null) {
    const { sms, ...rest } = smsState(readByKey(input.clientKey) as Row, now ?? new Date());
    return { message, sms: sms === "sending" || !sms ? "unknown" : sms, ...rest };
  }

  const log = (event: string, error: string) =>
    console.error(JSON.stringify({ event, messageId: message.id, error }));
  const { result, error } = await textPerson(t.phone, text, dryRun);
  if (result === "failed" || result === "unknown") log(`partner_reply_sms_${result}`, error ?? "unknown");
  try {
    getDb().prepare("UPDATE partner_messages SET sms_status = ?, sms_error = ? WHERE id = ?")
      .run(result, dryRun ? TEST_MODE : error ?? null, message.id);
  } catch (e) {
    // It stays `sending`: what happened is still told, and a repeat sends nothing.
    log("partner_reply_sms_not_saved", errorCode(e));
  }
  return { message, sms: result, ...(dryRun && { dryRun: true as const }) };
}
