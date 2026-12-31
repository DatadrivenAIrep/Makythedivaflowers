// Seeds partner funeral homes and referred sales. The caller mocks
// order-dispatch and order-notifications, and fakes Date.
import { vi } from "vitest";
import { addFuneralHome } from "@/lib/funeral-homes";
import { setPartnerStatus, setTerms } from "@/lib/funeral-partners";
import { changeFulfillmentStatus, markPaidManual } from "@/lib/order-mutations";
import { saveOrder } from "@/lib/order-storage";
import { setReferral } from "@/lib/referral-storage";
import type { Address } from "@/types/address";
import type { Order } from "@/types/order";

export const ROSLYN: Address = { street1: "75 Mineola Ave", city: "Roslyn Heights", state: "NY", zip: "11577", country: "US" };
export const MINEOLA: Address = { street1: "200 Willis Ave", city: "Mineola", state: "NY", zip: "11501", country: "US" };
export const TERMS = { basePct: 20, topPct: 30, thresholdCents: 500_000, payDays: 15 };

/** Nothing here may ever reach the funeral home. */
export const BUYER = {
  name: "Beatriz Compradora", phone: "5169998877", email: "beatriz@example.com",
  cardMessage: "Te vamos a extrañar siempre",
};

export function at(iso: string) {
  vi.setSystemTime(new Date(iso));
}

export function partner(name: string, address: Address = ROSLYN): string {
  const { id } = setPartnerStatus(addFuneralHome({ name, address }).id, "active", "2027-01-01");
  setTerms(id, TERMS, "2027-01-01");
  return id;
}

export const totals = (totalCents: number): Order["totals"] => ({
  subtotalCents: totalCents, deliveryCents: 0, discountCents: 0, tipCents: 0, taxCents: 0, totalCents,
});

export async function order(id: string, cents: number, over: Partial<Order> = {}, o: { day?: string; recipient?: string; address?: Address } = {}) {
  await saveOrder({
    id, source: "phone", locale: "es",
    lines: [{ kind: "custom", title: "Corona", priceCents: cents, qty: 1 }],
    fulfillment: {
      method: "delivery", recipient: { name: o.recipient ?? "Familia Pérez", phone: "" }, address: o.address ?? ROSLYN,
      window: { date: o.day ?? "2027-01-10", slot: "morning" }, cardMessage: BUYER.cardMessage,
    },
    contact: { name: BUYER.name, phone: BUYER.phone, email: BUYER.email },
    totals: totals(cents),
    status: "pending", paymentStatus: "pending",
    createdAt: "2027-01-05T15:00:00.000Z", updatedAt: "2027-01-05T15:00:00.000Z",
    ...over,
  });
}

export const refer = (orderId: string, homeId: string | null) =>
  setReferral({ orderId, homeId, via: "phone", actor: "maky" });

/** A referred order, paid by hand and delivered at `iso`. */
export async function sale(homeId: string, id: string, cents: number, iso: string, recipient?: string) {
  await order(id, cents, {}, { day: iso.slice(0, 10), recipient });
  await refer(id, homeId);
  at(iso);
  await markPaidManual(id, { method: "cash" });
  await changeFulfillmentStatus(id, "delivered");
}

/** $6,200 of January sales, which earn $1,360. Leaves the clock on February 1. */
export async function january(homeId: string, recipient?: string) {
  await sale(homeId, "o1", 300_000, "2027-01-10T15:00:00.000Z", recipient);
  await sale(homeId, "o2", 220_000, "2027-01-15T15:00:00.000Z");
  await sale(homeId, "o3", 100_000, "2027-01-20T15:00:00.000Z");
  at("2027-02-01T15:00:00.000Z");
}

/** The ways an order ends up with the buyer as its own recipient. */
export const SELF_ORDERS = {
  counter: { method: "in-store", name: BUYER.name, phone: BUYER.phone },
  pickupByName: { method: "pickup", name: "  beatriz   COMPRADÓRA ", phone: "" },
  pickupByPhone: { method: "pickup", name: "Bea C.", phone: "+1 (516) 999-8877" },
  deliveredToBuyer: { method: "delivery", name: BUYER.name, phone: "" },
} as const;
export type SelfOrder = keyof typeof SELF_ORDERS;

/** An order whose saved recipient is the buyer; its id is the kind unless `id` says otherwise. */
export async function selfOrder(kind: SelfOrder, over: Partial<Order> = {}, id: string = kind) {
  const { method, name, phone } = SELF_ORDERS[kind];
  const recipient = { name, phone };
  const window = { date: "2027-01-10", slot: "morning" as const };
  const fulfillment: Order["fulfillment"] =
    method === "delivery" ? { method, recipient, address: ROSLYN, window }
    : method === "pickup" ? { method, recipient, window }
    : { method, recipient };
  await order(id, 10_000, { fulfillment, ...over });
}

/** Each of them referred, paid and handed over in January. Leaves the clock on February 1. */
export async function selfSales(homeId: string) {
  for (const kind of Object.keys(SELF_ORDERS) as SelfOrder[]) {
    await selfOrder(kind);
    await refer(kind, homeId);
    at("2027-01-10T15:00:00.000Z");
    await markPaidManual(kind, { method: "cash" });
    await changeFulfillmentStatus(kind, "delivered");
  }
  at("2027-02-01T15:00:00.000Z");
}

/** Fails on any spelling of the buyer the seeds use. */
export function buyerNamed(text: string): boolean {
  const plain = text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return ["beatriz", "compradora", "bea c."].some((part) => plain.includes(part));
}
