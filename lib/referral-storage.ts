import "server-only";
import { getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { withTransaction } from "@/lib/db-tx";
import { sameAddress } from "@/lib/address-key";
import { deliveryName } from "@/lib/delivery-name";
import { usPhone10 } from "@/lib/format";
import { getActivePartnerBySlug, getPartner, listPartners, readPartner } from "@/lib/funeral-partners";
import { recordOrderChange } from "@/lib/order-history";
import { rowToOrder, type OrderRow } from "@/lib/order-row";
import { activeOrderVisibilitySql } from "@/lib/order-visibility";
import { listPeople } from "@/lib/partner-people";
import { requestHome } from "@/lib/partner-requests";
import { readReferral } from "@/lib/referral-cookie";
import { shopDateStr } from "@/lib/tv-slots";
import type { Address } from "@/types/address";
import type { Partner, ReferralVia } from "@/types/funeral-partner";
import type { Order } from "@/types/order";

const SUGGESTION_DAYS = 90;

export type Referral = {
  homeId: string | null;
  homeName: string | null;
  via: ReferralVia | null;
  actor: string;
  at: string;
};

export type PossibleReferral = {
  orderId: string;
  orderNumber: number | null;
  createdAt: string;
  /** null when the only name is the buyer's. */
  recipientName: string | null;
  homeId: string;
  homeName: string;
};

type ReferralErrorCode =
  | "order_not_found" | "partner_not_found" | "event_order" | "house_account" | "out_of_dates";

export class ReferralError extends Error {
  code: ReferralErrorCode;
  constructor(code: ReferralErrorCode) {
    super(code);
    this.name = "ReferralError";
    this.code = code;
  }
}

function readRow(orderId: string): Referral | null {
  const row = getDb()
    .prepare(
      `SELECT r.home_id, h.name, r.via, r.actor, r.updated_at
         FROM order_referrals r LEFT JOIN funeral_homes h ON h.id = r.home_id
        WHERE r.order_id = ?`,
    )
    .get(orderId) as
    | { home_id: string | null; name: string | null; via: ReferralVia | null; actor: string; updated_at: string }
    | undefined;
  return row
    ? { homeId: row.home_id, homeName: row.name, via: row.via, actor: row.actor, at: row.updated_at }
    : null;
}

export function getReferral(orderId: string): Referral | null {
  runMigrations();
  return readRow(orderId);
}

/** Never throws: a lost attribution must not stop a payment. */
export function claimReferralFromCookie(orderId: string, cookieHeader: string | null, now: Date = new Date()): void {
  try {
    const click = readReferral(cookieHeader, now);
    if (!click) return;
    const home = getActivePartnerBySlug(click.slug);
    if (!home) return;
    // The last link wins over an earlier link's claim, never over what the shop
    // marked (a «No» included). The same home again keeps how it first arrived.
    getDb()
      .prepare(
        `INSERT INTO order_referrals (order_id, home_id, via, actor, created_at, updated_at)
         VALUES (?, ?, ?, 'system', ?, ?)
         ON CONFLICT(order_id) DO UPDATE SET
           home_id = excluded.home_id, via = excluded.via, updated_at = excluded.updated_at
         WHERE order_referrals.actor = 'system' AND order_referrals.home_id IS NOT excluded.home_id`,
      )
      .run(orderId, home.id, click.via, now.toISOString(), now.toISOString());
  } catch (e) {
    console.error(JSON.stringify({ event: "referral_claim_failed", orderId, error: String(e) }));
  }
}

/**
 * An order the home's director put together. Never throws, and never replaces a
 * mark, a «No» from the shop included. It counts even if the agreement ended
 * before the family paid. False when it could not be saved.
 */
export function attributeDirectorOrder(orderId: string, homeId: string, now: Date = new Date()): boolean {
  try {
    runMigrations();
    const at = now.toISOString();
    getDb()
      .prepare(
        `INSERT INTO order_referrals (order_id, home_id, via, actor, created_at, updated_at)
         VALUES (?, ?, 'director', 'director', ?, ?)
         ON CONFLICT(order_id) DO NOTHING`,
      )
      .run(orderId, homeId, at, at);
    return true;
  } catch (e) {
    console.error(JSON.stringify({ event: "referral_director_failed", orderId, error: String(e) }));
    return false;
  }
}

function assertAttributable(order: Order, homeId: string): void {
  const home = readPartner(homeId);
  if (!home || home.status === "none" || !home.startedOn) throw new ReferralError("partner_not_found");
  if (order.source === "event") throw new ReferralError("event_order");
  if (order.houseAccountId || order.paymentMethod === "house-account") throw new ReferralError("house_account");
  // Its director put it together: the system credits it whatever the dates, so the shop can too.
  if (requestHome(order.id)?.id === homeId) return;
  const day = shopDateStr(new Date(order.createdAt));
  if (day < home.startedOn || (home.endedOn && day > home.endedOn)) throw new ReferralError("out_of_dates");
}

/** What Maky marks by hand, which wins over the cookie. A null home means nobody referred it. */
export async function setReferral(input: {
  orderId: string;
  homeId: string | null;
  via: ReferralVia;
  actor: string;
}): Promise<Referral> {
  runMigrations();
  const { orderId, homeId, actor } = input;
  const via = homeId === null ? null : input.via;
  const { before, after, moved } = withTransaction(() => {
    const db = getDb();
    const row = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId) as OrderRow | undefined;
    if (!row) throw new ReferralError("order_not_found");
    if (homeId !== null) assertAttributable(rowToOrder(row), homeId);
    const before = readRow(orderId);
    const now = new Date().toISOString();
    // Confirming the home it already has keeps how the order got there, but it
    // becomes the shop's mark: a later link must not replace it.
    if (before && before.homeId === homeId) {
      if (before.actor === actor) return { before, after: before, moved: false };
      db.prepare("UPDATE order_referrals SET actor = ?, updated_at = ? WHERE order_id = ?").run(actor, now, orderId);
      return { before, after: readRow(orderId) as Referral, moved: false };
    }
    db.prepare(
      `INSERT INTO order_referrals (order_id, home_id, via, actor, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(order_id) DO UPDATE SET
         home_id = excluded.home_id, via = excluded.via, actor = excluded.actor, updated_at = excluded.updated_at`,
    ).run(orderId, homeId, via, actor, now, now);
    return { before, after: readRow(orderId) as Referral, moved: true };
  });
  // A first «No» is saved so it stops being suggested, but no attribution changed.
  if (moved && (homeId !== null || before?.homeId)) {
    const label = (r: Referral | null) => r?.homeName ?? "sin funeraria";
    await recordOrderChange({
      orderId, actor, kind: "referral", summary: `Referido: ${label(before)} → ${label(after)}`,
    });
  }
  return after;
}

type CandidateRow = {
  id: string; order_number: number | null; created_at: string; address_json: string | null;
  recipient_name: string; contact_name: string | null;
};

/** Unanswered deliveries to a partner's address. Never attributed alone: Maky says yes or no. */
export function possibleReferrals(now: Date = new Date()): PossibleReferral[] {
  const homes = listPartners().filter((h) => h.status === "active");
  if (homes.length === 0) return [];
  const since = new Date(now.getTime() - SUGGESTION_DAYS * 86_400_000).toISOString();
  const rows = getDb()
    .prepare(
      `SELECT o.id, o.order_number, o.created_at, o.address_json,
              o.recipient_name, o.contact_name
         FROM orders o LEFT JOIN order_referrals r ON r.order_id = o.id
        WHERE r.order_id IS NULL
          AND o.fulfillment_method = 'delivery' AND o.fulfillment_status != 'canceled'
          AND o.source != 'event'
          AND o.house_account_id IS NULL AND COALESCE(o.payment_method, '') != 'house-account'
          AND ${activeOrderVisibilitySql("o")}
          AND o.created_at >= ?
        ORDER BY o.created_at DESC`,
    )
    .all(since) as CandidateRow[];
  return rows.flatMap((r) => {
    let address: Address;
    try {
      address = JSON.parse(r.address_json ?? "") as Address;
    } catch {
      return [];
    }
    const day = shopDateStr(new Date(r.created_at));
    const home = homes.find((h) => h.startedOn && day >= h.startedOn && sameAddress(h.address, address));
    if (!home) return [];
    return [{
      orderId: r.id,
      orderNumber: r.order_number,
      createdAt: r.created_at,
      recipientName: deliveryName({
        method: "delivery",
        recipientName: r.recipient_name,
        buyerName: r.contact_name,
      }),
      homeId: home.id,
      homeName: home.name,
    }];
  });
}

export type ReferralState = {
  /** The shop marked or answered it, so it is not only what a link or a director claimed. */
  confirmedByShop: boolean;
  /** A closed month counted it: changing it becomes a correction. */
  inStatement: boolean;
  /** An unanswered delivery to a partner's address. */
  suggestedHomeId: string | null;
  /** Whose director put it together, whoever it is credited to now. */
  directorHomeId: string | null;
};

export function referralState(orderId: string): ReferralState {
  const referral = getReferral(orderId);
  const counted = getDb()
    .prepare("SELECT 1 FROM commission_statements WHERE status != 'void' AND instr(lines_json, ?) > 0")
    .get(`"orderId":${JSON.stringify(orderId)}`);
  return {
    confirmedByShop: referral !== null && referral.actor !== "system" && referral.actor !== "director",
    inStatement: !!counted,
    suggestedHomeId: referral ? null : (possibleReferrals().find((p) => p.orderId === orderId)?.homeId ?? null),
    directorHomeId: requestHome(orderId)?.id ?? null,
  };
}

/** The home's own number and those of its people with access. */
function homePhones(home: Partner): Set<string> {
  const phones = [usPhone10(home.phone), ...listPeople(home.id).map((p) => p.phone)];
  return new Set(phones.filter((p): p is string => p !== null));
}

export function buyerLooksLikeHome(order: Order, home: Partner): boolean {
  const buyer = usPhone10(order.contact.phone);
  return buyer !== null && homePhones(home).has(buyer);
}

/**
 * The orders a home may have bought itself, which only a link or its director credited to it.
 * Kept apart from the ledger's lines: those are frozen in the home's report.
 */
export function ordersBoughtByHome(home: Partner): string[] {
  const phones = homePhones(home);
  if (phones.size === 0) return [];
  const rows = getDb()
    .prepare(
      `SELECT o.id, o.contact_phone AS phone FROM order_referrals r JOIN orders o ON o.id = r.order_id
        WHERE r.home_id = ? AND r.actor IN ('system', 'director')`,
    )
    .all(home.id) as { id: string; phone: string | null }[];
  return rows.filter((r) => phones.has(usPhone10(r.phone) ?? "")).map((r) => r.id);
}

export type ReferralView = { homeId: string; homeName: string; via: ReferralVia; buyerLooksLikeHome: boolean };

/** What the order's detail shows; null when no home is credited. */
export function referralView(order: Order): ReferralView | null {
  const referral = getReferral(order.id);
  if (!referral?.homeId) return null;
  const home = getPartner(referral.homeId);
  return {
    homeId: referral.homeId,
    homeName: referral.homeName ?? "",
    via: referral.via as ReferralVia,
    buyerLooksLikeHome: home !== null && buyerLooksLikeHome(order, home),
  };
}
