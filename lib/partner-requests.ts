// What a funeral director assembles in the portal. It is not an order until the family pays.
import "server-only";
import { randomUUID } from "node:crypto";
import { PRODUCTS } from "@/data/products";
import { SMALLER_SYMPATHY_SLUGS, SYMPATHY_PRODUCT_SLUGS } from "@/data/sympathy-pieces";
import { cartSubtotalCents, resolveCartLine } from "@/lib/cart-helpers";
import { getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { withTransaction } from "@/lib/db-tx";
import { readPartner } from "@/lib/funeral-partners";
import { readPerson } from "@/lib/partner-people";
import { partnerPhone10 } from "@/lib/partner-phone";
import { applyPriceOverrides, getAllPriceOverrides } from "@/lib/product-prices";
import { generateCode } from "@/lib/short-code";
import { computeDeliveryCentsForZip, computeOrderTotals } from "@/lib/totals";
import { addDaysStr, parseHhmm, shopDateStr, shopMinutesOfDay, slotForTime } from "@/lib/tv-slots";
import type { RequestInput, RequestLine } from "@/schemas/partner-request";
import type { Partner } from "@/types/funeral-partner";
import type { CartLine, CatalogCartLine, OrderFulfillment, OrderTotals } from "@/types/order";

const DAY_MS = 86_400_000;
const MAX_PER_DAY = 30;
const PERSON_WINDOW_MS = 15 * 60_000;
const MAX_PER_PERSON = 10;
const LIST_DAYS = 30;
const SYMPATHY_SLUGS: ReadonlySet<string> = new Set([...SYMPATHY_PRODUCT_SLUGS, ...SMALLER_SYMPATHY_SLUGS]);

/** "expired" is worked out from the delivery time, never saved. */
export type RequestState = "waiting" | "paid" | "canceled" | "expired";
/** `cents` is the whole line, not one piece. */
export type RequestTitle = { en: string; es: string; qty: number; cents: number };
export type PartnerRequest = {
  id: string; code: string; homeId: string; personId: string;
  payer: { name: string; phone: string; locale: "en" | "es" };
  lines: CartLine[]; titles: RequestTitle[];
  totals: OrderTotals; fulfillment: Extract<OrderFulfillment, { method: "delivery" }>;
  state: RequestState; orderId: string; createdAt: string; paidAt: string | null;
};

type RequestErrorCode =
  | "not_active" | "zip_not_in_zone" | "product_unavailable" | "past_time" | "phone_invalid"
  | "price_changed" | "too_many" | "rate_limited" | "not_found" | "not_waiting" | "already_paid" | "stripe_unavailable";

export class RequestError extends Error {
  code: RequestErrorCode;
  constructor(code: RequestErrorCode) {
    super(code);
    this.name = "RequestError";
    this.code = code;
  }
}

type Row = {
  id: string; code: string; home_id: string; person_id: string;
  payer_name: string; payer_phone: string; locale: "en" | "es";
  lines_json: string; titles_json: string; totals_json: string; fulfillment_json: string;
  status: "waiting" | "paid" | "canceled"; order_id: string; paid_at: string | null; created_at: string;
};

/** The instant of a New York wall time, whatever zone this machine is in. */
function shopInstant(date: string, time: string): Date {
  const summer = new Date(`${date}T${time}:00-04:00`);
  const inSummerTime = shopDateStr(summer) === date && shopMinutesOfDay(summer) === parseHhmm(time);
  return inSummerTime ? summer : new Date(`${date}T${time}:00-05:00`);
}

function toRequest(r: Row, now: Date): PartnerRequest {
  const fulfillment = JSON.parse(r.fulfillment_json) as PartnerRequest["fulfillment"];
  const late = r.status === "waiting" && now >= payCutoff({ fulfillment });
  return {
    id: r.id, code: r.code, homeId: r.home_id, personId: r.person_id,
    payer: { name: r.payer_name, phone: r.payer_phone, locale: r.locale },
    lines: JSON.parse(r.lines_json) as CartLine[],
    titles: JSON.parse(r.titles_json) as RequestTitle[],
    totals: JSON.parse(r.totals_json) as OrderTotals,
    fulfillment,
    state: late ? "expired" : r.status,
    orderId: r.order_id, createdAt: r.created_at, paidAt: r.paid_at,
  };
}

function readBy(column: "id" | "code" | "client_key", value: string): Row | undefined {
  return getDb().prepare(`SELECT * FROM partner_requests WHERE ${column} = ?`).get(value) as Row | undefined;
}

/** What these pieces cost today delivered to this ZIP, exactly as the web checkout charges them. Saves nothing. */
export function priceRequest(
  lines: readonly RequestLine[],
  zip: string,
): { lines: CatalogCartLine[]; titles: RequestTitle[]; totals: OrderTotals } {
  const catalog = applyPriceOverrides(PRODUCTS, getAllPriceOverrides());
  const cart = lines.map(({ productId, variantId, qty }): CatalogCartLine => ({
    kind: "catalog", productId, variantId, addOnIds: [], qty,
  }));
  const titles = cart.map((line): RequestTitle => {
    const found = resolveCartLine(line, catalog);
    if (!found || !found.product.active || !SYMPATHY_SLUGS.has(found.product.slug) || found.lineTotalCents <= 0) {
      throw new RequestError("product_unavailable");
    }
    const { product, variant } = found;
    // The size is only worth naming when there was one to choose.
    const size = (lang: "en" | "es") => (product.variants.length > 1 ? ` (${variant.label[lang]})` : "");
    return {
      en: product.title.en + size("en"), es: product.title.es + size("es"),
      qty: line.qty, cents: found.lineTotalCents,
    };
  });
  const deliveryCents = computeDeliveryCentsForZip(zip);
  if (deliveryCents === null) throw new RequestError("zip_not_in_zone");
  return { lines: cart, titles, totals: computeOrderTotals(cartSubtotalCents(cart, catalog), deliveryCents) };
}

function uniqueCode(): string {
  for (let i = 0; i < 5; i++) {
    const code = generateCode();
    if (!readBy("code", code)) return code;
  }
  throw new Error("could not allocate a unique request code");
}

/**
 * The same `clientKey` always gives back the request it first made, whatever
 * changed since: it is a second tap, or a retry after the signal was lost.
 */
export function createRequest(
  home: Partner,
  personId: string,
  input: RequestInput,
  now: Date = new Date(),
): { request: PartnerRequest; created: boolean } {
  runMigrations();
  return withTransaction(() => {
    const db = getDb();
    const before = readBy("client_key", input.clientKey);
    if (before) {
      if (before.home_id !== home.id) throw new RequestError("not_found");
      return { request: toRequest(before, now), created: false };
    }
    const current = readPartner(home.id);
    if (current?.status !== "active") throw new RequestError("not_active");
    const sender = readPerson(home.id, personId);
    if (!sender) throw new RequestError("not_found");
    const phone = partnerPhone10(input.payerPhone);
    if (!phone) throw new RequestError("phone_invalid");
    if (now >= shopInstant(input.date, input.time)) throw new RequestError("past_time");
    const priced = priceRequest(input.lines, input.address.zip);
    if (priced.totals.totalCents !== input.expectedTotalCents) throw new RequestError("price_changed");
    const created = (column: "home_id" | "person_id", value: string, withinMs: number) =>
      (db.prepare(`SELECT COUNT(*) AS n FROM partner_requests WHERE ${column} = ? AND created_at > ?`)
        .get(value, new Date(now.getTime() - withinMs).toISOString()) as { n: number }).n;
    if (created("home_id", home.id, DAY_MS) >= MAX_PER_DAY) throw new RequestError("too_many");
    if (created("person_id", personId, PERSON_WINDOW_MS) >= MAX_PER_PERSON) throw new RequestError("rate_limited");

    const cardMessage = input.cardMessage?.trim();
    const fulfillment: PartnerRequest["fulfillment"] = {
      method: "delivery",
      recipient: { name: input.recipientName, phone: current.phone ?? sender.phone },
      address: input.address,
      window: { date: input.date, slot: slotForTime(input.time), time: input.time },
      ...(cardMessage ? { cardMessage } : {}),
    };
    const id = randomUUID();
    const at = now.toISOString();
    const orderId = `do_${now.getTime().toString(36)}_${generateCode().slice(0, 6).toLowerCase()}`;
    db.prepare(
      `INSERT INTO partner_requests (id, code, client_key, home_id, person_id, payer_name, payer_phone, locale,
         consent_at, lines_json, titles_json, totals_json, fulfillment_json, window_date, window_time,
         order_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id, uniqueCode(), input.clientKey, home.id, personId, input.payerName, phone, input.payerLocale,
      at, JSON.stringify(priced.lines), JSON.stringify(priced.titles), JSON.stringify(priced.totals),
      JSON.stringify(fulfillment), input.date, input.time, orderId, at, at,
    );
    return { request: toRequest(readBy("id", id) as Row, now), created: true };
  });
}

export function getRequest(id: string, now: Date = new Date()): PartnerRequest | null {
  runMigrations();
  const row = readBy("id", id);
  return row ? toRequest(row, now) : null;
}

export function getRequestByCode(code: string, now: Date = new Date()): PartnerRequest | null {
  runMigrations();
  const row = readBy("code", code);
  return row ? toRequest(row, now) : null;
}

/** The home whose director put this order together. */
export function requestHome(orderId: string): { id: string; name: string } | null {
  runMigrations();
  const row = getDb()
    .prepare("SELECT h.id, h.name FROM partner_requests r JOIN funeral_homes h ON h.id = r.home_id WHERE r.order_id = ?")
    .get(orderId) as { id: string; name: string } | undefined;
  return row ?? null;
}

export const requestHomeName = (orderId: string): string | null => requestHome(orderId)?.name ?? null;

/**
 * Newest first, each one until 30 days after the later of its creation and its
 * delivery day. One still waiting is always due today or later, so it is in.
 */
export function listRequests(homeId: string, now: Date = new Date()): PartnerRequest[] {
  runMigrations();
  const rows = getDb()
    .prepare(
      `SELECT * FROM partner_requests WHERE home_id = ? AND (created_at >= ? OR window_date >= ?)
        ORDER BY created_at DESC, rowid DESC`,
    )
    .all(
      homeId,
      new Date(now.getTime() - LIST_DAYS * DAY_MS).toISOString(),
      addDaysStr(shopDateStr(now), -LIST_DAYS),
    ) as Row[];
  return rows.map((r) => toRequest(r, now));
}

/** Every request a family can still pay, the first one due first; with `until`, only those due up to that day. */
export function waitingRequests(now: Date = new Date(), until?: string): (PartnerRequest & { homeName: string })[] {
  runMigrations();
  const rows = getDb()
    .prepare(
      `SELECT r.*, h.name AS home_name FROM partner_requests r JOIN funeral_homes h ON h.id = r.home_id
        WHERE r.status = 'waiting' AND r.window_date >= ? ${until ? "AND r.window_date <= ?" : ""}
        ORDER BY r.window_date, r.window_time, r.created_at`,
    )
    .all(shopDateStr(now), ...(until ? [until] : [])) as (Row & { home_name: string })[];
  return rows
    .map((r) => ({ ...toRequest(r, now), homeName: r.home_name }))
    .filter((r) => r.state === "waiting");
}

export type DueSoon = "today" | "tomorrow";

/** Null when it is for later, or no longer waits for payment. */
export function dueSoon(r: Pick<PartnerRequest, "state" | "fulfillment">, now: Date = new Date()): DueSoon | null {
  if (r.state !== "waiting") return null;
  const today = shopDateStr(now);
  const { date } = r.fulfillment.window;
  return date === today ? "today" : date === addDaysStr(today, 1) ? "tomorrow" : null;
}

/** The agreed delivery time: from then on the link stops charging. */
export function payCutoff(r: Pick<PartnerRequest, "fulfillment">): Date {
  const { date, time } = r.fulfillment.window;
  if (!time) throw new Error("partner request without a delivery time");
  return shopInstant(date, time);
}
