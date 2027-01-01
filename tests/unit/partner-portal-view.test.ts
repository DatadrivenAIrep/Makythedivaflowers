// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

vi.mock("@/lib/order-dispatch", () => ({
  dispatchPaymentConfirmed: vi.fn(async () => {}),
  dispatchOutForDelivery: vi.fn(async () => {}),
  dispatchDelivered: vi.fn(async () => {}),
}));
vi.mock("@/lib/order-notifications", () => ({ notifyOrderPaid: vi.fn(async () => {}) }));

import {
  BUYER, MINEOLA, ROSLYN, TERMS, at, buyerNamed, january, order, partner, refer, sale, selfSales, totals,
} from "../helpers/funeral-sales";
import { pendingEstimate, openMonths } from "@/lib/commission-ledger";
import {
  addAdjustment, closeMonth, markStatementPaid, voidStatement,
} from "@/lib/commission-statements";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { deliveryPhotoPath, saveDeliveryPhoto } from "@/lib/delivery-photos";
import { getPartner, setPartnerStatus, setTerms } from "@/lib/funeral-partners";
import { editOrder } from "@/lib/order-edit";
import { cancelOrder, changeFulfillmentStatus, markPaidManual } from "@/lib/order-mutations";
import { portalLinks, portalOrders, portalStatements, portalSummary, type PortalOrder } from "@/lib/partner-portal-view";
import { buttonSnippet, referralUrl } from "@/lib/referral-link";
import type { Partner } from "@/types/funeral-partner";

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(50, 1)]);

const PHONE = "5165550101";
let dir: string;
let h: string;
let other: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "diva-portal-view-"));
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("ORDER_STORAGE_FILE", path.join(dir, "orders.json"));
  vi.stubEnv("DELIVERY_PHOTOS_DIR", path.join(dir, "photos"));
  vi.useFakeTimers({ toFake: ["Date"] });
  at("2027-01-01T15:00:00.000Z");
  runMigrations();
  h = partner("Roslyn Heights Funeral Home");
  other = partner("Otra Funeraria", MINEOLA);
});
afterEach(() => {
  closeDb();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  fs.rmSync(dir, { recursive: true, force: true });
});

const home = (id = h) => getPartner(id) as Partner;
const list = (today: string, f = {}, id = h) => portalOrders(home(id), today, f).orders;
const sum = (orders: PortalOrder[]) => orders.reduce((s, o) => s + o.commissionCents, 0);
const everything = (id: string, today: string) =>
  JSON.stringify([portalSummary(home(id), today, PHONE), portalOrders(home(id), today, {}), portalStatements(home(id)), portalLinks(home(id))]);
function closeJanuary(id = h) {
  const shown = openMonths(id, "2027-02-01").find((m) => m.month === "2027-01")!.totalCents;
  return closeMonth(id, "2027-01", "2027-02-01", "maky", shown);
}
function photo(orderId: string): string {
  const saved = saveDeliveryPhoto(orderId, JPEG, { width: 10, height: 10 });
  if (!saved.ok) throw new Error(saved.error);
  return deliveryPhotoPath(saved.token);
}
/** By recipient, the only name the portal shows. */
const named = (name: string, orders: PortalOrder[]) => orders.filter((o) => o.recipientName === name);

describe("privacidad", () => {
  const MARKS = {
    id: "ord_9f8e7d-QZXWVK", customer: "cus_MARCA", recipientPhone: "5165550177", street: "99 Calle Marcada",
    apt: "Apto Marcado", note: "NOTA-INTERNA", designer: "NOTA-TALLER", promo: "PROMOMARCA", reward: "PREMIOMARCA",
    taker: "TOMADO-POR", homeNotes: "NOTAS-DE-LA-CASA", reason: "MOTIVO-DEL-AJUSTE",
  };

  async function marked(id: string, iso: string | null) {
    await order(id, 10_000, {
      lines: [{ kind: "custom", title: "Corona", priceCents: 10_000, qty: 1, designerNotes: MARKS.designer }],
      fulfillment: {
        method: "delivery", recipient: { name: "Familia Pérez", phone: MARKS.recipientPhone },
        address: { street1: MARKS.street, street2: MARKS.apt, city: "Mineola", state: "NY", zip: "11501", country: "US" },
        window: { date: "2027-01-10", slot: "morning" }, cardMessage: BUYER.cardMessage,
      },
      promoCode: MARKS.promo, loyaltyRewardLabel: MARKS.reward, takenBy: MARKS.taker, internalNotes: MARKS.note,
      customerId: MARKS.customer,
    });
    // Without the seed, "it does not come out" proves nothing.
    expect(getDb().prepare("SELECT customer_id FROM orders WHERE id = ?").get(id)).toEqual({ customer_id: MARKS.customer });
    await refer(id, h);
    if (!iso) return;
    at(iso);
    await markPaidManual(id, { method: "zelle" });
    await changeFulfillmentStatus(id, "delivered");
  }

  it("ninguna marca del comprador ni el orderId salen, en ningún estado del pedido", async () => {
    getDb().prepare("UPDATE funeral_homes SET notes = ? WHERE id = ?").run(MARKS.homeNotes, h);
    await marked(MARKS.id, "2027-01-10T15:00:00.000Z");
    addAdjustment(h, { amountCents: 500, reason: MARKS.reason }, "maky");
    at("2027-02-01T15:00:00.000Z");
    closeJanuary();
    await marked("ord_a-ABIERT", "2027-02-05T15:00:00.000Z");
    await marked("ord_b-PENDNT", null);
    await marked("ord_c-ANULAD", null);
    await cancelOrder("ord_c-ANULAD", { refund: false });
    addAdjustment(h, { amountCents: 700, reason: MARKS.reason }, "maky");

    const text = everything(h, "2027-02-10");
    expect(list("2027-02-10").map((o) => o.status).sort()).toEqual(["delivered", "delivered", "scheduled", "void"]);
    const secrets = [
      ...Object.values(BUYER), ...Object.values(MARKS), "zelle", "9998877", "ord_",
      "QZXWVK", "ABIERT", "PENDNT", "ANULAD", h,
    ];
    for (const secret of secrets) expect(text, secret).not.toContain(secret);
    expect(buyerNamed(text)).toBe(false);
  });

  it("las llaves son exactamente las del tipo", async () => {
    await january(h);
    closeJanuary();
    await order("pend", 10_000);
    await refer("pend", h);
    const { recent, ...figures } = portalSummary(home(), "2027-02-10", PHONE);
    expect(Object.keys(figures).sort()).toEqual(["dueCents", "inReview", "month", "monthAdjustmentsCents", "monthCents", "pendingCents", "pendingCount", "unreadMessages"]);
    const orders = [...recent, ...list("2027-02-10")];
    expect(orders).toHaveLength(8);
    for (const o of orders) {
      expect(Object.keys(o).sort()).toEqual([
        "baseCents", "commissionCents", "dueDate", "estimated", "key", "method", "month", "number", "photoUrl",
        "placedOn", "recipientName", "report", "status", "title", "via",
      ]);
      expect(Object.keys(o.title).sort()).toEqual(["en", "es"]);
    }
    const statements = portalStatements(home());
    expect(statements).toHaveLength(1);
    expect(Object.keys(statements[0]).sort()).toEqual([
      "dueDate", "id", "month", "number", "orderCount", "paidMethod", "paidOn", "paidReference", "status", "totalCents",
    ]);
  });

  it("una venta en tienda, una recogida y una entrega al propio comprador salen sin nombre", async () => {
    await selfSales(h);
    photo("pickupByName");
    const check = () => {
      const orders = list("2027-02-01");
      expect(orders.map((o) => [o.method, o.recipientName, o.photoUrl]).sort()).toEqual([
        ["delivery", null, null], ["in-store", null, null], ["pickup", null, null], ["pickup", null, null],
      ]);
      expect(buyerNamed(everything(h, "2027-02-01"))).toBe(false);
    };
    check();
    closeJanuary();
    check();
  });

  it("una funeraria no ve ningún pedido ni reporte de otra", async () => {
    await sale(h, "a1", 10_000, "2027-01-10T15:00:00.000Z", "Familia A");
    await sale(other, "b1", 20_000, "2027-01-11T15:00:00.000Z", "Familia B");
    await order("b2", 30_000, {}, { recipient: "Familia B" });
    await refer("b2", other);
    at("2027-02-01T15:00:00.000Z");
    for (const close of [false, true]) {
      if (close) { closeJanuary(); closeJanuary(other); }
      expect(list("2027-02-01").map((o) => o.recipientName)).toEqual(["Familia A"]);
      expect(list("2027-02-01", {}, other).map((o) => o.recipientName)).toEqual(["Familia B", "Familia B"]);
      expect(everything(h, "2027-02-01")).not.toContain("Familia B");
      expect(everything(other, "2027-02-01")).not.toContain("Familia A");
    }
    expect(portalStatements(home()).map((s) => s.totalCents)).toEqual([2_000]);
  });
});

describe("cifras", () => {
  it("$6,200 con cifra de $5,000 da $1,360 y la lista suma lo mismo", async () => {
    await january(h);
    expect(portalSummary(home(), "2027-01-31", PHONE)).toMatchObject({
      month: "2027-01", monthCents: 136_000, pendingCents: 0, pendingCount: 0, dueCents: 0, inReview: [],
    });
    const orders = list("2027-01-31");
    expect(orders.map((o) => o.commissionCents).sort()).toEqual([30_000, 46_000, 60_000]);
    expect(orders.every((o) => !o.estimated && o.month === "2027-01" && o.report === null)).toBe(true);
  });

  it("cada mes está en una sola cifra: este mes, en revisión, por pagar y nada al pagarlo", async () => {
    await january(h);
    const figures = () => {
      const { month, monthCents, dueCents, inReview } = portalSummary(home(), "2027-02-01", PHONE);
      return { month, monthCents, dueCents, inReview };
    };
    expect(figures()).toEqual({
      month: "2027-02", monthCents: 0, dueCents: 0, inReview: [{ month: "2027-01", totalCents: 136_000, adjustmentsCents: 0 }],
    });
    const { id } = closeJanuary();
    expect(figures()).toEqual({ month: "2027-02", monthCents: 0, dueCents: 136_000, inReview: [] });
    expect(sum(list("2027-02-01", { month: "2027-01" }))).toBe(136_000);
    markStatementPaid(id, { paidOn: "2027-02-01", method: "check", reference: "101" });
    expect(figures()).toEqual({ month: "2027-02", monthCents: 0, dueCents: 0, inReview: [] });
  });

  it("los ajustes cuentan en los totales y no salen como pedidos", async () => {
    await january(h);
    addAdjustment(h, { amountCents: -1_000, reason: "Descuento acordado" }, "maky");
    expect(portalSummary(home(), "2027-02-01", PHONE).inReview).toEqual([{ month: "2027-01", totalCents: 135_000, adjustmentsCents: -1_000 }]);
    expect(list("2027-02-01")).toHaveLength(3);
    closeJanuary();
    expect(portalSummary(home(), "2027-02-01", PHONE).dueCents).toBe(135_000);
    expect(portalStatements(home())[0]).toMatchObject({ orderCount: 3, totalCents: 135_000 });
    expect(everything(h, "2027-02-01")).not.toContain("Descuento");
  });

  it("el saldo que viene de un reporte y el ajuste hecho en el mes van aparte de la comisión de este mes", async () => {
    await sale(h, "o1", 50_000, "2027-01-10T15:00:00.000Z");
    addAdjustment(h, { amountCents: -40_000, reason: "Devolución acordada" }, "maky");
    at("2027-02-01T15:00:00.000Z");
    closeJanuary();
    await sale(h, "o2", 45_000, "2027-02-05T15:00:00.000Z");
    expect(portalSummary(home(), "2027-02-05", PHONE)).toMatchObject({ monthCents: -21_000, monthAdjustmentsCents: -30_000, inReview: [] });
    addAdjustment(h, { amountCents: 2_500, reason: "Bono acordado" }, "maky");
    expect(portalSummary(home(), "2027-02-05", PHONE)).toMatchObject({ monthCents: -18_500, monthAdjustmentsCents: -27_500 });
    expect(everything(h, "2027-02-05")).not.toMatch(/acordad|Saldo de/);
  });

  it("los estimados de la lista suman lo pendiente al centavo, siempre a la tasa base", async () => {
    // $33.33 at 20% is 667 rounded one by one: 4,669 for the seven, when their sum earns 4,666.
    setTerms(h, { ...TERMS, thresholdCents: 5_000 }, "2027-01-01");
    for (const id of ["p1", "p2", "p3", "p4", "p5", "p6", "p7"]) {
      await order(id, 3_333);
      await refer(id, h);
    }
    const s = portalSummary(home(), "2027-01-08", PHONE);
    expect(s.pendingCents).toBe(pendingEstimate(h, "2027-01-08").commissionCents);
    expect(s).toMatchObject({ pendingCents: 4_666, pendingCount: 7, monthCents: 0 });
    const orders = list("2027-01-08");
    expect(orders.every((o) => o.estimated && o.status === "scheduled")).toBe(true);
    expect(sum(orders)).toBe(4_666);
  });
});

describe("lista de pedidos", () => {
  it("un pedido de un reporte sigue como quedó en él y no se repite", async () => {
    await sale(h, "o1", 300_000, "2027-01-10T15:00:00.000Z", "Familia Uno");
    await sale(h, "o2", 220_000, "2027-01-15T15:00:00.000Z", "Familia Dos");
    await sale(h, "o3", 100_000, "2027-01-20T15:00:00.000Z", "Familia Tres");
    at("2027-02-01T15:00:00.000Z");
    closeJanuary();
    const frozen = list("2027-02-10");
    expect(frozen.map((o) => o.report)).toEqual(["FC-1001", "FC-1001", "FC-1001"]);

    await editOrder("o1", {
      totalsOverride: totals(50_000), lines: [{ kind: "custom", title: "Otro arreglo", priceCents: 50_000, qty: 1 }],
    }, "maky");
    await refer("o2", null);
    await refer("o3", other);
    getDb().prepare("UPDATE orders SET payment_status = 'refunded' WHERE id = 'o1'").run();
    expect(list("2027-02-10")).toEqual(frozen);
    expect(sum(frozen)).toBe(portalSummary(home(), "2027-02-10", PHONE).dueCents);
  });

  it("al anular el reporte, el pedido vuelve a su mes abierto una sola vez", async () => {
    await january(h);
    const before = list("2027-02-01");
    voidStatement(closeJanuary().id);
    expect(list("2027-02-01")).toEqual(before);
    expect(portalSummary(home(), "2027-02-01", PHONE)).toMatchObject({ dueCents: 0, inReview: [{ month: "2027-01", totalCents: 136_000, adjustmentsCents: 0 }] });
    expect(portalStatements(home()).map((s) => s.status)).toEqual(["void"]);
  });

  it("programado, entregado con saldo y anulado", async () => {
    await order("sched", 10_000, {}, { recipient: "Programado", day: "2027-03-02" });
    await refer("sched", h);
    await order("owes", 20_000, {}, { recipient: "Con saldo" });
    await refer("owes", h);
    await changeFulfillmentStatus("owes", "delivered");
    await order("gone", 30_000, {}, { recipient: "Cancelado", day: "2027-02-14" });
    await refer("gone", h);
    await cancelOrder("gone", { refund: false });

    const orders = list("2027-01-20");
    expect(named("Programado", orders)).toEqual([
      expect.objectContaining({ status: "scheduled", estimated: true, commissionCents: 2_000, month: "2027-03", dueDate: "2027-03-02", report: null }),
    ]);
    expect(named("Con saldo", orders)).toEqual([
      expect.objectContaining({ status: "delivered", estimated: true, commissionCents: 4_000, month: "2027-01" }),
    ]);
    expect(named("Cancelado", orders)).toEqual([
      expect.objectContaining({ status: "void", estimated: false, commissionCents: 0, month: "2027-02" }),
    ]);
    expect(sum(orders)).toBe(portalSummary(home(), "2027-01-20", PHONE).pendingCents);
  });

  it("pagado y sin marcar entregado sigue programado, sin avisar nada", async () => {
    await order("late", 10_000);
    await refer("late", h);
    await markPaidManual("late", { method: "cash" });
    expect(list("2027-01-20")).toEqual([expect.objectContaining({ status: "scheduled", estimated: true })]);
  });

  it("un pedido web sin pagar no aparece", async () => {
    await order("web", 10_000, { source: "web" });
    await refer("web", h);
    expect(list("2027-01-20")).toEqual([]);
    expect(portalSummary(home(), "2027-01-20", PHONE)).toMatchObject({ pendingCount: 0, recent: [] });
  });

  it("del más nuevo al más viejo, con llaves únicas y el día de Nueva York", async () => {
    await order("viejo", 10_000, { createdAt: "2027-01-04T15:00:00.000Z" }, { recipient: "Viejo" });
    await order("nuevo", 10_000, { createdAt: "2027-01-07T03:30:00.000Z" }, { recipient: "Nuevo" });
    await sale(h, "medio", 10_000, "2027-01-08T15:00:00.000Z", "Medio");
    await refer("viejo", h);
    await refer("nuevo", h);
    const orders = list("2027-01-20");
    expect(orders.map((o) => [o.recipientName, o.placedOn])).toEqual([
      ["Nuevo", "2027-01-06"], ["Medio", "2027-01-05"], ["Viejo", "2027-01-04"],
    ]);
    expect(new Set(orders.map((o) => o.key)).size).toBe(3);
  });

  it("filtra por mes y estado, y siempre ofrece todos los meses", async () => {
    await january(h);
    await order("feb", 10_000, {}, { recipient: "Febrero", day: "2027-02-20" });
    await refer("feb", h);
    const months = ["2027-02", "2027-01"];
    expect(portalOrders(home(), "2027-02-01", {})).toMatchObject({ months });
    const january1 = portalOrders(home(), "2027-02-01", { month: "2027-01" });
    expect(january1.months).toEqual(months);
    expect(january1.orders).toHaveLength(3);
    const scheduled = portalOrders(home(), "2027-02-01", { status: "scheduled" });
    expect(scheduled.months).toEqual(months);
    expect(scheduled.orders.map((o) => o.recipientName)).toEqual(["Febrero"]);
    expect(list("2027-02-01", { month: "2027-01", status: "scheduled" })).toEqual([]);
  });

  it("los recientes son los diez primeros de la lista", async () => {
    for (let i = 1; i <= 12; i++) {
      await order(`r${i}`, 10_000, { createdAt: `2027-01-05T10:${10 + i}:00.000Z` }, { recipient: `Familia ${i}` });
      await refer(`r${i}`, h);
    }
    const { recent } = portalSummary(home(), "2027-01-20", PHONE);
    expect(recent).toHaveLength(10);
    expect(recent).toEqual(list("2027-01-20").slice(0, 10));
    expect(recent[0].recipientName).toBe("Familia 12");
  });
});

describe("foto de la entrega", () => {
  it("sale solo cuando el pedido está entregado, y también dentro de un reporte", async () => {
    await order("o1", 10_000);
    await refer("o1", h);
    const url = photo("o1");
    // Uploaded before the delivery is confirmed: Maky can still discard it.
    expect(list("2027-01-10")[0].photoUrl).toBeNull();
    at("2027-01-10T15:00:00.000Z");
    await markPaidManual("o1", { method: "cash" });
    await changeFulfillmentStatus("o1", "delivered");
    expect(list("2027-01-10")[0].photoUrl).toBe(url);
    at("2027-02-01T15:00:00.000Z");
    closeJanuary();
    expect(list("2027-02-01")[0]).toMatchObject({ report: "FC-1001", photoUrl: url });
  });

  it("no sale si la entrega fue en otro lugar: ni en la lista, ni en Inicio, ni en un reporte", async () => {
    await order("casa", 10_000, {}, { recipient: "Familia Casa", address: { ...ROSLYN, street1: "12 Mineola Ave" } });
    await order("aqui", 10_000, {}, { recipient: "Familia Aquí", address: { ...ROSLYN, street1: "75 Mineola Avenue", street2: "Chapel B" } });
    const url: Record<string, string> = {};
    at("2027-01-10T15:00:00.000Z");
    for (const id of ["casa", "aqui"]) {
      await refer(id, h);
      url[id] = photo(id);
      await markPaidManual(id, { method: "cash" });
      await changeFulfillmentStatus(id, "delivered");
    }
    const check = (today: string) => {
      for (const orders of [list(today), portalSummary(home(), today, PHONE).recent]) {
        expect(named("Familia Aquí", orders)[0].photoUrl).toBe(url.aqui);
        expect(named("Familia Casa", orders)[0].photoUrl).toBeNull();
      }
      expect(everything(h, today)).not.toContain(url.casa);
    };
    check("2027-01-10");
    at("2027-02-01T15:00:00.000Z");
    closeJanuary();
    check("2027-02-01");
  });
});

describe("reportes y link", () => {
  it("cada reporte lleva su pago", async () => {
    await january(h);
    const { id } = closeJanuary();
    const open = {
      id, number: "FC-1001", month: "2027-01", orderCount: 3, totalCents: 136_000, status: "open",
      dueDate: "2027-02-15", paidOn: null, paidMethod: null, paidReference: null,
    };
    expect(portalStatements(home())).toEqual([open]);
    markStatementPaid(id, { paidOn: "2027-02-01", method: "check", reference: "101" });
    expect(portalStatements(home())).toEqual([
      { ...open, status: "paid", paidOn: "2027-02-01", paidMethod: "check", paidReference: "101" },
    ]);
  });

  it("el link está activo solo con el convenio activo", () => {
    const slug = home().slug as string;
    const link = { url: referralUrl(slug), snippetEn: buttonSnippet(slug, "en"), snippetEs: buttonSnippet(slug, "es") };
    expect(portalLinks(home())).toEqual({ active: true, ...link });
    setPartnerStatus(h, "paused", "2027-01-05");
    expect(portalLinks(home())).toEqual({ active: false, ...link });
    setPartnerStatus(h, "ended", "2027-01-06");
    expect(portalLinks(home())).toEqual({ active: false, ...link });
  });

  it("sin slug no arma un link roto", () => {
    const none = { active: false, url: "", snippetEn: "", snippetEs: "" };
    expect(portalLinks({ ...home(), slug: null })).toEqual(none);
  });
});
