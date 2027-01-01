// The chat between each person of a partner funeral home and the shop. A thread
// belongs to a home and a number, so it outlives the person's access.
import "server-only";
import { randomUUID } from "node:crypto";
import { portalOrderId } from "@/lib/commission-ledger";
import { getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { withTransaction } from "@/lib/db-tx";
import type { RequestTitle } from "@/lib/partner-requests";

const MAX_LENGTH = 1_000;
const MAX_SHOWN = 500;
const SEND_WINDOW_MS = 15 * 60_000;
const MAX_PER_WINDOW = 30;

export type ChatMessage = { id: string; author: "home" | "shop"; body: string; about: string | null; at: string };
export type About = { orderNumber: number } | { requestCode: string };
/** `phone` is always the 10 digits. */
export type Thread = { homeId: string; phone: string };
type NewMessage = { author: ChatMessage["author"]; body: string; clientKey: string; about?: About };

type ChatErrorCode = "not_found" | "empty" | "too_long" | "rate_limited";

export class ChatError extends Error {
  code: ChatErrorCode;
  constructor(code: ChatErrorCode) {
    super(code);
    this.name = "ChatError";
    this.code = code;
  }
}

type Row = {
  id: string; home_id: string; phone: string; author: ChatMessage["author"];
  body: string; about_label: string | null; created_at: string;
};

const toMessage = (r: Row): ChatMessage => ({
  id: r.id, author: r.author, body: r.body, about: r.about_label, at: r.created_at,
});

export const threadKey = (t: Thread): string => `partner:${t.homeId}:${t.phone}`;

export function parseThreadKey(key: string): Thread | null {
  const match = /^partner:([^:]+):(\d{10})$/.exec(key);
  return match ? { homeId: match[1], phone: match[2] } : null;
}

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
  now: Date = new Date(),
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
    const message: ChatMessage = { id: randomUUID(), author: m.author, body, about: about.label, at: now.toISOString() };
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
  now: Date = new Date(),
): { message: ChatMessage; created: boolean } {
  runMigrations();
  return withTransaction(() => {
    if (!readByKey(m.clientKey)) {
      const { n } = getDb()
        .prepare(
          `SELECT COUNT(*) AS n FROM partner_messages
            WHERE home_id = ? AND phone = ? AND author = 'home' AND created_at > ?`,
        )
        .get(t.homeId, t.phone, new Date(now.getTime() - SEND_WINDOW_MS).toISOString()) as { n: number };
      if (n >= MAX_PER_WINDOW) throw new ChatError("rate_limited");
    }
    return addMessage(t, { ...m, author: "home" }, now);
  });
}

/** The last 500, oldest first. */
export function readThread(t: Thread): ChatMessage[] {
  runMigrations();
  const rows = getDb()
    .prepare(
      `SELECT * FROM partner_messages WHERE home_id = ? AND phone = ?
        ORDER BY created_at DESC, rowid DESC LIMIT ${MAX_SHOWN}`,
    )
    .all(t.homeId, t.phone) as Row[];
  return rows.reverse().map(toMessage);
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
