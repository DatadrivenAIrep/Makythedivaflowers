import "server-only";
import { PRODUCTS } from "@/data/products";
import { commissionBaseCents, commissionOn, computeCommission, neverEarns } from "@/lib/commission";
import { getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { deliveryName } from "@/lib/delivery-name";
import { PartnerError, monthOf, nextMonth, readPartner, termsFor } from "@/lib/funeral-partners";
import type { OrderRow } from "@/lib/order-row";
import { activeOrderVisibilitySql } from "@/lib/order-visibility";
import { addDaysStr, shopDateStr } from "@/lib/tv-slots";
import type { ReferralVia, Terms } from "@/types/funeral-partner";
import type { CartLine, OrderFulfillment } from "@/types/order";

// Nothing about an open month is stored: it is derived from the orders every
// time, so there is no row to lose or to count twice.

const UNDELIVERED_ALERT_DAYS = 2;
/** The home reads this title: a raw product id would mean nothing to them. */
const REMOVED_PRODUCT_TITLE = { en: "Arrangement", es: "Arreglo" };

export type ReferredOrder = {
  orderId: string;
  orderNumber: number | null;
  createdAt: string;
  via: ReferralVia;
  /** First piece, plus " +2" when the order has two more lines. */
  title: { en: string; es: string };
  method: OrderFulfillment["method"];
  /** The delivery or service name; null when there is none but the buyer's (see deliveryName). */
  recipientName: string | null;
  /** Delivery or pickup day; for an in-store sale, the day it was made. */
  dueDate: string;
  state: "pending" | "confirmed" | "void";
  baseCents: number;
  delivered: boolean;
  confirmedAt: string | null;
  hasBalance: boolean;
  /** Paid and two days past its date, but nobody marked it delivered. */
  paidNotDelivered: boolean;
};

/** `late`: it was confirmed in a month that is already closed. */
export type MonthLine = ReferredOrder & { commissionCents: number; late: boolean };

export type Adjustment = {
  id: string;
  amountCents: number;
  reason: string;
  kind: "manual" | "correction" | "carry";
  createdAt: string;
};

export type MonthView = {
  month: string;
  terms: Terms;
  lines: MonthLine[];
  adjustments: Adjustment[];
  salesCents: number;
  commissionCents: number;
  adjustmentsCents: number;
  totalCents: number;
};

type ReferredRow = OrderRow & { delivered_at: string | null; via: ReferralVia; promo_kind: string | null };

function orderTitle(lines: CartLine[]): ReferredOrder["title"] {
  const [first, ...rest] = lines;
  if (!first) return { en: "", es: "" };
  // Straight from the catalog: resolveCartLines drops pieces no longer on sale.
  const title =
    first.kind === "custom"
      ? { en: first.title, es: first.title }
      : (PRODUCTS.find((p) => p.id === first.productId)?.title ?? REMOVED_PRODUCT_TITLE);
  const more = rest.length > 0 ? ` +${rest.length}` : "";
  return { en: title.en + more, es: title.es + more };
}

function toReferredOrder(r: ReferredRow, today: string): ReferredOrder {
  // Never the sum: the web leaves amount_paid at 0 when a gift card covers it
  // all, but the panel writes the total in both columns.
  const collected = Math.max(r.amount_paid_cents, r.gift_card_cents ?? 0);
  const owes = collected < r.total_cents;
  const paid = r.payment_status === "paid" && !owes;
  const delivered = r.fulfillment_status === "delivered";
  const isVoid = neverEarns({
    status: r.fulfillment_status, paymentStatus: r.payment_status,
    houseAccountId: r.house_account_id, paymentMethod: r.payment_method,
  });
  const state = isVoid ? "void" : paid && delivered ? "confirmed" : "pending";

  // A later edit moves neither saved date; only the updated_at fallback follows it.
  const deliveredAt = r.delivered_at ?? r.updated_at;
  const confirmedAt = r.paid_at !== null && r.paid_at > deliveredAt ? r.paid_at : deliveredAt;
  const dueDate = r.window_date ?? shopDateStr(new Date(r.created_at));
  const discountCents = r.discount_cents ?? 0;

  return {
    orderId: r.id,
    orderNumber: r.order_number,
    createdAt: r.created_at,
    via: r.via,
    title: orderTitle(JSON.parse(r.lines_json) as CartLine[]),
    method: r.fulfillment_method as OrderFulfillment["method"],
    recipientName: deliveryName({
      method: r.fulfillment_method as OrderFulfillment["method"],
      recipientName: r.recipient_name,
      buyerName: r.contact_name,
    }),
    dueDate,
    state,
    baseCents: commissionBaseCents({
      totalCents: r.total_cents,
      taxCents: r.tax_cents,
      deliveryCents: r.delivery_cents,
      tipCents: r.tip_cents ?? 0,
      freeDeliveryDiscountCents: r.promo_kind === "free_delivery" ? Math.min(discountCents, r.delivery_cents) : 0,
    }),
    delivered,
    confirmedAt: state === "confirmed" ? confirmedAt : null,
    hasBalance: !isVoid && owes,
    paidNotDelivered:
      state === "pending" && paid && dueDate <= addDaysStr(today, -UNDELIVERED_ALERT_DAYS),
  };
}

/** Every order the home referred, newest first. Unpaid web orders are abandoned carts and stay out. */
export function referredOrders(homeId: string, today: string): ReferredOrder[] {
  runMigrations();
  const rows = getDb()
    .prepare(
      `SELECT o.*, r.via, p.kind AS promo_kind
         FROM order_referrals r
         JOIN orders o ON o.id = r.order_id
         LEFT JOIN promo_codes p ON p.id = o.promo_id
        WHERE r.home_id = ? AND ${activeOrderVisibilitySql("o")}
        ORDER BY o.created_at DESC, o.id DESC`,
    )
    .all(homeId) as ReferredRow[];
  return rows.map((r) => toReferredOrder(r, today));
}

/**
 * The order behind a number the home sees in its portal: one it referred, or one
 * a live report of it counted, whoever is credited now. Null for any other.
 */
export function portalOrderId(homeId: string, orderNumber: number): string | null {
  runMigrations();
  const row = getDb()
    .prepare(
      `SELECT o.id FROM orders o JOIN order_referrals r ON r.order_id = o.id
        WHERE o.order_number = ? AND r.home_id = ? AND ${activeOrderVisibilitySql("o")}
       UNION ALL
       SELECT json_extract(l.value, '$.orderId') FROM commission_statements s, json_each(s.lines_json) l
        WHERE s.home_id = ? AND s.status != 'void' AND json_extract(l.value, '$.orderNumber') = ?
       LIMIT 1`,
    )
    .get(orderNumber, homeId, homeId, orderNumber) as { id: string } | undefined;
  return row?.id ?? null;
}

// The functions below take `orders` so a caller that needs several of them reads
// the home's orders only once.

/** The referred orders no live statement of this home has counted yet. */
function uncountedOrders(homeId: string, orders: ReferredOrder[]): ReferredOrder[] {
  const statements = getDb()
    .prepare("SELECT lines_json FROM commission_statements WHERE home_id = ? AND status != 'void'")
    .all(homeId) as { lines_json: string }[];
  const counted = new Set(
    statements.flatMap((s) => (JSON.parse(s.lines_json) as { orderId: string }[]).map((l) => l.orderId)),
  );
  return orders.filter((o) => !counted.has(o.orderId));
}

/** The month after the last live statement; with none, the one the agreement started in. */
export function firstOpenMonth(homeId: string): string {
  runMigrations();
  const { last } = getDb()
    .prepare("SELECT MAX(month) AS last FROM commission_statements WHERE home_id = ? AND status != 'void'")
    .get(homeId) as { last: string | null };
  if (last) return nextMonth(last);
  const startedOn = readPartner(homeId)?.startedOn;
  if (!startedOn) throw new PartnerError("partner_not_found");
  return monthOf(startedOn);
}

function freeAdjustments(homeId: string): Adjustment[] {
  const rows = getDb()
    .prepare(
      `SELECT id, amount_cents, reason, kind, created_at FROM commission_adjustments
        WHERE home_id = ? AND statement_id IS NULL AND dismissed = 0
        ORDER BY created_at, id`,
    )
    .all(homeId) as { id: string; amount_cents: number; reason: string; kind: Adjustment["kind"]; created_at: string }[];
  return rows.map((r) => ({
    id: r.id, amountCents: r.amount_cents, reason: r.reason, kind: r.kind, createdAt: r.created_at,
  }));
}

const monthOfInstant = (iso: string) => monthOf(shopDateStr(new Date(iso)));
const laterMonth = (a: string, b: string) => (a > b ? a : b);

type Confirmed = ReferredOrder & { confirmedAt: string };

function byConfirmation(a: Confirmed, b: Confirmed): number {
  if (a.confirmedAt !== b.confirmedAt) return a.confirmedAt < b.confirmedAt ? -1 : 1;
  return a.orderId < b.orderId ? -1 : 1;
}

/** Oldest first: the open months with something in them, and always the current one. */
export function openMonths(homeId: string, today: string, orders = referredOrders(homeId, today)): MonthView[] {
  const firstOpen = firstOpenMonth(homeId);
  const months = new Map<string, { orders: Confirmed[]; adjustments: Adjustment[] }>();
  const bucket = (month: string) => {
    const found = months.get(month) ?? { orders: [], adjustments: [] };
    months.set(month, found);
    return found;
  };

  const confirmed = uncountedOrders(homeId, orders)
    .filter((o): o is Confirmed => o.confirmedAt !== null)
    .sort(byConfirmation);
  // An order whose own month is closed goes into the first open one.
  for (const o of confirmed) bucket(laterMonth(monthOfInstant(o.confirmedAt), firstOpen)).orders.push(o);

  const firstWithOrders = [...months.keys()].sort()[0];
  for (const a of freeAdjustments(homeId)) {
    const made = monthOfInstant(a.createdAt);
    const month = firstWithOrders && firstWithOrders <= made ? firstWithOrders : laterMonth(made, firstOpen);
    bucket(month).adjustments.push(a);
  }
  bucket(monthOf(today));

  return [...months]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([month, { orders, adjustments }]) => {
      const terms = termsFor(homeId, month);
      const commission = computeCommission(orders, terms);
      const adjustmentsCents = adjustments.reduce((sum, a) => sum + a.amountCents, 0);
      return {
        month,
        terms,
        lines: orders.map((o, i) => ({
          ...o,
          commissionCents: commission.lines[i].commissionCents,
          late: monthOfInstant(o.confirmedAt) !== month,
        })),
        adjustments,
        salesCents: commission.salesCents,
        commissionCents: commission.commissionCents,
        adjustmentsCents,
        totalCents: commission.commissionCents + adjustmentsCents,
      };
    });
}

/** Referred, not yet confirmed and not in any statement. */
export function pendingOrders(homeId: string, today: string, orders = referredOrders(homeId, today)): ReferredOrder[] {
  return uncountedOrders(homeId, orders).filter((o) => o.state === "pending");
}

/** What the unconfirmed orders would earn, always at the base rate. */
export function pendingEstimate(
  homeId: string,
  today: string,
  orders = referredOrders(homeId, today),
): { count: number; baseCents: number; commissionCents: number } {
  const pending = pendingOrders(homeId, today, orders);
  const baseCents = pending.reduce((sum, o) => sum + o.baseCents, 0);
  const terms = { ...termsFor(homeId, monthOf(today)), thresholdCents: null };
  return { count: pending.length, baseCents, commissionCents: commissionOn(baseCents, terms) };
}
