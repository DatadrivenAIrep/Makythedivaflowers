// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";

vi.mock("@/lib/order-dispatch", () => ({
  dispatchPaymentConfirmed: vi.fn(async () => {}),
  dispatchOutForDelivery: vi.fn(async () => {}),
  dispatchDelivered: vi.fn(async () => {}),
}));
vi.mock("@/lib/order-notifications", () => ({ notifyOrderPaid: vi.fn(async () => {}) }));

import { closeMonth } from "@/lib/commission-statements";
import { BUYER, buyerNamed, selfOrder, selfSales } from "../helpers/funeral-sales";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { withTransaction } from "@/lib/db-tx";
import { firstOpenMonth, openMonths, pendingEstimate, referredOrders } from "@/lib/commission-ledger";
import { addFuneralHome } from "@/lib/funeral-homes";
import { DEFAULT_TERMS, PartnerError, setPartnerStatus, setTerms } from "@/lib/funeral-partners";
import { editOrder } from "@/lib/order-edit";
import { cancelOrder, changeFulfillmentStatus, markPaidManual, settleBalance } from "@/lib/order-mutations";
import { saveOrder, updateOrderPaidByCheckoutSession, updateOrderStatusByPaymentIntent } from "@/lib/order-storage";
import { createPromo } from "@/lib/promo";
import { setReferral } from "@/lib/referral-storage";
import type { Address } from "@/types/address";
import type { Order } from "@/types/order";

const ORDER_FILE = "/tmp/diva-test-commission-ledger-" + process.pid + ".json";
const ROSLYN: Address = { street1: "75 Mineola Ave", city: "Roslyn Heights", state: "NY", zip: "11577", country: "US" };
const MINEOLA: Address = { street1: "200 Willis Ave", city: "Mineola", state: "NY", zip: "11501", country: "US" };

let home: string;
let other: string;

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("ORDER_STORAGE_FILE", ORDER_FILE);
  vi.useFakeTimers({ toFake: ["Date"] });
  at("2027-01-01T15:00:00.000Z");
  runMigrations();
  home = partner("Roslyn Heights Funeral Home", ROSLYN);
  other = partner("Otra Funeraria", MINEOLA);
});
afterEach(() => {
  closeDb();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  fs.rmSync(ORDER_FILE, { force: true });
});

function at(iso: string) {
  vi.setSystemTime(new Date(iso));
}

function partner(name: string, address: Address): string {
  return setPartnerStatus(addFuneralHome({ name, address }).id, "active", "2027-01-01").id;
}

const totals = (totalCents: number): Order["totals"] => ({
  subtotalCents: totalCents, deliveryCents: 0, discountCents: 0, tipCents: 0, taxCents: 0, totalCents,
});

/** A phone order of $100, unpaid, to deliver on January 16. */
function draft(id: string, over: Partial<Order> = {}): Order {
  return {
    id, source: "phone", locale: "es",
    lines: [{ kind: "custom", title: "Corona", priceCents: 10_000, qty: 1 }],
    fulfillment: { method: "delivery", recipient: { name: "Familia Pérez", phone: "" }, address: ROSLYN, window: { date: "2027-01-16", slot: "morning" } },
    contact: { name: "Ana", phone: "5165550100" },
    totals: totals(10_000),
    status: "pending", paymentStatus: "pending",
    createdAt: "2027-01-05T15:00:00.000Z", updatedAt: "2027-01-05T15:00:00.000Z",
    ...over,
  };
}

async function referred(id: string, over: Partial<Order> = {}, homeId = home): Promise<void> {
  await saveOrder(draft(id, over));
  await setReferral({ orderId: id, homeId, via: "phone", actor: "maky" });
}

async function deliver(id: string, iso: string) {
  at(iso);
  await changeFulfillmentStatus(id, "delivered");
}

/** A referred order for `cents`, paid by hand and delivered at `iso`. */
async function confirmed(id: string, cents: number, iso: string, homeId = home) {
  await referred(id, { totals: totals(cents) }, homeId);
  at(iso);
  await markPaidManual(id, { method: "cash" });
  await changeFulfillmentStatus(id, "delivered");
}

function statement(homeId: string, month: string, orderIds: string[], status = "open") {
  getDb().prepare(
    `INSERT INTO commission_statements (id, number, home_id, month, terms_json, lines_json, adjustments_json,
       sales_cents, commission_cents, adjustments_cents, total_cents, due_date, status, created_at)
     VALUES (?, ?, ?, ?, '{}', ?, '[]', 0, 0, 0, 0, '2027-02-15', ?, '2027-02-01T15:00:00.000Z')`,
  ).run(`st_${homeId}_${month}_${status}`, `FC-${homeId}-${month}-${status}`, homeId, month,
    JSON.stringify(orderIds.map((orderId) => ({ orderId }))), status);
}

function adjustment(id: string, amountCents: number, createdAt: string, over: { dismissed?: number; statementId?: string; homeId?: string } = {}) {
  getDb().prepare(
    `INSERT INTO commission_adjustments (id, home_id, amount_cents, reason, kind, dismissed, statement_id, actor, created_at)
     VALUES (?, ?, ?, 'Motivo', 'manual', ?, ?, 'maky', ?)`,
  ).run(id, over.homeId ?? home, amountCents, over.dismissed ?? 0, over.statementId ?? null, createdAt);
}

const one = (id: string, today = "2027-01-20", homeId = home) =>
  referredOrders(homeId, today).find((o) => o.orderId === id);
/** { month: [order ids] } of every open month. */
const lineIds = (homeId = home, today = "2027-03-20") =>
  Object.fromEntries(openMonths(homeId, today).map((m) => [m.month, m.lines.map((l) => l.orderId)]));
const adjustmentIds = (today = "2027-03-20") =>
  Object.fromEntries(openMonths(home, today).map((m) => [m.month, m.adjustments.map((a) => a.id)]));

describe("estado de cada pedido", () => {
  it("pendiente → confirmada → anulada según pago, entrega y cancelación", async () => {
    await referred("o1");
    expect(one("o1")).toEqual({
      orderId: "o1", orderNumber: expect.any(Number), createdAt: "2027-01-05T15:00:00.000Z", via: "phone",
      title: { en: "Corona", es: "Corona" }, recipientName: "Familia Pérez", dueDate: "2027-01-16",
      state: "pending", baseCents: 10_000, delivered: false, confirmedAt: null, method: "delivery", hasBalance: true, paidNotDelivered: false,
    });
    at("2027-01-10T15:00:00.000Z");
    await markPaidManual("o1", { method: "cash" });
    expect(one("o1")).toMatchObject({ state: "pending", confirmedAt: null, hasBalance: false });
    await deliver("o1", "2027-01-16T15:00:00.000Z");
    expect(one("o1")).toMatchObject({ state: "confirmed", confirmedAt: "2027-01-16T15:00:00.000Z", hasBalance: false });

    await referred("refunded", { paymentStatus: "paid", amountPaidCents: 10_000 });
    await cancelOrder("refunded", { refund: true });
    await referred("canceled");
    await cancelOrder("canceled", { refund: false });
    for (const id of ["refunded", "canceled"]) {
      expect(one(id)).toMatchObject({ state: "void", confirmedAt: null, hasBalance: false, paidNotDelivered: false });
    }
    expect(lineIds(home, "2027-01-20")).toEqual({ "2027-01": ["o1"] });
    expect(pendingEstimate(home, "2027-01-20").count).toBe(0);
  });

  it("si se paga después de entregar, cuenta la fecha del pago", async () => {
    await referred("o1");
    await deliver("o1", "2027-01-16T15:00:00.000Z");
    expect(one("o1")).toMatchObject({ state: "pending", hasBalance: true });
    at("2027-02-03T15:00:00.000Z");
    await markPaidManual("o1", { method: "zelle" });
    expect(one("o1")).toMatchObject({ state: "confirmed", confirmedAt: "2027-02-03T15:00:00.000Z" });
    expect(lineIds(home, "2027-02-10")).toEqual({ "2027-02": ["o1"] });
  });

  it("entregado sin fecha de entrega guardada usa la última actualización", async () => {
    await referred("o1", {
      status: "delivered", paymentStatus: "paid", amountPaidCents: 10_000,
      paidAt: "2027-01-06T15:00:00.000Z", updatedAt: "2027-01-08T15:00:00.000Z",
    });
    expect(one("o1")).toMatchObject({ state: "confirmed", confirmedAt: "2027-01-08T15:00:00.000Z" });
  });

  it("pagado completo con tarjeta de regalo en la web cuenta como pagado", async () => {
    await referred("o1", { source: "web", paymentStatus: "paid", paymentMethod: "gift-card", paidAt: "2027-01-05T15:00:00.000Z", giftCardId: "gc_1", giftCardCents: 10_000 });
    expect(getDb().prepare("SELECT amount_paid_cents AS n FROM orders WHERE id = 'o1'").get()).toEqual({ n: 0 });
    await deliver("o1", "2027-01-16T15:00:00.000Z");
    expect(one("o1")).toMatchObject({ state: "confirmed", hasBalance: false, baseCents: 10_000 });
  });

  it("pagado con tarjeta de regalo en el panel y luego editado a más queda con saldo", async () => {
    await referred("o1", { paymentStatus: "paid", paymentMethod: "gift-card", paidAt: "2027-01-05T15:00:00.000Z", giftCardId: "gc_1", giftCardCents: 10_000, amountPaidCents: 10_000 });
    await deliver("o1", "2027-01-16T15:00:00.000Z");
    expect(one("o1")).toMatchObject({ state: "confirmed" });
    await editOrder("o1", { totalsOverride: { subtotalCents: 12_000, deliveryCents: 0, taxCents: 0, totalCents: 12_000 } }, "maky");
    expect(one("o1")).toMatchObject({ state: "pending", hasBalance: true, baseCents: 12_000, confirmedAt: null });
  });

  it("subir el precio lo devuelve a pendiente; al saldar recupera su fecha original", async () => {
    await confirmed("o1", 10_000, "2027-01-16T15:00:00.000Z");
    at("2027-02-05T15:00:00.000Z");
    await editOrder("o1", { totalsOverride: { subtotalCents: 15_000, deliveryCents: 0, taxCents: 0, totalCents: 15_000 } }, "maky");
    expect(one("o1")).toMatchObject({ state: "pending", hasBalance: true, confirmedAt: null });
    expect(lineIds(home, "2027-02-10")).toEqual({ "2027-02": [] });
    at("2027-02-08T15:00:00.000Z");
    await settleBalance("o1", "maky", "cash");
    at("2027-02-09T15:00:00.000Z");
    await settleBalance("o1", "maky", "cash");
    expect(one("o1")).toMatchObject({ state: "confirmed", confirmedAt: "2027-01-16T15:00:00.000Z", baseCents: 15_000 });
    expect(lineIds(home, "2027-02-10")).toEqual({ "2027-01": ["o1"], "2027-02": [] });
  });

  it("un pedido a cuenta no aparece", async () => {
    // Marked before it went on an account: setReferral refuses it afterwards.
    await referred("o1", { status: "delivered", paymentStatus: "paid", amountPaidCents: 10_000 });
    await referred("o2");
    getDb().prepare("UPDATE orders SET house_account_id = 'ha_1' WHERE id = 'o1'").run();
    getDb().prepare("UPDATE orders SET payment_method = 'house-account' WHERE id = 'o2'").run();
    expect(referredOrders(home, "2027-01-20").map((o) => o.state)).toEqual(["void", "void"]);
    expect(lineIds(home, "2027-01-20")).toEqual({ "2027-01": [] });
    expect(pendingEstimate(home, "2027-01-20")).toEqual({ count: 0, baseCents: 0, commissionCents: 0 });
  });

  it("un web sin pagar no aparece", async () => {
    await referred("abandoned", { source: "web" });
    await referred("declined", { source: "web", status: "canceled" });
    expect(referredOrders(home, "2027-01-20")).toEqual([]);
    expect(pendingEstimate(home, "2027-01-20").count).toBe(0);
  });

  it("los pedidos de otra funeraria no se mezclan", async () => {
    await confirmed("mine", 10_000, "2027-01-16T15:00:00.000Z");
    await confirmed("theirs", 20_000, "2027-01-17T15:00:00.000Z", other);
    await referred("nobody");
    await setReferral({ orderId: "nobody", homeId: null, via: "phone", actor: "maky" });
    adjustment("a_theirs", 500, "2027-01-17T15:00:00.000Z", { homeId: other });
    expect(referredOrders(home, "2027-01-20").map((o) => o.orderId)).toEqual(["mine"]);
    expect(referredOrders(other, "2027-01-20").map((o) => o.orderId)).toEqual(["theirs"]);
    expect(openMonths(home, "2027-01-20")).toMatchObject([{ salesCents: 10_000, totalCents: 2_000 }]);
    expect(openMonths(other, "2027-01-20")).toMatchObject([{ salesCents: 20_000, totalCents: 4_500 }]);
  });

  it("pagado hace 2 días sin marcar entregado se señala; hace 1 día no", async () => {
    await referred("paid", { paymentStatus: "paid", amountPaidCents: 10_000 });
    await referred("unpaid");
    expect(one("paid", "2027-01-17")).toMatchObject({ paidNotDelivered: false });
    expect(one("paid", "2027-01-18")).toMatchObject({ paidNotDelivered: true });
    expect(one("unpaid", "2027-01-18")).toMatchObject({ paidNotDelivered: false });
    await deliver("paid", "2027-01-18T15:00:00.000Z");
    expect(one("paid", "2027-01-18")).toMatchObject({ paidNotDelivered: false });
  });

  it("la venta en tienda vence el día en que se hizo, en Nueva York", async () => {
    await referred("o1", {
      createdAt: "2027-01-06T04:30:00.000Z", paymentStatus: "paid", amountPaidCents: 10_000,
      fulfillment: { method: "in-store", recipient: { name: "Ana", phone: "" } },
    });
    expect(one("o1", "2027-01-06")).toMatchObject({ dueDate: "2027-01-05", paidNotDelivered: false });
    expect(one("o1", "2027-01-07")).toMatchObject({ paidNotDelivered: true });
  });

  it("el título es el primer arreglo en los dos idiomas, con +N si hay más", async () => {
    const heartbeats = { kind: "catalog" as const, productId: "p-arr-m01", variantId: "standard", addOnIds: [], qty: 1 };
    const custom = { kind: "custom" as const, title: "Corona", priceCents: 10_000, qty: 3 };
    await referred("three", { lines: [heartbeats, custom, custom] });
    await referred("custom", { lines: [custom] });
    await referred("retired", { lines: [{ ...heartbeats, productId: "p-retirado" }, custom] });
    expect(one("three")?.title).toEqual({ en: "A Thousand Heartbeats +2", es: "Mil Latidos +2" });
    expect(one("custom")?.title).toEqual({ en: "Corona", es: "Corona" });
    expect(one("retired")?.title).toEqual({ en: "Arrangement +1", es: "Arreglo +1" });
  });

  it("la base quita impuesto, propina y entrega; la entrega gratis no la reduce", async () => {
    const promo = createPromo({ code: "ENVIO", kind: "free_delivery", value: 0 });
    const percent = createPromo({ code: "DIEZ", kind: "percent", value: 10 });
    const t = { subtotalCents: 20_000, deliveryCents: 1_500, tipCents: 1_000, taxCents: 1_700 };
    await referred("full", { totals: { ...t, discountCents: 0, totalCents: 24_200 } });
    await referred("free", { promoId: promo.id, totals: { ...t, discountCents: 1_500, totalCents: 22_700 } });
    await referred("percent", { promoId: percent.id, totals: { ...t, discountCents: 2_000, totalCents: 22_200 } });
    // The fee was lowered to $10 after the $15 discount was granted: no more than $10 was free.
    await referred("edited", { promoId: promo.id, totals: { ...t, deliveryCents: 1_000, discountCents: 1_500, totalCents: 22_200 } });
    expect(one("full")?.baseCents).toBe(20_000);
    expect(one("free")?.baseCents).toBe(20_000);
    expect(one("percent")?.baseCents).toBe(18_000);
    expect(one("edited")?.baseCents).toBe(19_500);
  });
});

describe("cada forma de pago", () => {
  const paidAt = "2027-01-06T15:00:00.000Z";
  const pay: Record<string, () => Promise<unknown>> = {
    stripe_intent: () => updateOrderStatusByPaymentIntent("pi_1", "paid"),
    stripe_checkout: () => updateOrderPaidByCheckoutSession("cs_1"),
    gift_card: () => saveOrder(draft("o1", { source: "web", paymentStatus: "paid", paymentMethod: "gift-card", paidAt, giftCardId: "gc_1", giftCardCents: 10_000 })),
    mark_paid: () => markPaidManual("o1", { method: "zelle" }),
    intake: () => saveOrder(draft("o1", { paymentStatus: "paid", paymentMethod: "cash", paidAt, amountPaidCents: 10_000 })),
  };
  const before: Record<string, Partial<Order>> = {
    stripe_intent: { source: "web", stripePaymentIntentId: "pi_1" },
    stripe_checkout: { stripeCheckoutSessionId: "cs_1" },
    gift_card: { source: "web" },
  };

  it.each(["stripe_intent", "stripe_checkout", "gift_card", "mark_paid", "intake"])(
    "el pago por %s da una sola línea, también repetido",
    async (path) => {
      await referred("o1", before[path]);
      expect(lineIds(home, "2027-01-20")).toEqual({ "2027-01": [] });
      at(paidAt);
      await pay[path]();
      at("2027-01-07T15:00:00.000Z");
      await pay[path]();
      await deliver("o1", "2027-01-16T15:00:00.000Z");
      await deliver("o1", "2027-01-17T15:00:00.000Z");
      const [month, ...rest] = openMonths(home, "2027-01-20");
      expect(rest).toEqual([]);
      expect(month).toMatchObject({ salesCents: 10_000, commissionCents: 2_000, totalCents: 2_000 });
      expect(month.lines).toHaveLength(1);
      expect(month.lines[0]).toMatchObject({ orderId: "o1", confirmedAt: "2027-01-16T15:00:00.000Z", commissionCents: 2_000, late: false });
    },
  );
});

describe("vista del mes", () => {
  it("sin pedidos muestra solo el mes en curso, vacío", () => {
    expect(openMonths(home, "2027-03-20")).toEqual([{
      month: "2027-03", terms: DEFAULT_TERMS, lines: [], adjustments: [],
      salesCents: 0, commissionCents: 0, adjustmentsCents: 0, totalCents: 0,
    }]);
  });

  it("entregado el 31 de enero 11:30 p. m. en Nueva York cuenta en enero", async () => {
    await confirmed("jan", 10_000, "2027-02-01T04:30:00.000Z");
    await confirmed("feb", 10_000, "2027-02-01T05:30:00.000Z");
    expect(lineIds(home, "2027-02-01")).toEqual({ "2027-01": ["jan"], "2027-02": ["feb"] });
  });

  it("suma en orden de confirmación, y en empate por id: la tasa alta cae en los últimos", async () => {
    setTerms(home, { ...DEFAULT_TERMS, thresholdCents: 15_000 }, "2027-01-01");
    await confirmed("a_last", 10_000, "2027-01-18T15:00:00.000Z");
    await confirmed("c_tie", 10_000, "2027-01-16T15:00:00.000Z");
    await confirmed("b_tie", 10_000, "2027-01-16T15:00:00.000Z");
    const [month] = openMonths(home, "2027-01-20");
    expect(month.lines.map((l) => [l.orderId, l.commissionCents])).toEqual([["b_tie", 2_000], ["c_tie", 2_500], ["a_last", 3_000]]);
    expect(month).toMatchObject({ salesCents: 30_000, commissionCents: 7_500, adjustmentsCents: 0, totalCents: 7_500 });
  });

  it("cada mes usa sus propias condiciones", async () => {
    await confirmed("jan", 10_000, "2027-01-16T15:00:00.000Z");
    expect(setTerms(home, { ...DEFAULT_TERMS, basePct: 25 }, "2027-01-20")).toEqual({ month: "2027-02" });
    await confirmed("feb", 10_000, "2027-02-16T15:00:00.000Z");
    expect(openMonths(home, "2027-02-20")).toMatchObject([
      { month: "2027-01", terms: { basePct: 20 }, commissionCents: 2_000 },
      { month: "2027-02", terms: { basePct: 25 }, commissionCents: 2_500 },
    ]);
  });

  it("el primer mes abierto sigue al último reporte vivo; sin reportes, es el del convenio", () => {
    expect(firstOpenMonth(home)).toBe("2027-01");
    statement(home, "2027-01", [], "paid");
    statement(home, "2027-02", [], "settled");
    statement(home, "2027-03", [], "void");
    statement(other, "2027-12", []);
    expect(firstOpenMonth(home)).toBe("2027-03");
    expect(firstOpenMonth(other)).toBe("2028-01");
  });

  it("una funeraria sin convenio no tiene meses", () => {
    const never = addFuneralHome({ name: "Sin convenio", address: MINEOLA }).id;
    for (const id of [never, "fh_nada"]) expect(() => firstOpenMonth(id)).toThrow(PartnerError);
  });

  it("un referido tardío entra en el primer mes abierto con late", async () => {
    await confirmed("closed", 10_000, "2027-01-15T15:00:00.000Z");
    await confirmed("late", 10_000, "2027-01-16T15:00:00.000Z");
    await confirmed("feb", 10_000, "2027-02-10T15:00:00.000Z");
    statement(home, "2027-01", ["closed"]);
    expect(lineIds()).toEqual({ "2027-02": ["late", "feb"], "2027-03": [] });
    const [feb] = openMonths(home, "2027-03-20");
    expect(feb.lines.map((l) => l.late)).toEqual([true, false]);
    expect(feb.lines[0].confirmedAt).toBe("2027-01-16T15:00:00.000Z");
    expect(feb.salesCents).toBe(20_000);
  });

  it("un reporte anulado devuelve sus pedidos al mes", async () => {
    await confirmed("o1", 10_000, "2027-01-15T15:00:00.000Z");
    statement(home, "2027-01", ["o1"], "void");
    expect(lineIds(home, "2027-02-10")).toEqual({ "2027-01": ["o1"], "2027-02": [] });
    expect(openMonths(home, "2027-02-10")[0].lines[0].late).toBe(false);
  });

  it("un pedido ya cerrado cuenta para otra funeraria si se reasigna, y no vuelve a la primera", async () => {
    await confirmed("o1", 10_000, "2027-01-15T15:00:00.000Z");
    statement(home, "2027-01", ["o1"]);
    await setReferral({ orderId: "o1", homeId: other, via: "phone", actor: "maky" });
    expect(lineIds(other, "2027-02-10")).toEqual({ "2027-01": ["o1"], "2027-02": [] });
    await setReferral({ orderId: "o1", homeId: home, via: "phone", actor: "maky" });
    expect(lineIds(home, "2027-02-10")).toEqual({ "2027-02": [] });
  });

  it("se puede leer dentro de una transacción", async () => {
    await confirmed("o1", 10_000, "2027-01-15T15:00:00.000Z");
    expect(withTransaction(() => lineIds(home, "2027-01-20"))).toEqual({ "2027-01": ["o1"] });
  });
});

describe("ajustes", () => {
  it("un ajuste hecho en marzo entra en febrero si febrero sigue abierto con pedidos, y en marzo si no", async () => {
    statement(home, "2027-01", []);
    adjustment("adj", -1_500, "2027-03-05T15:00:00.000Z");
    expect(adjustmentIds()).toEqual({ "2027-03": ["adj"] });
    await confirmed("feb", 10_000, "2027-02-16T15:00:00.000Z");
    expect(adjustmentIds()).toEqual({ "2027-02": ["adj"], "2027-03": [] });
    expect(openMonths(home, "2027-03-20")[0]).toMatchObject({
      adjustments: [{ id: "adj", amountCents: -1_500, reason: "Motivo", kind: "manual", createdAt: "2027-03-05T15:00:00.000Z" }],
      commissionCents: 2_000, adjustmentsCents: -1_500, totalCents: 500,
    });
  });

  it("no se adelanta a un mes con pedidos posterior, ni cae en un mes cerrado", async () => {
    statement(home, "2027-01", []);
    await confirmed("mar", 10_000, "2027-03-10T15:00:00.000Z");
    adjustment("jan", 100, "2027-01-20T15:00:00.000Z");
    adjustment("feb", 200, "2027-02-20T15:00:00.000Z");
    // 1 de marzo 04:30 UTC todavía es 28 de febrero en Nueva York.
    adjustment("feb_night", 300, "2027-03-01T04:30:00.000Z");
    expect(adjustmentIds()).toEqual({ "2027-02": ["jan", "feb", "feb_night"], "2027-03": [] });
    expect(openMonths(home, "2027-03-20")[0]).toMatchObject({ commissionCents: 0, adjustmentsCents: 600, totalCents: 600 });
  });

  it("no cuenta los descartados ni los que ya están en un reporte", () => {
    adjustment("dismissed", 100, "2027-01-20T15:00:00.000Z", { dismissed: 1 });
    adjustment("used", 100, "2027-01-20T15:00:00.000Z", { statementId: "st_1" });
    expect(adjustmentIds("2027-01-20")).toEqual({ "2027-01": [] });
  });
});

describe("lo pendiente", () => {
  it("la estimación pendiente usa la tasa base", async () => {
    setTerms(home, { ...DEFAULT_TERMS, thresholdCents: 5_000 }, "2027-01-01");
    await referred("a", { totals: totals(3_333) });
    await referred("b", { totals: totals(3_333) });
    await confirmed("done", 10_000, "2027-01-16T15:00:00.000Z");
    // 6,666 × 20% = 1,333.2: una sola cuenta. Por separado serían 667 + 667.
    expect(pendingEstimate(home, "2027-01-20")).toEqual({ count: 2, baseCents: 6_666, commissionCents: 1_333 });
  });

  it("un pedido de un mes cerrado que volvió a deber no se estima otra vez", async () => {
    await confirmed("o1", 10_000, "2027-01-15T15:00:00.000Z");
    statement(home, "2027-01", ["o1"]);
    await editOrder("o1", { totalsOverride: { subtotalCents: 15_000, deliveryCents: 0, taxCents: 0, totalCents: 15_000 } }, "maky");
    expect(one("o1")).toMatchObject({ state: "pending", hasBalance: true });
    expect(pendingEstimate(home, "2027-02-10").count).toBe(0);
  });
});

describe("nombre de la entrega", () => {
  beforeEach(() => vi.stubEnv("SQLITE_FILE", ":memory:"));

  it("es null cuando quien recibe es el comprador, también en lo que se congela", async () => {
    const { id } = setPartnerStatus(addFuneralHome({ name: "Propia", address: ROSLYN }).id, "active", "2027-01-01");
    await selfSales(id);
    await selfOrder("pickupByName", { contact: { name: "Otra Persona", phone: "5165550000" } }, "gift");
    await selfOrder("deliveredToBuyer", { contact: { name: "Otra Persona", phone: BUYER.phone } }, "samePhone");
    for (const orderId of ["gift", "samePhone"]) {
      await setReferral({ orderId, homeId: id, via: "phone", actor: "maky" });
    }
    const orders = referredOrders(id, "2027-02-01");
    expect(Object.fromEntries(orders.map((o) => [o.orderId, [o.method, o.recipientName]]))).toEqual({
      counter: ["in-store", null],
      pickupByName: ["pickup", null],
      pickupByPhone: ["pickup", null],
      deliveredToBuyer: ["delivery", null],
      // Whoever collects is a customer, even when someone else paid.
      gift: ["pickup", null],
      // A delivery goes to someone at an address: only an equal name hides it.
      samePhone: ["delivery", BUYER.name],
    });
    closeMonth(id, "2027-01", "2027-02-01", "maky", openMonths(id, "2027-02-01")[0].totalCents);
    const { lines_json } = getDb().prepare("SELECT lines_json FROM commission_statements").get() as { lines_json: string };
    expect(JSON.parse(lines_json)).toHaveLength(4);
    expect(buyerNamed(lines_json)).toBe(false);
  });
});
