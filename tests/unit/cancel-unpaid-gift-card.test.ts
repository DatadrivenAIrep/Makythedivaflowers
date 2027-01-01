// @vitest-environment node
// Cancelling an order gives its gift card back what the order took from it, and nothing else.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import os from "node:os";
import path from "node:path";
import { promises as fs } from "node:fs";
import Stripe from "stripe";

vi.mock("@/lib/stripe-server", async () => {
  const { default: S } = await import("stripe");
  return { stripe: { webhooks: new S("sk_test_offline").webhooks } };
});
vi.mock("@/lib/order-notifications", () => ({ notifyOrderPaid: vi.fn(async () => {}) }));
vi.mock("@/lib/messaging", () => ({ sendMessage: vi.fn(async () => ({ status: "sent" })) }));
vi.mock("@/lib/notify-owner", () => ({ notifyOwner: vi.fn(async () => {}) }));
vi.mock("@/lib/analytics-server", () => ({ sendPurchaseToGA4: vi.fn(async () => {}) }));
vi.mock("@/lib/print-queue", () => ({ enqueuePrintJob: vi.fn(async () => {}) }));

import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { getGiftCardById, issueGiftCard, redeem } from "@/lib/gift-card-storage";
import { markPaidManual } from "@/lib/order-mutations";
import { getOrder, saveOrder } from "@/lib/order-storage";
import { PATCH as cancel } from "@/app/api/admin/orders/[id]/cancel/route";
import { POST as webhook } from "@/app/api/stripe/webhook/route";
import { makeOrder } from "../factories/order";

const SECRET = "whsec_test_cancel_gift_card";
const TOTAL = 9500;
let dir = "";

beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "diva-cancel-gc-"));
  vi.stubEnv("SQLITE_FILE", path.join(dir, "shop.sqlite"));
  vi.stubEnv("ORDER_STORAGE_FILE", path.join(dir, "orders.json"));
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", SECRET);
  vi.stubEnv("LOYALTY_API_KEY", "");
  for (const m of ["log", "error"] as const) vi.spyOn(console, m).mockImplementation(() => {});
  runMigrations();
});
afterEach(async () => {
  closeDb();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await fs.rm(dir, { recursive: true, force: true });
});

/** A $100 card with $70 left, spent on another order, applied to o1 for `cents`. */
async function orderWithCard(cents = 2000) {
  const card = issueGiftCard({ initialCents: 10000, recipientEmail: "a@b.com" });
  redeem(card.id, "another-order", 3000);
  await saveOrder({
    ...makeOrder({ id: "o1", paymentStatus: "pending", windowDate: "2099-01-01" }),
    amountPaidCents: 0, giftCardId: card.id, giftCardCents: cents, stripePaymentIntentId: "pi_1",
  });
  return card.id;
}
async function payForm(cents = TOTAL - 2000) {
  const body = JSON.stringify({ id: "evt_1", object: "event", type: "payment_intent.succeeded", data: { object: { id: "pi_1", amount_received: cents } } });
  const signature = Stripe.webhooks.generateTestHeaderString({ payload: body, secret: SECRET });
  expect((await webhook(new Request("http://t", { method: "POST", headers: { "stripe-signature": signature }, body }))).status).toBe(200);
}
async function press(refund = false) {
  const res = await cancel(new Request("http://t", { method: "PATCH", body: JSON.stringify({ refund }) }), { params: Promise.resolve({ id: "o1" }) });
  expect(res.status).toBe(200);
}
const balance = (id: string) => getGiftCardById(id)!.balanceCents;
const movements = () =>
  getDb().prepare("SELECT type, amount_cents AS cents FROM gift_card_redemptions WHERE order_id = 'o1' ORDER BY rowid").all().map((r) => ({ ...(r as object) }));

describe("an order that never took money from the card", () => {
  it("not paid: cancelled as often as you like, the card keeps its balance", async () => {
    const card = await orderWithCard();
    await press();
    await press();
    expect((await getOrder("o1"))!.status).toBe("canceled");
    expect([balance(card), movements()]).toEqual([7000, []]);
  });

  it.each([false, true])("paid whole in cash instead (refunded: %s): neither", async (refund) => {
    const card = await orderWithCard();
    await markPaidManual("o1", { method: "cash" });
    await press(refund);
    expect([balance(card), movements()]).toEqual([7000, []]);
  });
});

describe("an order that did take money from the card", () => {
  it.each([false, true])("gets it back, once (refunded: %s)", async (refund) => {
    const card = await orderWithCard();
    await payForm();
    await payForm();
    expect([balance(card), movements()]).toEqual([5000, [{ type: "redeem", cents: 2000 }]]);
    await press(refund);
    await press(refund);
    expect([balance(card), movements()]).toEqual([7000, [{ type: "redeem", cents: 2000 }, { type: "refund", cents: -2000 }]]);
  });

  it("never more than it took, whatever the order says now", async () => {
    const card = await orderWithCard();
    await payForm();
    getDb().prepare("UPDATE orders SET gift_card_cents = 4500 WHERE id = 'o1'").run();
    await press();
    expect(balance(card)).toBe(7000);
  });

  it("what other orders took stays taken", async () => {
    const card = await orderWithCard();
    await payForm();
    redeem(card, "a-third-order", 1000);
    await press();
    expect(balance(card)).toBe(6000);
  });
});
