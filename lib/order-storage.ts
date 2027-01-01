import "server-only";
import path from "node:path";
import { getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { insertOrderChange } from "@/lib/order-history";
import { orderToRow, rowToOrder, statusOncePaid, type OrderRow } from "@/lib/order-row";
import { withTransaction } from "@/lib/db-tx";
import { updateJsonList } from "@/lib/json-file";
import { recordPaymentRow, type PaymentRowInput } from "@/lib/payments-storage";
import type { Order, FulfillmentStatus } from "@/types/order";

function storageFile(): string {
  const override = process.env.ORDER_STORAGE_FILE;
  if (override) return path.isAbsolute(override) ? override : path.resolve(override);
  return path.join(process.cwd(), "pending-orders.json");
}

// pending-orders.json is a copy of what SQLite already accepted; the app never
// reads orders from it. So a problem with the file is logged and swallowed: an
// error here would make staff repeat a saved order, or make Stripe retry a
// payment whose ticket and email would then be skipped as "already paid".
async function updateMirror(orderId: string, change: (all: Order[]) => boolean | void): Promise<void> {
  try {
    await updateJsonList<Order>(storageFile(), change);
  } catch (e) {
    console.error(JSON.stringify({ event: "order_mirror_failed", orderId, error: String(e) }));
  }
}

function replaceInMirror(all: Order[], order: Order): boolean {
  const idx = all.findIndex((o) => o.id === order.id);
  if (idx < 0) return false;
  all[idx] = order;
  return true;
}

function ensureSchema(): void {
  runMigrations();
}

// Atomically assign the next sequential order number. node:sqlite is
// synchronous + single-threaded, so the increment + read run back-to-back
// without another request interleaving between them.
function nextOrderNumber(): number {
  const db = getDb();
  db.prepare("UPDATE order_number_seq SET last_value = last_value + 1").run();
  const row = db.prepare("SELECT last_value AS n FROM order_number_seq").get() as
    | { n: number }
    | undefined;
  if (!row) throw new Error("order_number_seq row missing");
  return row.n;
}

function upsertSqlite(order: Order): void {
  ensureSchema();
  const db = getDb();
  const row = orderToRow(order);
  db.prepare(
    `INSERT INTO orders (
       id, locale, source, customer_id, recipient_name, recipient_phone,
       contact_name, contact_email, contact_phone, fulfillment_method, address_json,
       window_date, window_slot, window_time, card_message, lines_json,
       subtotal_cents, delivery_cents, discount_cents, tip_cents, tax_cents, total_cents, amount_paid_cents,
       fulfillment_status, payment_status, payment_method, paid_at,
       stripe_payment_intent_id, taken_by, internal_notes, sms_consent, sms_marketing_consent,
       stripe_checkout_session_id, gift_card_id, gift_card_cents,
       promo_id, promo_code, house_account_id, funeral, tax_exempt, tax_exempt_cert,
       loyalty_reward_id, loyalty_reward_label, loyalty_reward_percent, loyalty_join,
       order_number, created_at, updated_at
     ) VALUES (
       @id, @locale, @source, @customer_id, @recipient_name, @recipient_phone,
       @contact_name, @contact_email, @contact_phone, @fulfillment_method, @address_json,
       @window_date, @window_slot, @window_time, @card_message, @lines_json,
       @subtotal_cents, @delivery_cents, @discount_cents, @tip_cents, @tax_cents, @total_cents, @amount_paid_cents,
       @fulfillment_status, @payment_status, @payment_method, @paid_at,
       @stripe_payment_intent_id, @taken_by, @internal_notes, @sms_consent, @sms_marketing_consent,
       @stripe_checkout_session_id, @gift_card_id, @gift_card_cents,
       @promo_id, @promo_code, @house_account_id, @funeral, @tax_exempt, @tax_exempt_cert,
       @loyalty_reward_id, @loyalty_reward_label, @loyalty_reward_percent, @loyalty_join,
       @order_number, @created_at, @updated_at
     )
     ON CONFLICT(id) DO UPDATE SET
       locale=excluded.locale,
       source=excluded.source,
       customer_id=excluded.customer_id,
       recipient_name=excluded.recipient_name,
       recipient_phone=excluded.recipient_phone,
       contact_name=excluded.contact_name,
       contact_email=excluded.contact_email,
       contact_phone=excluded.contact_phone,
       fulfillment_method=excluded.fulfillment_method,
       address_json=excluded.address_json,
       window_date=excluded.window_date,
       window_slot=excluded.window_slot,
       window_time=excluded.window_time,
       card_message=excluded.card_message,
       lines_json=excluded.lines_json,
       subtotal_cents=excluded.subtotal_cents,
       delivery_cents=excluded.delivery_cents,
       discount_cents=excluded.discount_cents,
       tip_cents=excluded.tip_cents,
       tax_cents=excluded.tax_cents,
       total_cents=excluded.total_cents,
       amount_paid_cents=excluded.amount_paid_cents,
       fulfillment_status=excluded.fulfillment_status,
       payment_status=excluded.payment_status,
       payment_method=excluded.payment_method,
       paid_at=excluded.paid_at,
       stripe_payment_intent_id=excluded.stripe_payment_intent_id,
       taken_by=excluded.taken_by,
       internal_notes=excluded.internal_notes,
       sms_consent=excluded.sms_consent,
       sms_marketing_consent=excluded.sms_marketing_consent,
       stripe_checkout_session_id=excluded.stripe_checkout_session_id,
       gift_card_id=excluded.gift_card_id,
       gift_card_cents=excluded.gift_card_cents,
       promo_id=excluded.promo_id,
       promo_code=excluded.promo_code,
       house_account_id=excluded.house_account_id,
       funeral=excluded.funeral,
      tax_exempt=excluded.tax_exempt,
      tax_exempt_cert=excluded.tax_exempt_cert,
       loyalty_reward_id=excluded.loyalty_reward_id,
       loyalty_reward_label=excluded.loyalty_reward_label,
       loyalty_reward_percent=excluded.loyalty_reward_percent,
       loyalty_join=excluded.loyalty_join,
       order_number=COALESCE(excluded.order_number, order_number),
       updated_at=excluded.updated_at`,
  ).run(row);
}

/** `within` runs in the transaction that saves the order: if it throws, nothing is saved. */
export async function saveOrder(
  order: Order,
  opts?: { payments?: PaymentRowInput[]; within?: () => void },
): Promise<void> {
  ensureSchema();
  // Assign the short sequential number. Best-effort: if the counter fails,
  // the order (and payment) must still save — it just won't have a number.
  if (order.orderNumber == null) {
    try {
      order.orderNumber = nextOrderNumber();
    } catch (e) {
      console.error(JSON.stringify({ event: "order_number_assign_failed", orderId: order.id, error: String(e) }));
    }
  }
  // The order and the money it took in land together or not at all.
  withTransaction(() => {
    opts?.within?.();
    upsertSqlite(order);
    for (const p of opts?.payments ?? []) recordPaymentRow(p);
  });
  await updateMirror(order.id, (all) => { all.push(order); });
}

// Full update of an existing order: upsert the SQLite row and REPLACE the JSON
// mirror entry (never append — that is saveOrder's create-only behavior).
export async function updateOrder(order: Order): Promise<void> {
  ensureSchema();
  upsertSqlite(order);
  await updateMirror(order.id, (all) => {
    if (!replaceInMirror(all, order)) all.push(order);
  });
}

export async function getOrder(id: string): Promise<Order | null> {
  ensureSchema();
  const row = getDb().prepare("SELECT * FROM orders WHERE id = ?").get(id) as OrderRow | undefined;
  return row ? rowToOrder(row) : null;
}

export async function getOrderByPaymentIntent(piId: string): Promise<Order | null> {
  ensureSchema();
  const row = getDb()
    .prepare("SELECT * FROM orders WHERE stripe_payment_intent_id = ? LIMIT 1")
    .get(piId) as OrderRow | undefined;
  return row ? rowToOrder(row) : null;
}

export async function updateOrderPaymentIntent(
  orderId: string,
  paymentIntentId: string,
): Promise<void> {
  ensureSchema();
  const db = getDb();
  const row = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId) as OrderRow | undefined;
  if (!row) return;
  const order = rowToOrder(row);
  const now = new Date().toISOString();
  const next: Order = { ...order, stripePaymentIntentId: paymentIntentId, updatedAt: now };
  upsertSqlite(next);
  // legacy mirror — JSON write continues for the dual-write safety window
  await updateMirror(orderId, (all) => replaceInMirror(all, next));
}

// What a Stripe confirmation actually collected: the gift-card part (if any)
// and the rest as stripe. Call inside the writer's transaction.
function logStripeCollection(
  orderId: string,
  delta: number,
  gc: number,
  giftCardId: string | undefined,
  source: "stripe_intent" | "stripe_checkout",
): void {
  if (gc > 0) {
    recordPaymentRow({ kind: "payment", method: "gift-card", amountCents: gc, orderId, giftCardId, source, actor: "stripe" });
  }
  if (delta - gc > 0) {
    recordPaymentRow({ kind: "payment", method: "stripe", amountCents: delta - gc, orderId, source, actor: "stripe" });
  }
}

const TERMINAL_FULFILLMENT: FulfillmentStatus[] = ["delivered", "canceled"];

export async function updateOrderStatusByPaymentIntent(
  paymentIntentId: string,
  status: FulfillmentStatus | "paid",
): Promise<void> {
  ensureSchema();
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM orders WHERE stripe_payment_intent_id = ? LIMIT 1")
    .get(paymentIntentId) as OrderRow | undefined;
  if (!row) return;
  const cur = rowToOrder(row);
  const now = new Date().toISOString();

  let next: Order = { ...cur, updatedAt: now };
  let paidDelta = 0;
  if (status === "paid") {
    if (cur.paymentStatus === "paid") return;
    paidDelta = cur.totals.totalCents - (cur.amountPaidCents ?? 0);
    next = {
      ...next, status: statusOncePaid(cur.status), paymentStatus: "paid", paidAt: now, amountPaidCents: cur.totals.totalCents,
    };
  } else {
    // Stripe does not promise the order of its events: an earlier decline can
    // arrive after the payment that followed it.
    if (status === "failed" && cur.paymentStatus === "paid") return;
    if (TERMINAL_FULFILLMENT.includes(cur.status) && cur.status !== status) return;
    if (cur.status === status) return;
    next = { ...next, status };
  }
  if (status === "paid") {
    const gc = Math.min(cur.giftCardCents ?? 0, paidDelta);
    withTransaction(() => {
      upsertSqlite(next);
      logStripeCollection(cur.id, paidDelta, gc, cur.giftCardId, "stripe_intent");
    });
  } else {
    upsertSqlite(next);
  }
  await updateMirror(cur.id, (all) => replaceInMirror(all, next));
}

export async function updateOrderCheckoutSessionId(
  orderId: string,
  sessionId: string,
): Promise<void> {
  ensureSchema();
  const db = getDb();
  const now = new Date().toISOString();
  // Once paid, it names the link that paid it: one still being made does not replace it.
  db.prepare(
    `UPDATE orders SET stripe_checkout_session_id = ?, updated_at = ? WHERE id = ? AND payment_status != 'paid'`,
  ).run(sessionId, now, orderId);
}

export type OnlinePaymentResult = {
  order: Order;
  /**
   * - `paid`: it paid the order, which goes on to be made.
   * - `unexpected`: the order was cancelled, or already paid some other way. The shop has to look at it.
   * - `on_account`: nothing is written here; the money belongs in the account's ledger.
   * - `repeated`: Stripe telling again of a charge already dealt with.
   *
   * The first two come once per charge, whatever Stripe repeats.
   */
  outcome: "paid" | "unexpected" | "on_account" | "repeated";
  receivedCents: number;
  dueCents: number;
};

/** Leaves in an order's history a charge that did not pay it. False when it was there already. */
function noteCharge(orderId: string, what: string, chargeId: string, cents: number): boolean {
  const mark = ` · ${chargeId}`;
  const noted = getDb()
    .prepare("SELECT 1 FROM order_changes WHERE order_id = ? AND actor = 'stripe' AND substr(summary, -length(?)) = ? LIMIT 1")
    .get(orderId, mark, mark);
  if (noted) return false;
  insertOrderChange({ orderId, actor: "stripe", kind: "payment", summary: `${what} · $${(cents / 100).toFixed(2)}${mark}` });
  return true;
}

function noteUnexpectedCharge(order: Order, chargeId: string, cents: number): boolean {
  const what = order.status === "canceled" ? "Cobro en línea con la orden cancelada" : "Otro cobro en línea con la orden ya pagada";
  return noteCharge(order.id, what, chargeId, cents);
}

/** The same for a charge whose order is not here: the history is the only place left to keep it. */
export function noteChargeWithoutOrder(orderId: string, chargeId: string, cents: number): boolean {
  ensureSchema();
  return noteCharge(orderId, "Cobro en línea sin orden", chargeId, cents);
}

/**
 * Records the money of a payment link, by its Checkout Session. An order can have
 * been sent several and only keeps the last one, so any other finds it by the id
 * the link carries. Null when there is no such order.
 */
export async function updateOrderPaidByCheckoutSession(
  sessionId: string,
  receivedCents?: number,
  orderId?: string,
): Promise<OnlinePaymentResult | null> {
  ensureSchema();
  const db = getDb();
  const now = new Date().toISOString();
  const find = (where: string, value: string): Order | null => {
    const row = db.prepare(`SELECT * FROM orders WHERE ${where} LIMIT 1`).get(value) as OrderRow | undefined;
    return row ? rowToOrder(row) : null;
  };
  return withTransaction((): OnlinePaymentResult | null => {
    const cur = find("stripe_checkout_session_id = ?", sessionId) ?? (orderId ? find("id = ?", orderId) : null);
    if (!cur) return null;
    // A payment link asks for everything still unpaid.
    const dueCents = cur.totals.totalCents - (cur.amountPaidCents ?? 0);
    const received = receivedCents ?? dueCents;
    const result = (outcome: OnlinePaymentResult["outcome"], order = cur) => ({ order, outcome, receivedCents: received, dueCents });

    const paidByThisLink = cur.stripeCheckoutSessionId === sessionId && !!db
      .prepare("SELECT 1 FROM payments WHERE order_id = ? AND source = 'stripe_checkout' AND kind = 'payment' LIMIT 1")
      .get(cur.id);
    if (paidByThisLink) return result("repeated");
    if (cur.houseAccountId) return result("on_account");
    if (cur.paymentStatus !== "pending") return result(noteUnexpectedCharge(cur, sessionId, received) ? "unexpected" : "repeated");

    db.prepare("UPDATE orders SET stripe_checkout_session_id = ? WHERE id = ?").run(sessionId, cur.id);
    db.prepare(
      `UPDATE orders SET payment_status = 'paid', paid_at = COALESCE(paid_at, ?), amount_paid_cents = total_cents,
         fulfillment_status = CASE fulfillment_status WHEN 'failed' THEN 'pending' ELSE fulfillment_status END,
         updated_at = ? WHERE stripe_checkout_session_id = ? AND payment_status != 'paid'`,
    ).run(now, now, sessionId);
    // What came in, which is not what was due when the order changed after the link.
    db.prepare("UPDATE orders SET amount_paid_cents = ? WHERE id = ?").run((cur.amountPaidCents ?? 0) + received, cur.id);
    // A payment link never redeems a gift card: all of it is card money collected by Stripe.
    logStripeCollection(cur.id, received, 0, undefined, "stripe_checkout");
    if (cur.status === "canceled") noteUnexpectedCharge(cur, sessionId, received);
    return result(cur.status === "canceled" ? "unexpected" : "paid", find("id = ?", cur.id)!);
  });
}

// Deliveries scheduled for a given window date (not order-creation date),
// excluding canceled orders. Ordered by slot then time placed, for the driver
// run sheet. Returns delivered orders too so staff can see what's already done.
const DELIVERIES_FOR_DATE = `fulfillment_method = 'delivery'
       AND window_date = ?
       AND fulfillment_status != 'canceled'`;

export async function listDeliveriesForDate(date: string): Promise<Order[]> {
  ensureSchema();
  const rows = getDb().prepare(
    `SELECT * FROM orders
     WHERE ${DELIVERIES_FOR_DATE}
     ORDER BY created_at ASC`,
  ).all(date) as OrderRow[];
  return rows.map(rowToOrder);
}

/** How many deliveries `listDeliveriesForDate` would list. */
export async function countDeliveriesForDate(date: string): Promise<number> {
  ensureSchema();
  const row = getDb().prepare(`SELECT COUNT(*) AS n FROM orders WHERE ${DELIVERIES_FOR_DATE}`).get(date) as { n: number };
  return row.n;
}

export type ListOrdersFilters = {
  q?: string;
  from?: string;
  to?: string;
  paymentStatus?: string[];
  fulfillmentStatus?: string[];
  source?: string[];
  fulfillmentMethod?: string[];
  limit?: number;
  cursor?: string; // base64url(`${createdAt}|${id}`)
  /**
   * Drop rows that need no action and only crowd the ledger: cancelled orders,
   * and web checkouts that were never paid — an abandoned or failed card entry
   * leaves a pending row behind, which is why order-queue already ignores them.
   * Opt-in, so every other caller still gets the full list. Unpaid *intake*
   * orders are never dropped: those are real work awaiting a payment link.
   */
  hideInactive?: boolean;
};

export type ListOrdersResult = {
  orders: import("@/types/order").Order[];
  nextCursor: string | null;
  approxTotal: number;
  /** How many rows `hideInactive` held back, so the view can offer them rather
   *  than dropping them silently. Zero when the flag is off. */
  hiddenCount: number;
};

function encodeCursor(createdAt: string, id: string): string {
  return Buffer.from(`${createdAt}|${id}`, "utf8").toString("base64url");
}

function decodeCursor(c: string): { createdAt: string; id: string } | null {
  try {
    const s = Buffer.from(c, "base64url").toString("utf8");
    const i = s.indexOf("|");
    if (i < 0) return null;
    return { createdAt: s.slice(0, i), id: s.slice(i + 1) };
  } catch { return null; }
}

export async function listOrders(filters: ListOrdersFilters): Promise<ListOrdersResult> {
  ensureSchema();
  const db = getDb();
  const where: string[] = [];
  const params: unknown[] = [];

  if (filters.from) { where.push("created_at >= ?"); params.push(filters.from); }
  if (filters.to)   { where.push("created_at <= ?"); params.push(filters.to); }
  if (filters.paymentStatus?.length) {
    where.push(`payment_status IN (${filters.paymentStatus.map(() => "?").join(",")})`);
    params.push(...filters.paymentStatus);
  }
  if (filters.fulfillmentStatus?.length) {
    where.push(`fulfillment_status IN (${filters.fulfillmentStatus.map(() => "?").join(",")})`);
    params.push(...filters.fulfillmentStatus);
  }
  if (filters.source?.length) {
    where.push(`source IN (${filters.source.map(() => "?").join(",")})`);
    params.push(...filters.source);
  }
  if (filters.fulfillmentMethod?.length) {
    where.push(`fulfillment_method IN (${filters.fulfillmentMethod.map(() => "?").join(",")})`);
    params.push(...filters.fulfillmentMethod);
  }
  if (filters.q) {
    const like = `%${filters.q}%`;
    where.push(
      "(recipient_name LIKE ? OR recipient_phone LIKE ? OR contact_email LIKE ? OR id LIKE ? OR card_message LIKE ?)",
    );
    params.push(like, like, like, like, like);
  }

  // Held back before the counts so both reflect what the caller will actually
  // see. An explicit filter for either state wins — asking for "cancelled"
  // should show cancelled, not an empty page.
  const unhiddenWhere = [...where];
  const unhiddenParams = [...params];
  if (filters.hideInactive) {
    if (!filters.fulfillmentStatus?.includes("canceled")) {
      where.push("fulfillment_status != 'canceled'");
    }
    if (!filters.paymentStatus?.includes("pending")) {
      where.push("NOT (source = 'web' AND payment_status = 'pending')");
    }
  }

  const baseWhere = where.length ? `WHERE ${where.join(" AND ")}` : "";

  // total (no cursor)
  const totalRow = db.prepare(`SELECT COUNT(*) AS n FROM orders ${baseWhere}`).get(...params) as { n: number };
  const approxTotal = totalRow.n;

  let hiddenCount = 0;
  if (filters.hideInactive) {
    const unhiddenSql = unhiddenWhere.length ? `WHERE ${unhiddenWhere.join(" AND ")}` : "";
    const all = db
      .prepare(`SELECT COUNT(*) AS n FROM orders ${unhiddenSql}`)
      .get(...unhiddenParams) as { n: number };
    hiddenCount = all.n - approxTotal;
  }

  // page (with cursor)
  const limit = Math.min(Math.max(filters.limit ?? 50, 1), 200);
  const pageWhere = [...where];
  const pageParams = [...params];
  if (filters.cursor) {
    const c = decodeCursor(filters.cursor);
    if (c) {
      pageWhere.push("(created_at < ? OR (created_at = ? AND id < ?))");
      pageParams.push(c.createdAt, c.createdAt, c.id);
    }
  }
  const pageWhereSql = pageWhere.length ? `WHERE ${pageWhere.join(" AND ")}` : "";

  const rows = db.prepare(
    `SELECT * FROM orders ${pageWhereSql}
     ORDER BY created_at DESC, id DESC
     LIMIT ?`,
  ).all(...pageParams, limit + 1) as OrderRow[];

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const last = page[page.length - 1];
  const nextCursor = hasMore && last ? encodeCursor(last.created_at, last.id) : null;

  return { orders: page.map(rowToOrder), nextCursor, approxTotal, hiddenCount };
}

export function listOrdersByCustomer(customerId: string): Order[] {
  ensureSchema();
  const rows = getDb()
    .prepare(
      "SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC, id DESC",
    )
    .all(customerId) as OrderRow[];
  return rows.map(rowToOrder);
}

// Delivery/pickup orders whose scheduled window falls on one of the given dates
// (in-store has no window and is excluded). Excludes canceled. For the TV board.
export async function listOrdersForWindowDates(dates: string[]): Promise<Order[]> {
  ensureSchema();
  if (dates.length === 0) return [];
  const placeholders = dates.map(() => "?").join(",");
  const rows = getDb().prepare(
    `SELECT * FROM orders
     WHERE window_date IN (${placeholders})
       AND fulfillment_method IN ('delivery','pickup')
       AND fulfillment_status != 'canceled'
     ORDER BY window_date ASC, created_at ASC`,
  ).all(...dates) as OrderRow[];
  return rows.map(rowToOrder);
}
