import "server-only";
import { sameBuilding } from "@/lib/address-key";
import { computeCommission } from "@/lib/commission";
import {
  openMonths, pendingEstimate, pendingOrders, referredOrders, type MonthView, type ReferredOrder,
} from "@/lib/commission-ledger";
import {
  listStatements, type CommissionStatement, type PayoutMethod, type StatementStatus,
} from "@/lib/commission-statements";
import { getDb } from "@/lib/db";
import { deliveryPhotoPath, deliveryPhotoTokens } from "@/lib/delivery-photos";
import { monthOf, termsFor } from "@/lib/funeral-partners";
import { unreadFor } from "@/lib/partner-chat";
import { errorCode } from "@/lib/partner-sms";
import { buttonSnippet, referralUrl } from "@/lib/referral-link";
import { shopDateStr } from "@/lib/tv-slots";
import type { Address } from "@/types/address";
import type { OrderFulfillment } from "@/types/order";
import type { Partner, ReferralVia } from "@/types/funeral-partner";

// The only way out of the shop's data to a partner funeral home. Every object
// is written field by field, never spread: a field added to an order, a line or
// a statement must not reach the home by itself.

const RECENT = 10;

export type PortalOrder = {
  /** Place in the list. Never made from the orderId. */
  key: string;
  number: number | null;
  /** Days are New York days. */
  placedOn: string;
  title: { en: string; es: string };
  method: OrderFulfillment["method"];
  recipientName: string | null;
  dueDate: string;
  /** `void`: canceled, refunded or charged to a house account; it earns nothing. */
  status: "scheduled" | "delivered" | "void";
  /** The link the family got by MMS; only for a delivery already made at the home itself. */
  photoUrl: string | null;
  via: ReferralVia;
  baseCents: number;
  commissionCents: number;
  estimated: boolean;
  month: string;
  /** "FC-1001" once it is in a report. */
  report: string | null;
};

export type PortalStatement = {
  id: string;
  number: string;
  month: string;
  orderCount: number;
  totalCents: number;
  status: StatementStatus;
  dueDate: string;
  paidOn: string | null;
  paidMethod: PayoutMethod | null;
  paidReference: string | null;
};

export type PortalSummary = {
  month: string;
  /** Adjustments included. */
  monthCents: number;
  /** The part of monthCents that is not commission: balances carried and manual adjustments. Never their reasons. */
  monthAdjustmentsCents: number;
  pendingCents: number;
  pendingCount: number;
  dueCents: number;
  /** Months that are over and not closed yet. */
  inReview: { month: string; totalCents: number; adjustmentsCents: number }[];
  recent: PortalOrder[];
  /** What the shop wrote to this person, not to the whole home, and is still unread. */
  unreadMessages: number;
};

export type PortalOrderFilter = { month?: string; status?: PortalOrder["status"] };

type Account = {
  orders: ReferredOrder[];
  months: MonthView[];
  /** Void reports included. */
  statements: CommissionStatement[];
};

function readAccount(home: Partner, today: string): Account {
  const orders = referredOrders(home.id, today);
  return { orders, months: openMonths(home.id, today, orders), statements: listStatements(home.id) };
}

/** An order and what the home is told about its money. */
type Entry = {
  order: ReferredOrder;
  status: PortalOrder["status"];
  commissionCents: number;
  estimated: boolean;
  month: string;
  report: string | null;
};

function entriesOf(home: Partner, today: string, { orders, months, statements }: Account): Entry[] {
  const live = statements.filter((s) => s.status !== "void");
  // As the report froze it, whatever happened to the order later. Only delivered
  // orders get into one, and a delivery cannot be undone.
  const reported = live.flatMap((s) =>
    s.lines.map((l): Entry => ({
      order: l, status: "delivered", commissionCents: l.commissionCents, estimated: false, month: s.month, report: s.number,
    })),
  );
  const open = months.flatMap((m) =>
    m.lines.map((l): Entry => ({
      order: l, status: "delivered", commissionCents: l.commissionCents, estimated: false, month: m.month, report: null,
    })),
  );
  const pending = pendingOrders(home.id, today, orders);
  // Rounded on the running total, like a report, so the lines add up to pendingEstimate.
  const estimate = computeCommission(pending, { ...termsFor(home.id, monthOf(today)), thresholdCents: null });
  const unconfirmed = pending.map((o, i): Entry => ({
    order: o,
    // One delivered with money still owed is here too: the home is not told why it is only an estimate.
    status: o.delivered ? "delivered" : "scheduled",
    commissionCents: estimate.lines[i].commissionCents,
    estimated: true,
    month: monthOf(o.dueDate),
    report: null,
  }));
  const counted = new Set(reported.map((e) => e.order.orderId));
  const voided = orders
    .filter((o) => o.state === "void" && !counted.has(o.orderId))
    .map((o): Entry => ({
      order: o, status: "void", commissionCents: 0, estimated: false, month: monthOf(o.dueDate), report: null,
    }));
  return [...reported, ...open, ...unconfirmed, ...voided].sort((a, b) => newestFirst(a.order, b.order));
}

function newestFirst(a: ReferredOrder, b: ReferredOrder): number {
  if (a.createdAt !== b.createdAt) return a.createdAt > b.createdAt ? -1 : 1;
  return a.orderId > b.orderId ? -1 : 1;
}

/** Which of these orders went to the home itself. The address stays here: it is never told to the home. */
function deliveredAtHome(home: Partner, orderIds: string[]): string[] {
  const rows = getDb()
    .prepare("SELECT id, address_json FROM orders WHERE id IN (SELECT value FROM json_each(?)) AND address_json IS NOT NULL")
    .all(JSON.stringify(orderIds)) as { id: string; address_json: string }[];
  return rows.filter((r) => sameBuilding(JSON.parse(r.address_json) as Address, home.address)).map((r) => r.id);
}

function toPortalOrders(home: Partner, entries: Entry[]): PortalOrder[] {
  // A photo is uploaded before the delivery is confirmed and can still be discarded then.
  const delivered = entries.filter(({ order }) => order.method === "delivery" && order.delivered);
  // The link counts for 30 days, so a later order can go to a family's house: its door is not the home's to see.
  const tokens = deliveryPhotoTokens(deliveredAtHome(home, delivered.map(({ order }) => order.orderId)));
  return entries.map(({ order, status, commissionCents, estimated, month, report }, i) => {
    const token = tokens.get(order.orderId);
    return {
      key: String(i),
      number: order.orderNumber,
      placedOn: shopDateStr(new Date(order.createdAt)),
      title: { en: order.title.en, es: order.title.es },
      method: order.method,
      recipientName: order.recipientName,
      dueDate: order.dueDate,
      status,
      photoUrl: token ? deliveryPhotoPath(token) : null,
      via: order.via,
      baseCents: order.baseCents,
      commissionCents,
      estimated,
      month,
      report,
    };
  });
}

/** What the shop wrote to this person and is still unread. It is only a number in the menu: no page goes down for it. */
export function unreadCount(homeId: string, phone: string): number {
  try {
    return unreadFor({ homeId, phone });
  } catch (e) {
    console.error(JSON.stringify({ event: "partner_unread_failed", error: errorCode(e) }));
    return 0;
  }
}

export function portalSummary(home: Partner, today: string, phone: string): PortalSummary {
  const account = readAccount(home, today);
  const month = monthOf(today);
  const current = account.months.find((m) => m.month === month);
  const pending = pendingEstimate(home.id, today, account.orders);
  return {
    month,
    monthCents: current?.totalCents ?? 0,
    monthAdjustmentsCents: current?.adjustmentsCents ?? 0,
    pendingCents: pending.commissionCents,
    pendingCount: pending.count,
    dueCents: account.statements.reduce((sum, s) => sum + (s.status === "open" ? s.totalCents : 0), 0),
    inReview: account.months
      .filter((m) => m.month < month && (m.lines.length > 0 || m.adjustments.length > 0))
      .map((m) => ({ month: m.month, totalCents: m.totalCents, adjustmentsCents: m.adjustmentsCents })),
    recent: toPortalOrders(home, entriesOf(home, today, account).slice(0, RECENT)),
    unreadMessages: unreadCount(home.id, phone),
  };
}

/** Newest first. `months` has every month with orders, whatever the filter. */
export function portalOrders(
  home: Partner,
  today: string,
  f: PortalOrderFilter,
): { months: string[]; orders: PortalOrder[] } {
  const entries = entriesOf(home, today, readAccount(home, today));
  const shown = entries.filter(
    (e) => (f.month === undefined || e.month === f.month) && (f.status === undefined || e.status === f.status),
  );
  return {
    months: [...new Set(entries.map((e) => e.month))].sort().reverse(),
    orders: toPortalOrders(home, shown),
  };
}

/** Newest month first, void ones included. */
export function portalStatements(home: Partner): PortalStatement[] {
  return listStatements(home.id).map((s) => ({
    id: s.id,
    number: s.number,
    month: s.month,
    orderCount: s.lines.length,
    totalCents: s.totalCents,
    status: s.status,
    dueDate: s.dueDate,
    paidOn: s.paidOn,
    paidMethod: s.paidMethod,
    paidReference: s.paidReference,
  }));
}

/** Without a slug there is no link: every text comes back empty. */
export function portalLinks(home: Partner): { active: boolean; url: string; snippetEn: string; snippetEs: string } {
  if (!home.slug) return { active: false, url: "", snippetEn: "", snippetEs: "" };
  return {
    active: home.status === "active",
    url: referralUrl(home.slug),
    snippetEn: buttonSnippet(home.slug, "en"),
    snippetEs: buttonSnippet(home.slug, "es"),
  };
}
