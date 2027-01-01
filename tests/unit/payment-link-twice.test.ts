// @vitest-environment node
// Payment links as the shop sends them, and signed Stripe events: every link of an
// order finds it, and the money is counted once.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import os from "node:os";
import path from "node:path";
import { promises as fs } from "node:fs";
import Stripe from "stripe";

const h = vi.hoisted(() => ({
  sessions: vi.fn(), email: vi.fn(), sms: vi.fn(), notifyOwner: vi.fn(), ga4: vi.fn(), print: vi.fn(),
}));
vi.mock("@/lib/stripe-server", async () => {
  const { default: S } = await import("stripe");
  return { stripe: { webhooks: new S("sk_test_offline").webhooks, checkout: { sessions: { create: h.sessions } } } };
});
vi.mock("@/lib/order-notifications", () => ({ notifyOrderPaid: h.email }));
vi.mock("@/lib/messaging", () => ({ sendMessage: h.sms }));
vi.mock("@/lib/notify-owner", () => ({ notifyOwner: h.notifyOwner }));
vi.mock("@/lib/analytics-server", () => ({ sendPurchaseToGA4: h.ga4 }));
vi.mock("@/lib/print-queue", () => ({ enqueuePrintJob: h.print }));

import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { accountBalanceCents, createAccount } from "@/lib/house-account-storage";
import { moveOrderToAccount, recordPayment } from "@/lib/house-account-ledger";
import { editOrder } from "@/lib/order-edit";
import { openMonths, referredOrders } from "@/lib/commission-ledger";
import { cancelOrder, changeFulfillmentStatus, markPaidManual, recordDeposit, settleBalance } from "@/lib/order-mutations";
import { getOrder, saveOrder } from "@/lib/order-storage";
import { cancelRequest } from "@/lib/partner-request-checkout";
import { createPromo } from "@/lib/promo";
import { POST as sendLink } from "@/app/api/admin/orders/[id]/payment-link/route";
import { POST as webhook } from "@/app/api/stripe/webhook/route";
import { makeOrder } from "../factories/order";
import { partner, refer } from "../helpers/funeral-sales";
import { NOW, paidSession, sentRequest } from "../helpers/partner-request";
import type { Order } from "@/types/order";

const SECRET = "whsec_test_payment_link";
const TOTAL = 9500;
let dir = "";
const logged: string[] = [];

beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "diva-link-"));
  vi.stubEnv("SQLITE_FILE", path.join(dir, "shop.sqlite"));
  vi.stubEnv("ORDER_STORAGE_FILE", path.join(dir, "orders.json"));
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", SECRET);
  vi.stubEnv("LOYALTY_API_URL", "https://loyalty.invalid");
  vi.stubEnv("LOYALTY_API_KEY", "test");
  vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
  for (const m of Object.values(h)) m.mockReset().mockResolvedValue({ status: "sent" });
  let n = 0;
  h.sessions.mockImplementation(async () => { n += 1; return { id: `cs_${n}`, url: `https://pay.invalid/${n}`, expires_at: 0 }; });
  logged.length = 0;
  for (const m of ["log", "warn", "error"] as const) {
    vi.spyOn(console, m).mockImplementation((...a: unknown[]) => { logged.push(a.map(String).join(" ")); });
  }
  runMigrations();
});
afterEach(async () => {
  closeDb();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  await fs.rm(dir, { recursive: true, force: true });
});

/** An order waiting for its money, and the links the shop sent for it: cs_1, cs_2... */
async function orderWithLinks(links: number, over: Partial<Order> = {}) {
  await saveOrder({
    ...makeOrder({ id: "o1", orderNumber: 1042, source: "phone", paymentStatus: "pending", windowDate: "2099-01-01" }),
    amountPaidCents: 0, contact: { name: "Robyn Buyer", email: "buyer@example.com", phone: "5165551234" }, ...over,
  });
  for (let i = 0; i < links; i++) await link();
  forget();
}
const link = async () =>
  expect((await sendLink(new Request("http://t", { method: "POST" }), { params: Promise.resolve({ id: "o1" }) })).status).toBe(200);
const forget = () => { for (const m of [h.email, h.sms, h.notifyOwner, h.ga4, h.print]) m.mockClear(); };

async function stripeSays(type: string, object: Record<string, unknown>) {
  const body = JSON.stringify({ id: "evt_1", object: "event", type, data: { object } });
  const signature = Stripe.webhooks.generateTestHeaderString({ payload: body, secret: SECRET });
  return (await webhook(new Request("http://t", { method: "POST", headers: { "stripe-signature": signature }, body }))).status;
}
/** The buyer pays a link: Stripe sends the session, and its PaymentIntent with the same order in it. */
async function pay(session: string, cents = TOTAL, orderId = "o1") {
  expect(await stripeSays("payment_intent.succeeded", { id: `pi_of_${session}`, amount_received: cents, metadata: { orderId } })).toBe(200);
  expect(await stripeSays("checkout.session.completed", {
    id: session, payment_intent: `pi_of_${session}`, amount_total: cents, metadata: { orderId }, client_reference_id: orderId,
    customer_details: { name: "Robyn Buyer", email: "buyer@example.com", phone: "+15165551234" },
  })).toBe(200);
}
const read = async () => (await getOrder("o1"))!;
const rows = (sql: string) => getDb().prepare(sql).all().map((r) => ({ ...(r as object) }));
const payments = () => rows("SELECT kind, method, amount_cents AS cents, order_id AS o FROM payments ORDER BY rowid");
const byStripe = (cents = TOTAL) => ({ kind: "payment", method: "stripe", cents, o: "o1" });
const stamps = () => rows("SELECT order_id FROM loyalty_sync WHERE kind = 'sync'").length;
const history = () => (rows("SELECT summary FROM order_changes WHERE actor = 'stripe'") as { summary: string }[]).map((r) => r.summary);
/** What the shop was told, besides the usual word of a new order. */
const told = () => h.notifyOwner.mock.calls.map(([text]) => text as string).filter((s) => !/^(Nueva orden web|Nuevo pedido de)/.test(s));
const nothingGoesOut = () => { for (const m of [h.email, h.sms, h.ga4, h.print]) expect(m).not.toHaveBeenCalled(); };

describe("one payment, whichever link was paid", () => {
  it.each([["cs_1"], ["cs_2"], ["cs_3"]])("%s of three: the order is paid once, however often Stripe repeats it", async (session) => {
    await orderWithLinks(3);
    for (let i = 0; i < 3; i++) await pay(session);
    await Promise.all([pay(session), pay(session)]);
    expect(await read()).toMatchObject({ paymentStatus: "paid", amountPaidCents: TOTAL, status: "pending" });
    expect((await read()).paidAt).toBeTruthy();
    expect(payments()).toEqual([byStripe()]);
    expect(h.sms).toHaveBeenCalledTimes(1);
    expect(h.sms.mock.calls[0][0]).toMatchObject({ template: "payment_confirmed", orderId: "o1" });
    expect([told(), history()]).toEqual([[], []]);
  });

  it("a web order: one confirmation, one stamp, one notice of a new order", async () => {
    await orderWithLinks(2, { source: "web", smsConsent: true, stripePaymentIntentId: "pi_form" });
    for (let i = 0; i < 3; i++) await pay("cs_1");
    expect((await read()).paymentStatus).toBe("paid");
    expect([h.sms.mock.calls.length, stamps(), h.notifyOwner.mock.calls.length]).toEqual([1, 1, 1]);
    expect(told()).toEqual([]);
  });

  it("the promo is used up once", async () => {
    const promo = createPromo({ code: "LINK10", kind: "percent", value: 10 });
    const totals = { subtotalCents: 8000, deliveryCents: 1500, discountCents: 800, tipCents: 0, taxCents: 0, totalCents: 8700 };
    await orderWithLinks(2, { promoId: promo.id, promoCode: promo.code, totals });
    await pay("cs_1", 8700);
    await pay("cs_2", 8700);
    expect(rows("SELECT order_id FROM promo_redemptions")).toEqual([{ order_id: "o1" }]);
  });

  it("the rest of a deposit is an ordinary payment", async () => {
    await orderWithLinks(1);
    await recordDeposit("o1", { amountCents: 1000, method: "cash" }, "maky");
    await link();
    await pay("cs_2", TOTAL - 1000);
    expect(await read()).toMatchObject({ paymentStatus: "paid", amountPaidCents: TOTAL });
    expect(payments()).toEqual([{ kind: "deposit", method: "cash", cents: 1000, o: "o1" }, byStripe(TOTAL - 1000)]);
    expect(told()).toEqual([]);
  });
});

describe("money for an order already paid", () => {
  const twice = async (session: string) => {
    const before = { order: await read(), payments: payments(), stamps: stamps() };
    forget();
    for (let i = 0; i < 2; i++) await pay(session);
    await Promise.all([pay(session), pay(session)]);
    expect({ order: await read(), payments: payments(), stamps: stamps() }).toEqual(before);
    nothingGoesOut();
    expect(told()).toHaveLength(1);
    for (const part of ["#1042", /\$95[ .]/]) expect(told()[0]).toMatch(part);
    for (const personal of ["Robyn", "buyer@", "5165551234"]) expect(told()[0]).not.toContain(personal);
    // It stays in the order's history, with the id to look for in Stripe.
    expect(history()).toEqual([expect.stringMatching(new RegExp(`\\$95\\.00 · ${session}$`))]);
  };

  it.each([["cs_1", "cs_2"], ["cs_2", "cs_1"]])("with %s and then %s", async (first, second) => {
    await orderWithLinks(2);
    await pay(first);
    await twice(second);
    // Stripe repeating the one that did pay it is no news, before or after the other.
    forget();
    await pay(first);
    expect([told(), history().length, payments().length]).toEqual([[], 1, 1]);
  });

  it("in cash, and then by link", async () => {
    await orderWithLinks(2);
    await markPaidManual("o1", { method: "cash" });
    await twice("cs_1");
  });

  it("in the checkout's own form, and then by link", async () => {
    await orderWithLinks(1, { source: "web", smsConsent: true, stripePaymentIntentId: "pi_form" });
    expect(await stripeSays("payment_intent.succeeded", { id: "pi_form", amount_received: TOTAL })).toBe(200);
    await twice("cs_1");
  });

  it("with three links: each extra one is told, once", async () => {
    await orderWithLinks(3);
    for (const s of ["cs_1", "cs_2", "cs_3", "cs_2", "cs_3", "cs_1"]) await pay(s);
    expect([told().length, history().length, payments().length]).toEqual([2, 2, 1]);
  });

  it("a link that was on its way when the order got paid does not hide its own payment", async () => {
    await orderWithLinks(1);
    h.sessions.mockImplementationOnce(async () => { await pay("cs_1"); return { id: "cs_late", url: "https://pay.invalid/late", expires_at: 0 }; });
    await link();
    forget();
    await pay("cs_1");
    expect(told()).toEqual([]);
    await twice("cs_late");
  });
});

describe("money for a cancelled order", () => {
  it.each([["cs_1"], ["cs_2"]])("%s: is recorded, the order stays cancelled and only the shop is told", async (session) => {
    const promo = createPromo({ code: "UNAVEZ", kind: "percent", value: 10 });
    await orderWithLinks(2, { source: "web", smsConsent: true, promoId: promo.id, promoCode: promo.code });
    await cancelOrder("o1", { refund: false });
    for (let i = 0; i < 3; i++) await pay(session);
    expect(await read()).toMatchObject({ status: "canceled", paymentStatus: "paid", amountPaidCents: TOTAL });
    expect(payments()).toEqual([byStripe()]);
    expect([stamps(), rows("SELECT * FROM promo_redemptions")]).toEqual([0, []]);
    nothingGoesOut();
    expect(h.notifyOwner).toHaveBeenCalledTimes(1);
    for (const part of ["#1042", /\$95[ .]/, "cancelada"]) expect(told()[0]).toMatch(part);
  });

  it("refunded before: nothing in the order changes, and the shop is told", async () => {
    await orderWithLinks(2);
    await pay("cs_1");
    await cancelOrder("o1", { refund: true });
    const before = { order: await read(), payments: payments() };
    forget();
    await pay("cs_1");
    expect(told()).toEqual([]);
    for (let i = 0; i < 2; i++) await pay("cs_2");
    expect({ order: await read(), payments: payments() }).toEqual(before);
    nothingGoesOut();
    expect(told()).toHaveLength(1);
    expect(told()[0]).toContain("cancelada");
  });
});

describe("a link for another amount than what is due today", () => {
  it.each([["raised", 12000], ["lowered", 7000]])("%s after the link: recorded as received, and told once", async (_what, total) => {
    await orderWithLinks(1);
    await editOrder("o1", { totalsOverride: { totalCents: total } }, "maky");
    await link();
    forget();
    for (let i = 0; i < 3; i++) await pay("cs_1");
    expect(await read()).toMatchObject({ paymentStatus: "paid", amountPaidCents: TOTAL });
    expect(payments()).toEqual([byStripe()]);
    expect(h.sms).toHaveBeenCalledTimes(1);
    expect(told()).toHaveLength(1);
    for (const part of ["#1042", /\$95[ .]/, `$${total / 100}.`]) expect(told()[0]).toMatch(part);
  });

  it("a deposit taken after the link: what came in is all counted", async () => {
    await orderWithLinks(1);
    await recordDeposit("o1", { amountCents: 1000, method: "cash" }, "maky");
    await pay("cs_1");
    expect((await read()).amountPaidCents).toBe(TOTAL + 1000);
    expect(payments().map((p) => (p as { cents: number }).cents)).toEqual([1000, TOTAL]);
    expect(told()).toHaveLength(1);
  });
});

describe("an order on a house account", () => {
  const entries = () => rows("SELECT kind, amount_cents AS cents, stripe_session_id AS ref FROM house_account_entries ORDER BY rowid");
  const onAccount = async () => {
    await orderWithLinks(2);
    const accountId = createAccount({ name: "Hotel" }).id;
    moveOrderToAccount("o1", accountId, "maky");
    return accountId;
  };

  it("paid with the first link: the money goes to the account, once", async () => {
    const accountId = await onAccount();
    for (let i = 0; i < 3; i++) await pay("cs_1");
    expect(entries()).toEqual([{ kind: "charge", cents: TOTAL, ref: null }, { kind: "payment", cents: -TOTAL, ref: "cs_1" }]);
    expect(accountBalanceCents(accountId)).toBe(0);
    expect(await read()).toMatchObject({ paymentStatus: "paid", amountPaidCents: TOTAL });
    expect(payments()).toEqual([{ ...byStripe(), o: null }]);
    nothingGoesOut();
    expect(told()).toEqual([]);
  });

  it("the account had already paid it: the money stays there as credit, and the shop is told once", async () => {
    const accountId = await onAccount();
    recordPayment({ accountId, amountCents: TOTAL, method: "check", actor: "maky" });
    for (let i = 0; i < 3; i++) await pay("cs_1");
    expect(accountBalanceCents(accountId)).toBe(-TOTAL);
    nothingGoesOut();
    expect(told()).toHaveLength(1);
    for (const part of ["#1042", /\$95[ .]/]) expect(told()[0]).toMatch(part);
  });

  it("cancelled: also credit, also told once", async () => {
    const accountId = await onAccount();
    await cancelOrder("o1", { refund: false });
    for (let i = 0; i < 3; i++) await pay("cs_1");
    expect(accountBalanceCents(accountId)).toBe(-TOTAL);
    expect((await read()).status).toBe("canceled");
    expect(told()).toHaveLength(1);
    expect(told()[0]).toContain("cancelada");
  });
});

describe("a payment whose order does not exist", () => {
  it("is logged without personal data, told once, and Stripe does not have to repeat it", async () => {
    for (let i = 0; i < 3; i++) await pay("cs_9", TOTAL, "do_gone");
    expect(payments()).toEqual([]);
    nothingGoesOut();
    expect(told()).toHaveLength(1);
    for (const part of [/\$95[ .]/, "pi_of_cs_9"]) expect(told()[0]).toMatch(part);
    const lines = logged.filter((l) => l.includes("cs_9"));
    expect(lines.some((l) => l.includes("do_gone"))).toBe(true);
    for (const personal of ["Robyn", "buyer@", "5165551234"]) expect([...logged, ...told()].join("\n")).not.toContain(personal);
  });
});

describe("a session without our order in its metadata", () => {
  /** A Payment Link made by hand in Stripe: whoever opens it can write client_reference_id in the address. */
  const paidByHand = async (session: string, over: Record<string, unknown>) =>
    expect(await stripeSays("checkout.session.completed", { id: session, payment_intent: `pi_of_${session}`, amount_total: 100, metadata: {}, ...over })).toBe(200);

  it.each([
    ["the number of an order", "o1"],
    ["somebody else's reference", "user_123"],
    ["nothing", null],
  ])("client_reference_id with %s: pays nothing and tells nobody", async (_, client_reference_id) => {
    await orderWithLinks(1);
    const before = await read();
    for (let i = 0; i < 2; i++) await paidByHand("cs_foreign", { client_reference_id });
    expect(await read()).toEqual(before);
    expect([payments(), history(), told()]).toEqual([[], [], []]);
    expect(rows("SELECT id FROM order_changes WHERE order_id = 'user_123'")).toEqual([]);
    nothingGoesOut();
  });

  it("is still found by its own session id, as before", async () => {
    await orderWithLinks(1);
    for (let i = 0; i < 2; i++) await paidByHand("cs_1", { client_reference_id: "o1", amount_total: TOTAL });
    expect(await read()).toMatchObject({ paymentStatus: "paid", amountPaidCents: TOTAL });
    expect(payments()).toEqual([byStripe()]);
    expect(told()).toEqual([]);
  });

  it("with both and different, the metadata says which order it is", async () => {
    await orderWithLinks(2);
    await saveOrder(makeOrder({ id: "o2", source: "phone", paymentStatus: "pending", windowDate: "2099-01-01" }));
    await paidByHand("cs_1", { client_reference_id: "o2", metadata: { orderId: "o1" }, amount_total: TOTAL });
    expect((await read()).paymentStatus).toBe("paid");
    expect((await getOrder("o2"))!.paymentStatus).toBe("pending");
    expect(payments()).toEqual([byStripe()]);

    forget();
    await paidByHand("cs_x", { client_reference_id: "o2", metadata: { orderId: "do_gone" } });
    expect((await getOrder("o2"))!.paymentStatus).toBe("pending");
    expect(told()).toHaveLength(1);
  });
});

describe("the commission of the funeral home that referred the order", () => {
  const DAY = "2027-01-10";
  let home = "";
  const referred = async (links: number) => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(`${DAY}T15:00:00.000Z`) });
    home = partner("Roslyn");
    await orderWithLinks(links, { createdAt: "2027-01-05T15:00:00.000Z" });
    await refer("o1", home);
  };
  const line = () => referredOrders(home, DAY).map((o) => [o.state, o.hasBalance]);
  const commission = () => openMonths(home, DAY).reduce((sum, m) => sum + m.commissionCents, 0);

  it("counts once an order paid twice", async () => {
    await referred(2);
    await pay("cs_1");
    await changeFulfillmentStatus("o1", "delivered");
    const once = commission();
    expect([line(), once > 0]).toEqual([[["confirmed", false]], true]);
    for (let i = 0; i < 2; i++) await pay("cs_2");
    expect([line(), commission()]).toEqual([[["confirmed", false]], once]);
  });

  it("gives nothing for a cancelled order, paid or not", async () => {
    await referred(1);
    await cancelOrder("o1", { refund: false });
    expect([line(), commission()]).toEqual([[["void", false]], 0]);
    await pay("cs_1");
    expect([line(), commission()]).toEqual([[["void", false]], 0]);
  });

  it("waits for the rest when the link asked for less than the order is worth now", async () => {
    await referred(1);
    await editOrder("o1", { totalsOverride: { totalCents: 12000 } }, "maky");
    await pay("cs_1");
    await changeFulfillmentStatus("o1", "delivered");
    expect([line(), commission()]).toEqual([[["pending", true]], 0]);
    await settleBalance("o1", "maky", "cash");
    expect(line()).toEqual([["confirmed", false]]);
    expect(commission()).toBeGreaterThan(0);
    expect(payments().map((p) => (p as { cents: number }).cents)).toEqual([TOTAL, 12000 - TOTAL]);
  });
});

describe("what a funeral director put together, whose payment makes the order", () => {
  const request = () => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOW });
    const r = sentRequest();
    forget();
    return r;
  };
  const familyPays = async (r: ReturnType<typeof sentRequest>, session: string) => {
    const metadata = { kind: "partner_request", requestId: r.id };
    expect(await stripeSays("payment_intent.succeeded", { id: `pi_${session}`, metadata })).toBe(200);
    expect(await stripeSays("checkout.session.completed", {
      ...paidSession(r, { id: session, payment_intent: `pi_${session}` }), client_reference_id: r.id, metadata,
    })).toBe(200);
  };

  it("its first payment is not money without an order, and a second one is told in the portal's words alone", async () => {
    const r = request();
    for (let i = 0; i < 2; i++) await familyPays(r, "cs_1");
    expect(await getOrder(r.orderId)).toMatchObject({ paymentStatus: "paid", stripeCheckoutSessionId: "cs_1" });
    expect([told(), history(), payments().length]).toEqual([[], [], 1]);
    await familyPays(r, "cs_2");
    expect(told()).toEqual([expect.stringMatching(/^Segundo pago del pedido #/)]);
    expect([history(), payments().length]).toEqual([[], 1]);
  });

  it("paid after it was cancelled: one note and one text, both the portal's", async () => {
    const r = request();
    await cancelRequest(r.id, "maky");
    for (let i = 0; i < 2; i++) await familyPays(r, "cs_1");
    expect((await getOrder(r.orderId))!.internalNotes).toMatch(/^Pagado después de cancelado el pedido\./);
    expect(told()).toEqual([expect.stringMatching(/^Pago recibido de un pedido cancelado o vencido/)]);
    expect([history(), payments().length]).toEqual([[], 1]);
  });
});
