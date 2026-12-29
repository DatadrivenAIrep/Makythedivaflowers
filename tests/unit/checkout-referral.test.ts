// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { issueGiftCard } from "@/lib/gift-card-storage";
import { addFuneralHome } from "@/lib/funeral-homes";
import { setReferral } from "@/lib/referral-storage";
import { setPartnerStatus } from "@/lib/funeral-partners";
import { encodeReferral } from "@/lib/referral-cookie";
import { openMonths } from "@/lib/commission-ledger";
import { changeFulfillmentStatus } from "@/lib/order-mutations";
import { getOrder, updateOrder } from "@/lib/order-storage";
import { listOrderHistory } from "@/lib/order-history";
import { shopDateStr } from "@/lib/tv-slots";
import { POST } from "@/app/api/checkout/intent/route";
import { GET } from "@/app/api/referral/route";
import type { Address } from "@/types/address";

let intentSeq = 0;
vi.mock("@/lib/stripe-server", () => ({
  stripe: {
    paymentIntents: {
      create: vi.fn(async () => { intentSeq += 1; return { id: `pi_${intentSeq}`, client_secret: "cs_1" }; }),
      update: vi.fn(async (id: string) => ({ id, client_secret: "cs_1" })),
    },
  },
}));
vi.mock("@/lib/order-notifications", () => ({ notifyOrderPaid: vi.fn(async () => {}), notifyOrderDelivered: vi.fn(async () => {}) }));
vi.mock("@/lib/print-queue", () => ({ enqueuePrintJob: vi.fn(async () => {}) }));
vi.mock("@/lib/on-web-order-paid", () => ({ onWebOrderPaid: vi.fn(async () => {}) }));

const ORDER_FILE = "/tmp/diva-test-checkout-referral-" + process.pid + ".json";
const ROSLYN: Address = { street1: "75 Mineola Ave", city: "Roslyn Heights", state: "NY", zip: "11577", country: "US" };
const NAME = "Roslyn Heights Funeral Home";
const today = () => shopDateStr(new Date());

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("ORDER_STORAGE_FILE", ORDER_FILE);
  vi.stubEnv("TWILIO_DRY_RUN", "true");
  runMigrations();
});
afterEach(() => {
  closeDb();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  fs.rmSync(ORDER_FILE, { force: true });
});

function partner() {
  const home = addFuneralHome({ name: NAME, address: ROSLYN, phone: "(516) 555-0300" });
  return setPartnerStatus(home.id, "active", today());
}

const cookie = (slug: string, via: "web" | "qr" = "web") => `diva_ref=${encodeReferral(slug, via, new Date())}`;

function body(over: Record<string, unknown> = {}) {
  return {
    locale: "en",
    lines: [{ productId: "p-arr-m01", variantId: "standard", addOnIds: [], qty: 1 }],
    form: {
      contact: { name: "Robyn Buyer", email: "a@b.com", phone: "5165550100" },
      delivery: {
        method: "delivery",
        recipient: { name: "John Smith", phone: "5165550300" },
        address: { ...ROSLYN, placeName: NAME },
        window: { date: "2099-07-01", slot: "midday" },
        cardMessage: "",
      },
    },
    ...over,
  };
}

async function pay(b: unknown, cookieHeader?: string) {
  const res = await POST(new Request("http://t", {
    method: "POST",
    headers: { "content-type": "application/json", ...(cookieHeader ? { cookie: cookieHeader } : {}) },
    body: JSON.stringify(b),
  }));
  return { status: res.status, data: await res.json() };
}

const referrals = () => getDb().prepare("SELECT order_id, home_id, via, actor FROM order_referrals").all();

describe("web checkout attribution", () => {
  it("un pedido web con la cookie queda atribuido, también si se recalcula", async () => {
    const home = partner();
    const first = await pay(body(), cookie(home.slug!, "qr"));
    expect(first.status).toBe(200);
    const row = { order_id: first.data.orderId, home_id: home.id, via: "qr", actor: "system" };
    expect(referrals()).toEqual([row]);

    const again = await pay(body({ orderId: first.data.orderId, tipCents: 500 }), cookie(home.slug!, "web"));
    expect(again.data.orderId).toBe(first.data.orderId);
    expect(referrals()).toEqual([row]);
    // A recalculation without the cookie keeps what the order already had.
    await pay(body({ orderId: first.data.orderId, tipCents: 1000 }));
    expect(referrals()).toEqual([row]);
    // An automatic claim writes nothing to the order's history.
    expect((await listOrderHistory(first.data.orderId)).filter((h) => h.kind === "referral")).toEqual([]);
  });

  it("sin cookie, la respuesta es la de hoy y no hay fila en order_referrals", async () => {
    partner();
    const res = await pay(body());
    expect(res).toEqual({ status: 200, data: { clientSecret: "cs_1", orderId: expect.stringMatching(/^do_/) } });
    expect(referrals()).toEqual([]);
  });

  it.each([
    ["la escritura", "DROP TABLE order_referrals"],
    ["la búsqueda", "UPDATE funeral_homes SET address_json = '{'"],
  ])("si falla %s de la atribución, el pago se crea igual", async (_, sabotage) => {
    const home = partner();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    getDb().exec(sabotage);
    const res = await pay(body(), cookie(home.slug!));
    expect(res).toEqual({ status: 200, data: { clientSecret: "cs_1", orderId: expect.stringMatching(/^do_/) } });
    expect(await getOrder(res.data.orderId)).toBeTruthy();
    expect(log.mock.calls.some(([m]) => String(m).includes("referral_claim_failed"))).toBe(true);

    const card = issueGiftCard({ initialCents: 100000, recipientEmail: "a@b.com" });
    const paid = await pay(body({ giftCardCode: card.code }), cookie(home.slug!));
    expect(paid).toEqual({ status: 200, data: { paid: true, orderId: expect.stringMatching(/^do_/) } });
  });

  it("cubierto entero con tarjeta de regalo: atribuye y, entregado, es una línea de comisión", async () => {
    const home = partner();
    const card = issueGiftCard({ initialCents: 100000, recipientEmail: "a@b.com" });
    const { data } = await pay(body({ giftCardCode: card.code, tipCents: 700 }), cookie(home.slug!));
    expect(data.paid).toBe(true);
    await changeFulfillmentStatus(data.orderId, "delivered");

    const order = (await getOrder(data.orderId))!;
    const lines = openMonths(home.id, today()).flatMap((m) => m.lines);
    expect(lines.map((l) => [l.orderId, l.baseCents])).toEqual([[data.orderId, order.totals.subtotalCents]]);
    expect(order.totals.subtotalCents).toBeGreaterThan(0);
  });
});

describe("el último link cuenta", () => {
  function two() {
    const a = partner();
    const other = addFuneralHome({ name: "Mineola Funeral Home", address: { ...ROSLYN, street1: "200 Willis Ave" } });
    return { a, b: setPartnerStatus(other.id, "active", today()) };
  }

  it("un pedido sin pagar abierto por A y retomado por B queda para B, en una sola fila", async () => {
    const { a, b } = two();
    const first = await pay(body(), cookie(a.slug!));
    await pay(body({ orderId: first.data.orderId, tipCents: 500 }), cookie(b.slug!, "qr"));
    expect(referrals()).toEqual([{ order_id: first.data.orderId, home_id: b.id, via: "qr", actor: "system" }]);
  });

  it.each([["una funeraria", true], ["un «No»", false]])("lo que marcó la tienda (%s) no cambia con un link", async (_, marked) => {
    const { a, b } = two();
    const first = await pay(body(), cookie(a.slug!));
    const orderId = first.data.orderId;
    await setReferral({ orderId, homeId: marked ? a.id : null, via: "confirmed", actor: "maky" });
    if (marked) getDb().exec("UPDATE order_referrals SET actor = 'maky'");
    const before = referrals();
    await pay(body({ orderId, tipCents: 500 }), cookie(b.slug!));
    expect(referrals()).toEqual(before);
    expect(before).toEqual([expect.objectContaining({ home_id: marked ? a.id : null, actor: "maky" })]);
  });

  it("con tarjeta de regalo que cubre todo, retomado por B queda para B", async () => {
    const { a, b } = two();
    const first = await pay(body(), cookie(a.slug!));
    const card = issueGiftCard({ initialCents: 100000, recipientEmail: "a@b.com" });
    const done = await pay(body({ orderId: first.data.orderId, giftCardCode: card.code }), cookie(b.slug!));
    expect(done.data).toEqual({ paid: true, orderId: first.data.orderId });
    expect(referrals()).toEqual([{ order_id: first.data.orderId, home_id: b.id, via: "web", actor: "system" }]);
  });

  it("un pedido ya pagado no se retoma: su atribución no cambia", async () => {
    const { a, b } = two();
    const first = await pay(body(), cookie(a.slug!));
    await updateOrder({ ...(await getOrder(first.data.orderId))!, paymentStatus: "paid" });
    const next = await pay(body({ orderId: first.data.orderId }), cookie(b.slug!));
    expect(next.data.orderId).not.toBe(first.data.orderId);
    expect(referrals()).toContainEqual({ order_id: first.data.orderId, home_id: a.id, via: "web", actor: "system" });
    expect(referrals()).toContainEqual({ order_id: next.data.orderId, home_id: b.id, via: "web", actor: "system" });
  });
});

describe("GET /api/referral", () => {
  async function ask(cookieHeader?: string) {
    const res = await GET(new Request("http://t/api/referral", { headers: cookieHeader ? { cookie: cookieHeader } : {} }));
    return { status: res.status, cache: res.headers.get("cache-control"), data: await res.json() };
  }

  it("da nombre, teléfono y dirección de una activa, y nada más", async () => {
    const home = partner();
    expect(await ask(cookie(home.slug!))).toEqual({
      status: 200,
      cache: "private, no-store",
      data: { home: { name: NAME, phone: "5165550300", address: ROSLYN } },
    });
  });

  it("sin cookie, mal escrita, pausada o con la base rota responde home null", async () => {
    const home = partner();
    const nothing = { status: 200, cache: "private, no-store", data: { home: null } };
    expect(await ask()).toEqual(nothing);
    expect(await ask("diva_ref=%E0%A4%A")).toEqual(nothing);
    getDb().exec("UPDATE funeral_homes SET status = 'paused'");
    expect(await ask(cookie(home.slug!))).toEqual(nothing);
    vi.spyOn(console, "error").mockImplementation(() => {});
    getDb().exec("UPDATE funeral_homes SET status = 'active', address_json = '{'");
    expect(await ask(cookie(home.slug!))).toEqual(nothing);
  });
});
