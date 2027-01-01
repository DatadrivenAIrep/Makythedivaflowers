// @vitest-environment node
// The declined-card fix seen from Stripe's side: signed events, repeated and out
// of order, with the real print queue, loyalty queue and customer hook behind.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import os from "node:os";
import path from "node:path";
import { promises as fs } from "node:fs";
import Stripe from "stripe";

const h = vi.hoisted(() => ({ email: vi.fn(), sms: vi.fn(), notifyOwner: vi.fn(), ga4: vi.fn() }));
vi.mock("@/lib/stripe-server", async () => {
  const { default: S } = await import("stripe");
  return { stripe: { webhooks: new S("sk_test_offline").webhooks } };
});
vi.mock("@/lib/order-notifications", () => ({ notifyOrderPaid: h.email }));
vi.mock("@/lib/messaging", () => ({ sendMessage: h.sms }));
vi.mock("@/lib/notify-owner", () => ({ notifyOwner: h.notifyOwner }));
vi.mock("@/lib/analytics-server", () => ({ sendPurchaseToGA4: h.ga4 }));

import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { getGiftCardById, issueGiftCard } from "@/lib/gift-card-storage";
import { createAccount } from "@/lib/house-account-storage";
import { moveOrderToAccount } from "@/lib/house-account-ledger";
import { changeFulfillmentStatus, markPaidManual, recordDeposit } from "@/lib/order-mutations";
import { getOrder, saveOrder } from "@/lib/order-storage";
import { __readAll as printJobs } from "@/lib/print-queue";
import { POST as webhook } from "@/app/api/stripe/webhook/route";
import { makeOrder } from "../factories/order";
import type { Order } from "@/types/order";

const SECRET = "whsec_test_declined_then_paid";
const TOTAL = 9500;
let dir = "";

beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "diva-declined-"));
  vi.stubEnv("SQLITE_FILE", path.join(dir, "shop.sqlite"));
  vi.stubEnv("ORDER_STORAGE_FILE", path.join(dir, "orders.json"));
  vi.stubEnv("PRINT_QUEUE_FILE", path.join(dir, "print.json"));
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", SECRET);
  vi.stubEnv("LOYALTY_API_URL", "https://loyalty.invalid");
  vi.stubEnv("LOYALTY_API_KEY", "test");
  vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
  for (const m of Object.values(h)) m.mockReset().mockResolvedValue({ status: "sent" });
  for (const m of ["log", "warn", "error"] as const) vi.spyOn(console, m).mockImplementation(() => {});
  runMigrations();
});
afterEach(async () => {
  closeDb();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  await fs.rm(dir, { recursive: true, force: true });
});

const order = (over: Partial<Order> = {}) =>
  saveOrder({
    ...makeOrder({ id: "o1", paymentStatus: "pending", windowDate: "2099-01-01" }),
    amountPaidCents: 0, stripePaymentIntentId: "pi_1", smsConsent: true, ...over,
  });
async function stripeSays(type: string, object: Record<string, unknown>) {
  const body = JSON.stringify({ id: "evt_1", object: "event", type, data: { object } });
  const signature = Stripe.webhooks.generateTestHeaderString({ payload: body, secret: SECRET });
  const res = await webhook(new Request("http://t", { method: "POST", headers: { "stripe-signature": signature }, body }));
  expect(res.status).toBe(200);
}
const declined = () => stripeSays("payment_intent.payment_failed", { id: "pi_1" });
const canceled = () => stripeSays("payment_intent.canceled", { id: "pi_1" });
const paid = (cents = TOTAL) => stripeSays("payment_intent.succeeded", { id: "pi_1", amount_received: cents });
const read = async () => (await getOrder("o1"))!;
const rows = (sql: string) => getDb().prepare(sql).all().map((r) => ({ ...(r as object) }));
const payments = () => rows("SELECT kind, method, amount_cents AS cents FROM payments ORDER BY rowid");

/** One purchase, whatever Stripe repeated: one of each. */
async function expectOneOfEach() {
  expect(h.email).toHaveBeenCalledTimes(1);
  expect(h.sms).toHaveBeenCalledTimes(1);
  expect(h.notifyOwner).toHaveBeenCalledTimes(1);
  expect(h.ga4).toHaveBeenCalledTimes(1);
  expect((await printJobs()).map((j) => j.orderId)).toEqual(["o1"]);
  expect(rows("SELECT order_id, kind FROM loyalty_sync")).toEqual([{ order_id: "o1", kind: "sync" }]);
}

describe("what Stripe says of a card declined and then a good one", () => {
  const stories: [string, (() => Promise<void>)[]][] = [
    ["in order", [declined, paid]],
    ["each event twice", [declined, declined, paid, paid]],
    ["the decline arrives after the payment", [paid, declined]],
    ["the decline arrives after the payment, and everything again", [paid, declined, declined, paid, declined]],
    ["a cancelation arrives after the payment", [declined, paid, canceled, canceled]],
    ["both at once", [() => Promise.all([declined(), paid(), declined()]).then(() => {}), paid]],
  ];
  it.each(stories)("%s: paid, waiting to be made, and one of everything", async (_what, events) => {
    await order();
    for (const event of events) await event();
    expect(await read()).toMatchObject({ status: "pending", paymentStatus: "paid", amountPaidCents: TOTAL });
    expect(payments()).toEqual([{ kind: "payment", method: "stripe", cents: TOTAL }]);
    await expectOneOfEach();
  });

  it("with a gift card for part of it: the card is debited once", async () => {
    const card = issueGiftCard({ initialCents: 5000, recipientEmail: "a@b.com" });
    await order({ giftCardId: card.id, giftCardCents: 2000 });
    for (const event of [declined, () => paid(TOTAL - 2000), () => paid(TOTAL - 2000), declined]) await event();
    expect(await read()).toMatchObject({ status: "pending", paymentStatus: "paid", amountPaidCents: TOTAL });
    expect(getGiftCardById(card.id)!.balanceCents).toBe(3000);
    expect(rows("SELECT type, amount_cents AS cents FROM gift_card_redemptions")).toEqual([{ type: "redeem", cents: 2000 }]);
    expect(payments()).toEqual([
      { kind: "payment", method: "gift-card", cents: 2000 },
      { kind: "payment", method: "stripe", cents: TOTAL - 2000 },
    ]);
  });
});

describe("a late decline or cancelation", () => {
  it.each([["declined", declined], ["canceled", canceled]])("%s: does not undo an order settled another way", async (_what, event) => {
    await order();
    await markPaidManual("o1", { method: "cash" });
    const before = await read();
    await event();
    await event();
    expect(await read()).toEqual(before);
    expect(payments()).toEqual([{ kind: "payment", method: "cash", cents: TOTAL }]);
  });

  it.each([["declined", declined], ["canceled", canceled]])("%s: nor one with a deposit, or on an account", async (_what, event) => {
    await order();
    await recordDeposit("o1", { amountCents: 1000, method: "cash" }, "maky");
    await event();
    expect((await read()).status).toBe("pending");
    moveOrderToAccount("o1", createAccount({ name: "Hotel" }).id, "maky");
    await event();
    expect(await read()).toMatchObject({ status: "pending", paymentStatus: "pending" });
    expect(rows("SELECT kind, amount_cents AS cents FROM house_account_entries")).toEqual([{ kind: "charge", cents: TOTAL - 1000 }]);
  });

  it.each([["declined", declined], ["canceled", canceled]])("%s: nor one the shop is already making, before it is paid", async (_what, event) => {
    await order();
    await changeFulfillmentStatus("o1", "preparing");
    await event();
    await event();
    expect(await read()).toMatchObject({ status: "preparing", paymentStatus: "pending" });
  });

  it("an order still waiting for its card is marked, as always", async () => {
    await order();
    await declined();
    expect((await read()).status).toBe("failed");
    await canceled();
    expect((await read()).status).toBe("canceled");
    expect(payments()).toEqual([]);
    expect(h.email).not.toHaveBeenCalled();
  });
});
