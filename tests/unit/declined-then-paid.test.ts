// @vitest-environment node
// A card that is declined and then goes through is one ordinary paid order.
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { openMonths } from "@/lib/commission-ledger";
import { createAccount } from "@/lib/house-account-storage";
import { moveOrderToAccount, recordPayment } from "@/lib/house-account-ledger";
import { planBulk } from "@/lib/ledger-bulk";
import { changeFulfillmentStatus, markPaidManual } from "@/lib/order-mutations";
import { getPendingQueue } from "@/lib/order-queue";
import { getOrder, listDeliveriesForDate } from "@/lib/order-storage";
import { buildTvBoard } from "@/lib/tv-board";
import type { Order } from "@/types/order";
import { at, order, partner, refer } from "../helpers/funeral-sales";

vi.mock("@/lib/stripe-server", () => ({
  stripe: { webhooks: { constructEvent: (raw: string) => JSON.parse(raw) } },
}));
vi.mock("@/lib/order-dispatch", () => ({
  dispatchPaymentConfirmed: vi.fn(async () => {}), dispatchOutForDelivery: vi.fn(async () => {}), dispatchDelivered: vi.fn(async () => {}),
}));
vi.mock("@/lib/order-notifications", () => ({ notifyOrderPaid: vi.fn(async () => {}) }));
vi.mock("@/lib/print-queue", () => ({ enqueuePrintJob: vi.fn(async () => {}) }));
vi.mock("@/lib/analytics-server", () => ({ sendPurchaseToGA4: vi.fn(async () => {}) }));
vi.mock("@/lib/on-web-order-paid", () => ({ onWebOrderPaid: vi.fn(async () => {}) }));

const { POST } = await import("@/app/api/stripe/webhook/route");
const FILE = `/tmp/diva-test-declined-${process.pid}.json`;

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("ORDER_STORAGE_FILE", FILE);
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_test");
  vi.useFakeTimers({ toFake: ["Date"] });
  at("2027-01-10T15:00:00.000Z");
  runMigrations();
});
afterEach(() => {
  closeDb();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  fs.rmSync(FILE, { force: true });
});

async function stripeSays(type: string, object: Record<string, unknown>) {
  const res = await POST(new Request("http://t", {
    method: "POST", headers: { "stripe-signature": "sig" }, body: JSON.stringify({ type, data: { object } }),
  }));
  expect(res.status).toBe(200);
}
const declined = (pi = "pi_1") => stripeSays("payment_intent.payment_failed", { id: pi });
const succeeded = (pi = "pi_1") => stripeSays("payment_intent.succeeded", { id: pi, metadata: {} });

const web = (over: Partial<Order> = {}) => order("w1", 20_000, { source: "web", stripePaymentIntentId: "pi_1", ...over });
/** As saved, not as read. */
const row = () => getDb().prepare("SELECT fulfillment_status AS status, payment_status AS payment FROM orders WHERE id = 'w1'").get();

describe("una tarjeta rechazada y luego aceptada", () => {
  it("rechazada, pagada y entregada: su comisión queda confirmada", async () => {
    const home = partner("Roslyn");
    await web();
    await refer("w1", home);
    await declined();
    expect(row()).toEqual({ status: "failed", payment: "pending" });
    await succeeded();
    expect(row()).toEqual({ status: "pending", payment: "paid" });
    await changeFulfillmentStatus("w1", "delivered");

    const lines = openMonths(home, "2027-01-10").flatMap((m) => m.lines);
    expect(lines.map((l) => [l.orderId, l.state, l.commissionCents])).toEqual([["w1", "confirmed", 4000]]);
  });

  it("un rechazo que llega tarde no toca un pedido ya pagado, vaya donde vaya", async () => {
    await web();
    await succeeded();
    await declined();
    expect(row()).toEqual({ status: "pending", payment: "paid" });
    await changeFulfillmentStatus("w1", "preparing");
    await declined();
    expect(row()).toEqual({ status: "preparing", payment: "paid" });
  });

  it("pagado por un link de pago también vuelve a pendiente", async () => {
    await web({ stripeCheckoutSessionId: "cs_1" });
    await declined();
    await stripeSays("checkout.session.completed", { id: "cs_1", metadata: { orderId: "w1" } });
    expect(row()).toEqual({ status: "pending", payment: "paid" });
  });

  it("cobrado a mano también", async () => {
    await web();
    await declined();
    await markPaidManual("w1", { method: "cash" });
    expect(row()).toEqual({ status: "pending", payment: "paid" });
  });

  it("cobrado por una cuenta de la casa también", async () => {
    await web();
    await declined();
    const account = createAccount({ name: "Iglesia", kind: "church" } as Parameters<typeof createAccount>[0]);
    moveOrderToAccount("w1", account.id, "maky");
    recordPayment({ accountId: account.id, amountCents: 20_000, method: "cash", actor: "maky" });
    expect(row()).toEqual({ status: "pending", payment: "paid" });
  });

  it("pasado a una cuenta de la casa vuelve a pendiente antes de cobrarse, y avanza", async () => {
    await web();
    await declined();
    const account = createAccount({ name: "Iglesia", kind: "church" } as Parameters<typeof createAccount>[0]);
    moveOrderToAccount("w1", account.id, "maky");
    expect(row()).toEqual({ status: "pending", payment: "pending" });
    await changeFulfillmentStatus("w1", "preparing");
    expect(row()).toEqual({ status: "preparing", payment: "pending" });
  });

  it("uno que ya estaba atascado en una cuenta se lee como pendiente y avanza", async () => {
    const account = createAccount({ name: "Iglesia", kind: "church" } as Parameters<typeof createAccount>[0]);
    await web({ status: "failed", houseAccountId: account.id, paymentMethod: "house-account" });
    const stuck = (await getOrder("w1"))!;
    expect(stuck.status).toBe("pending");
    expect(planBulk([stuck], { kind: "status", status: "preparing" }).run).toHaveLength(1);
    expect(row()).toEqual({ status: "failed", payment: "pending" });
    await changeFulfillmentStatus("w1", "preparing");
    expect(row()).toEqual({ status: "preparing", payment: "pending" });
  });

  it("uno que ya estaba atascado y es para hoy sale en la tele, en la bandeja y en la hoja de reparto", async () => {
    await web({ status: "failed", paymentStatus: "paid", paidAt: "2027-01-06T15:00:00.000Z", amountPaidCents: 20_000 });
    expect((await buildTvBoard()).todo.map((c) => [c.orderId, c.fulfillmentStatus])).toEqual([["w1", "pending"]]);
    expect((await getPendingQueue()).map((i) => [i.orderId, i.order.status])).toEqual([["w1", "pending"]]);
    expect((await listDeliveriesForDate("2027-01-10")).map((o) => [o.id, o.status])).toEqual([["w1", "pending"]]);
  });

  it("uno que ya estaba atascado se lee como pendiente y avanza", async () => {
    await web({ status: "failed", paymentStatus: "paid", paidAt: "2027-01-06T15:00:00.000Z", amountPaidCents: 20_000 });
    const stuck = (await getOrder("w1"))!;
    expect(stuck.status).toBe("pending");
    expect(planBulk([stuck], { kind: "status", status: "preparing" }).run).toHaveLength(1);
    // Reading it changes nothing.
    expect(row()).toEqual({ status: "failed", payment: "paid" });
    await changeFulfillmentStatus("w1", "preparing");
    await changeFulfillmentStatus("w1", "delivered");
    expect(row()).toEqual({ status: "delivered", payment: "paid" });
  });

  it("uno rechazado y sin pagar sigue como estaba y no avanza", async () => {
    await web();
    await declined();
    expect((await getOrder("w1"))!.status).toBe("failed");
    await expect(changeFulfillmentStatus("w1", "preparing")).rejects.toThrow("cannot advance from failed");
    expect(row()).toEqual({ status: "failed", payment: "pending" });
  });
});
