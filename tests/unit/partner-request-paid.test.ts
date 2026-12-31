// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

vi.mock("next-intl/server", () => ({ getTranslations: async () => (k: string) => k }));
const mocks = vi.hoisted(() => ({ sendSms: vi.fn(), notifyOrderPaid: vi.fn(), beforeSave: vi.fn() }));
vi.mock("@/lib/twilio-server", () => ({ sendSms: mocks.sendSms }));
vi.mock("@/lib/order-notifications", async (orig) => ({
  ...(await orig<typeof import("@/lib/order-notifications")>()), notifyOrderPaid: mocks.notifyOrderPaid,
}));
vi.mock("@/lib/print-queue", async (orig) => {
  const actual = await orig<typeof import("@/lib/print-queue")>();
  return { ...actual, enqueuePrintJob: vi.fn(actual.enqueuePrintJob) };
});
vi.mock("@/lib/on-web-order-paid", async (orig) => {
  const actual = await orig<typeof import("@/lib/on-web-order-paid")>();
  return { onWebOrderPaid: vi.fn(actual.onWebOrderPaid) };
});
vi.mock("@/lib/promo-rewards", async (orig) => {
  const actual = await orig<typeof import("@/lib/promo-rewards")>();
  return { rewardsOnOrderPaid: vi.fn(actual.rewardsOnOrderPaid) };
});
vi.mock("@/lib/order-storage", async (orig) => {
  const actual = await orig<typeof import("@/lib/order-storage")>();
  const saveOrder: typeof actual.saveOrder = async (...args) => {
    mocks.beforeSave();
    return actual.saveOrder(...args);
  };
  return { ...actual, saveOrder };
});

import { ConfirmationView } from "@/components/checkout/ConfirmationView";
import { PRODUCTS } from "@/data/products";
import { SITE } from "@/data/site";
import { referredOrders } from "@/lib/commission-ledger";
import { getByPhone, listTagsFor, upsertOnOrder } from "@/lib/customer-storage";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { getPartner, setPartnerStatus } from "@/lib/funeral-partners";
import { onWebOrderPaid } from "@/lib/on-web-order-paid";
import { editOrder } from "@/lib/order-edit";
import { buildInvoiceModel } from "@/lib/invoice";
import { __buildBody, __buildHtml } from "@/lib/order-notifications";
import { getReceivables } from "@/lib/order-receivables";
import { getOrder } from "@/lib/order-storage";
import { portalOrders } from "@/lib/partner-portal-view";
import { buildRequestPage } from "@/lib/partner-request-html";
import { settleRequest, type PaidSession } from "@/lib/partner-request-paid";
import { getRequest, type PartnerRequest } from "@/lib/partner-requests";
import { enqueuePrintJob } from "@/lib/print-queue";
import { buildSheetHtml } from "@/lib/print-render-html";
import { getPricedProducts, setPriceOverride } from "@/lib/product-prices";
import { rewardsOnOrderPaid } from "@/lib/promo-rewards";
import { repeatOrderPayload } from "@/lib/repeat-order";
import { getReferral, possibleReferrals, setReferral } from "@/lib/referral-storage";
import { at } from "../helpers/funeral-sales";
import { HEART, NOW, PAYER, paidSession, sentRequest } from "../helpers/partner-request";

const FILES = ["orders", "print"].map((f) => path.join(os.tmpdir(), `diva-test-request-paid-${f}-${process.pid}.json`));
const PAID_AT = new Date("2027-01-06T17:30:00.000Z");
const ASCII = /^[\x20-\x7e]+$/;
let request: PartnerRequest;
let log: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("ORDER_STORAGE_FILE", FILES[0]);
  vi.stubEnv("PRINT_QUEUE_FILE", FILES[1]);
  vi.stubEnv("TWILIO_SMS_ENABLED", "true");
  vi.stubEnv("TWILIO_DRY_RUN", "false");
  vi.stubEnv("LOYALTY_API_URL", "https://loyalty.example/api/v1");
  vi.stubEnv("LOYALTY_API_KEY", "k");
  vi.useFakeTimers({ toFake: ["Date"] });
  at(NOW.toISOString());
  vi.spyOn(console, "log").mockImplementation(() => {});
  log = vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.sendSms.mockReset().mockResolvedValue({ sid: "SM1" });
  mocks.notifyOrderPaid.mockReset().mockResolvedValue(undefined);
  mocks.beforeSave.mockReset();
  vi.mocked(enqueuePrintJob).mockClear();
  vi.mocked(onWebOrderPaid).mockClear();
  vi.mocked(rewardsOnOrderPaid).mockClear();
  runMigrations();
  request = sentRequest();
  at(PAID_AT.toISOString());
});
afterEach(() => {
  closeDb();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  for (const f of FILES) fs.rmSync(f, { force: true });
});

const session = (over: Partial<PaidSession> = {}) => paidSession(request, over);
const settle = (over: Partial<PaidSession> = {}, now = PAID_AT) => settleRequest(request.id, session(over), now);
const count = (table: string) => (getDb().prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
const row = () => getDb().prepare("SELECT status, paid_at, stripe_session_id FROM partner_requests WHERE id = ?").get(request.id);
const textsTo = (phone: string) => mocks.sendSms.mock.calls.filter(([to]) => to === phone).map(([, body]) => body as string);
const toOwner = () => textsTo(SITE.mobile.e164);
const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const cancel = () => getDb().prepare("UPDATE partner_requests SET status = 'canceled' WHERE id = ?").run(request.id);
const breakInserts = (table: string) =>
  getDb().exec(`CREATE TRIGGER broken BEFORE INSERT ON ${table} BEGIN SELECT RAISE(ABORT, 'broken'); END`);
const repair = () => getDb().exec("DROP TRIGGER broken");

/** Everything a paid request leaves behind, exactly once. */
function expectOnce() {
  for (const table of ["orders", "payments", "print_jobs", "customers", "order_referrals"]) {
    expect([table, count(table)]).toEqual([table, 1]);
  }
  expect(mocks.notifyOrderPaid).toHaveBeenCalledTimes(1);
  expect(textsTo(PAYER)).toHaveLength(1);
  expect(toOwner()).toHaveLength(1);
}

describe("la orden", () => {
  it("lleva todo lo que se envió, ya pagada", async () => {
    expect(await settle()).toBe("created");
    const order = (await getOrder(request.orderId))!;
    expect(order).toMatchObject({
      id: request.orderId, source: "funeral-home", funeral: true, locale: "es",
      lines: [{ kind: "catalog", ...HEART, addOnIds: [] }], fulfillment: request.fulfillment, totals: request.totals,
      contact: { name: "Pablo Ejemplo", phone: PAYER, email: "pablo@example.com" },
      status: "pending", paymentStatus: "paid", paymentMethod: "stripe", amountPaidCents: request.totals.totalCents,
      createdAt: PAID_AT.toISOString(), paidAt: PAID_AT.toISOString(),
      smsConsent: true, smsMarketingConsent: false,
      stripeCheckoutSessionId: "cs_1", stripePaymentIntentId: "pi_1",
    });
    expect(order.orderNumber).toEqual(expect.any(Number));
    expect(getDb().prepare("SELECT kind, method, amount_cents, order_id, source, actor, at FROM payments").all()).toEqual([{
      kind: "payment", method: "stripe", amount_cents: request.totals.totalCents, order_id: request.orderId,
      source: "stripe_checkout", actor: "stripe", at: PAID_AT.toISOString(),
    }]);
    expect(row()).toEqual({ status: "paid", paid_at: PAID_AT.toISOString(), stripe_session_id: "cs_1" });
    expect(getRequest(request.id, PAID_AT)?.state).toBe("paid");
    expectOnce();
  });

  it("sin correo, y con el cobro de Stripe expandido", async () => {
    await settle({ customer_details: null, payment_intent: { id: "pi_9" } as PaidSession["payment_intent"] });
    const order = (await getOrder(request.orderId))!;
    expect(order.contact.email).toBeUndefined();
    expect(order.stripePaymentIntentId).toBe("pi_9");
  });

  it("no queda por cobrar ni como posible referido: es de la funeraria, vía director", async () => {
    await settle();
    expect(getReceivables(new Date("2027-02-01T15:00:00Z")).items).toEqual([]);
    expect(possibleReferrals(PAID_AT)).toEqual([]);
    expect(referredOrders(request.homeId, "2027-01-06")).toMatchObject([{ orderId: request.orderId, via: "director" }]);
    expect(getReferral(request.orderId)?.actor).toBe("director");
  });

  it("con el arreglo retirado y el precio cambiado, sale con el total enviado y la hoja se genera", async () => {
    const product = PRODUCTS.find((p) => p.id === HEART.productId)!;
    setPriceOverride(HEART.productId, HEART.variantId, 99_900);
    const active = product.active;
    product.active = false;
    try {
      expect(await settle()).toBe("created");
      const order = (await getOrder(request.orderId))!;
      expect(order.totals).toEqual(request.totals);
      expect(await buildSheetHtml(order)).toContain(product.title.es);
    } finally {
      product.active = active;
    }
  });

  const heart = () => PRODUCTS.find((p) => p.id === HEART.productId)!;
  it.each<[string, () => () => void]>([
    ["borrado del catálogo", () => {
      const index = PRODUCTS.indexOf(heart());
      const [product] = PRODUCTS.splice(index, 1);
      return () => void PRODUCTS.splice(index, 0, product);
    }],
    ["sin ese tamaño", () => {
      const product = heart();
      const { variants } = product;
      product.variants = variants.map((v) => ({ ...v, id: `${v.id}-nuevo` }));
      return () => { product.variants = variants; };
    }],
    ["solo por cotización", () => {
      const product = heart();
      const { quoteOnly } = product;
      product.quoteOnly = true;
      return () => { product.quoteOnly = quoteOnly; };
    }],
  ])("un arreglo %s entre el envío y el pago sigue en la orden, con su nombre y precio", async (_, remove) => {
    const peace = { productId: "p-sym-b1-02", variantId: "grand", qty: 1 };
    at(NOW.toISOString());
    request = sentRequest({ lines: [{ ...HEART, qty: 2 }, peace] });
    at(PAID_AT.toISOString());
    const { es: title, cents } = request.titles[0];
    const restore = remove();
    try {
      expect(await settle()).toBe("created");
      const order = (await getOrder(request.orderId))!;
      expect(order.lines).toEqual([
        { kind: "custom", title, priceCents: cents / 2, qty: 2 },
        { kind: "catalog", ...peace, addOnIds: [] },
      ]);
      expect(order.totals).toEqual(request.totals);

      expect(await buildSheetHtml(order)).toContain(title);
      expect(__buildBody(order)).toContain(`2× ${title} — `);
      expect(__buildHtml(order)).toContain(title);
      expect(__buildHtml(order)).toContain("2 items");
      expect(buildInvoiceModel(order).lines[0]).toMatchObject({ title, qty: 2, amountCents: cents });

      expect(referredOrders(request.homeId, "2027-01-06")[0].title.es).toBe(`${title} +1`);
      const repeated = repeatOrderPayload(order, PRODUCTS);
      expect(repeated.dropped).toEqual([]);
      expect(repeated.payload.lines).toEqual(order.lines);
      const { order: edited } = await editOrder(order.id, { cardMessage: "Otro mensaje" }, "maky");
      expect(edited.totals).toEqual(request.totals);
    } finally {
      restore();
    }
  });

  it("si un precio cambió en el panel después de enviar, los renglones suman lo cobrado", async () => {
    const peace = { productId: "p-sym-b1-02", variantId: "grand", qty: 1 };
    at(NOW.toISOString());
    request = sentRequest({ lines: [{ ...HEART, qty: 2 }, peace] });
    at(PAID_AT.toISOString());
    const [{ es: title, cents }] = request.titles;
    setPriceOverride(HEART.productId, HEART.variantId, cents / 2 + 5_000);
    await settle();
    const order = (await getOrder(request.orderId))!;
    expect(order.lines).toEqual([
      { kind: "custom", title, priceCents: cents / 2, qty: 2 },
      { kind: "catalog", ...peace, addOnIds: [] },
    ]);
    const { subtotalCents } = request.totals;
    const emailed = [...__buildBody(order).matchAll(/^\d+× .* — \$([\d.,]+)$/gm)]
      .map(([, amount]) => Math.round(Number(amount.replace(",", "")) * 100));
    expect(emailed).toHaveLength(2);
    expect(emailed[0] + emailed[1]).toBe(subtotalCents);
    const invoiced = buildInvoiceModel(order, { products: getPricedProducts() }).lines;
    expect(invoiced.reduce((sum, l) => sum + l.amountCents!, 0)).toBe(subtotalCents);
    const { order: edited } = await editOrder(order.id, { cardMessage: "Otro mensaje" }, "maky");
    expect(edited.totals).toEqual(request.totals);
  });

  it("si Stripe cobró otra cantidad, se anota lo cobrado y Maky se entera", async () => {
    const cents = request.totals.totalCents - 1_000;
    expect(await settle({ amount_total: cents })).toBe("created");
    const order = (await getOrder(request.orderId))!;
    expect(order).toMatchObject({ totals: request.totals, amountPaidCents: cents, paymentStatus: "paid" });
    expect(getDb().prepare("SELECT amount_cents FROM payments").all()).toEqual([{ amount_cents: cents }]);
    expect(toOwner()).toContain(
      `Revise el cobro del pedido #${order.orderNumber}: Stripe cobro ${money(cents)} y el pedido suma ${money(request.totals.totalCents)}.`,
    );
    expect(log.mock.calls.join()).toContain("partner_request_amount_mismatch");
  });
});

describe("una sola vez", () => {
  it("tres veces seguidas y dos a la vez", async () => {
    expect(await Promise.all([settle(), settle()])).toEqual(["created", "already"]);
    expect(await settle()).toBe("already");
    expectOnce();
  });

  it("si otro proceso la guarda entre la lectura y la escritura, aquí no se guarda nada", async () => {
    const paidElsewhere = (id: string) => () =>
      void getDb().prepare("UPDATE partner_requests SET status = 'paid', stripe_session_id = ? WHERE id = ?").run(id, request.id);
    mocks.beforeSave.mockImplementationOnce(paidElsewhere("cs_1"));
    expect(await settle()).toBe("already");
    getDb().prepare("UPDATE partner_requests SET status = 'waiting' WHERE id = ?").run(request.id);
    mocks.beforeSave.mockImplementationOnce(paidElsewhere("cs_2"));
    expect(await settle()).toBe("second_payment");
    expect([count("orders"), count("payments"), count("print_jobs")]).toEqual([0, 0, 0]);
  });

  it("sin confirmar el pago, o de una solicitud que no existe, no crea nada", async () => {
    expect(await settle({ payment_status: "unpaid" })).toBe("not_paid");
    expect(await settleRequest("nada", session(), PAID_AT)).toBe("not_found");
    expect(count("orders")).toBe(0);
    expect(row()).toMatchObject({ status: "waiting" });
    expect(log.mock.calls.join()).toContain("partner_request_paid_not_found");
    expect(mocks.sendSms.mock.calls).toEqual([[
      SITE.mobile.e164,
      `Pago recibido de un pedido de funeraria que no aparece: ${money(request.totals.totalCents)}. Reviselo en Stripe.`,
    ]]);
  });

  it("si no se puede guardar, lanza y no queda nada; el reintento la completa", async () => {
    breakInserts("payments");
    await expect(settle()).rejects.toThrow("broken");
    expect(count("orders")).toBe(0);
    expect(row()).toMatchObject({ status: "waiting", stripe_session_id: null });
    expect(mocks.sendSms).not.toHaveBeenCalled();
    expect(mocks.notifyOrderPaid).not.toHaveBeenCalled();
    repair();
    expect(await settle()).toBe("created");
    expectOnce();
  });

  it("otro cobro de la misma solicitud: nada nuevo, y Maky recibe la cantidad para devolverla", async () => {
    await settle();
    mocks.sendSms.mockClear();
    expect(await settle({ id: "cs_2", payment_intent: "pi_2" })).toBe("second_payment");
    const order = (await getOrder(request.orderId))!;
    expect(toOwner()).toEqual([
      `Segundo pago del pedido #${order.orderNumber}, que ya estaba pagado: ${money(request.totals.totalCents)}. Devuelvalo en Stripe.`,
    ]);
    expect(mocks.sendSms).toHaveBeenCalledTimes(1);
    expect([count("orders"), count("payments"), count("print_jobs")]).toEqual([1, 1, 1]);
    expect(order.stripeCheckoutSessionId).toBe("cs_1");
    expect(row()).toMatchObject({ stripe_session_id: "cs_1" });
    expect(log.mock.calls.join()).toContain("partner_request_second_payment");
  });
});

describe("lo que sigue, cada cosa por su lado", () => {
  it.each(["email", "print", "crm", "referral"])("con %s roto, lo demás ocurre", async (broken) => {
    if (broken === "email") mocks.notifyOrderPaid.mockRejectedValueOnce(new Error(`no ${PAYER}`));
    if (broken === "print") vi.mocked(enqueuePrintJob).mockRejectedValueOnce(new Error(`no ${PAYER}`));
    if (broken === "crm") vi.mocked(onWebOrderPaid).mockRejectedValueOnce(new Error(`no ${PAYER}`));
    if (broken === "referral") breakInserts("order_referrals");
    expect(await settle()).toBe("created");
    expect(mocks.notifyOrderPaid).toHaveBeenCalledTimes(1);
    expect(count("print_jobs")).toBe(broken === "print" ? 0 : 1);
    expect(count("order_referrals")).toBe(broken === "referral" ? 0 : 1);
    expect(textsTo(PAYER)).toHaveLength(broken === "crm" ? 0 : 1);
    expect(log).toHaveBeenCalledTimes(1);
    const { orderNumber } = (await getOrder(request.orderId))!;
    const unsaved = `No se pudo anotar la comision de Funeraria Penaranda en el pedido #${orderNumber}. Marquela en el detalle del pedido.`;
    expect(toOwner().filter((t) => t.includes("comision"))).toEqual(broken === "referral" ? [unsaved] : []);

    if (broken === "referral") repair();
    expect(await settle()).toBe("already");
    expect(getReferral(request.orderId)).toMatchObject({ homeId: request.homeId, via: "director" });
    expect(mocks.notifyOrderPaid).toHaveBeenCalledTimes(1);
  });

  it("los registros no llevan teléfono, nombre ni el código del link", async () => {
    mocks.notifyOrderPaid.mockRejectedValueOnce(new Error(`no ${PAYER}`));
    cancel();
    await settle({ amount_total: 100 });
    await settle({ id: "cs_2" });
    const logged = JSON.stringify([log.mock.calls, vi.mocked(console.log).mock.calls]);
    for (const secret of [PAYER, "Pablo", "Rosa", request.code]) expect(logged).not.toContain(secret);
  });
});

describe("cliente y avisos", () => {
  it("cliente nuevo: SMS, sin promociones, sellos ni premios", async () => {
    await settle();
    const customer = getByPhone(PAYER)!;
    expect(customer).toMatchObject({ name: "Pablo Ejemplo", messagingChannel: "sms", locale: "es", orderCount: 1 });
    expect(listTagsFor(customer.id)).toEqual([]);
    expect((await getOrder(request.orderId))?.customerId).toBe(customer.id);
    expect(count("loyalty_sync")).toBe(0);
    expect(rewardsOnOrderPaid).not.toHaveBeenCalled();
  });

  it.each([PAYER, `1${PAYER}`])("con STOP guardado como %s: sigue sin mensajes y no recibe confirmación", async (phone) => {
    upsertOnOrder({ name: "Pablo", phone, orderAt: NOW.toISOString(), messagingChannel: "none" });
    await settle();
    expect(getByPhone(phone)?.messagingChannel).toBe("none");
    expect(getByPhone(PAYER)?.messagingChannel).toBe("none");
    expect(textsTo(PAYER)).toEqual([]);
    expect(toOwner()).toHaveLength(1);
  });

  it("el aviso a Maky nombra a la funeraria, en letras simples", async () => {
    await settle();
    const { orderNumber } = (await getOrder(request.orderId))!;
    const [text] = toOwner();
    expect(text).toMatch(ASCII);
    expect(text).toContain(`Nuevo pedido de Funeraria Penaranda #${orderNumber} - ${money(request.totals.totalCents)} - entrega vie`);
    expect(text).toContain("2:00");
  });

  it.each(["cancelada", "vencida"])("pagada estando %s: hay orden y aviso aparte", async (how) => {
    if (how === "cancelada") cancel();
    const now = how === "vencida" ? new Date("2027-01-08T19:05:00.000Z") : PAID_AT;
    at(now.toISOString());
    expect(await settle({}, now)).toBe("created");
    const { orderNumber } = (await getOrder(request.orderId))!;
    expect(row()).toMatchObject({ status: "paid" });
    expect(toOwner()).toHaveLength(2);
    expect(toOwner()).toContain(
      `Pago recibido de un pedido cancelado o vencido: #${orderNumber} - ${money(request.totals.totalCents)}. Revise si se entrega o se devuelve.`,
    );
  });

  const LATE = [
    ["cancelada", "Pagado después de cancelado el pedido.", "canceled"],
    ["vencida", "Pagado después de vencido el pedido.", "expired"],
  ] as const;
  it.each(LATE)("pagada estando %s: queda en las notas de la orden aunque el SMS no salga", async (how, text, reason) => {
    if (how === "cancelada") cancel();
    const now = how === "vencida" ? new Date("2027-01-08T19:05:00.000Z") : PAID_AT;
    at(now.toISOString());
    mocks.sendSms.mockRejectedValue(new Error("down"));
    expect(await settle({}, now)).toBe("created");
    const note = `${text} Revise si se entrega o se devuelve el dinero.`;
    const order = (await getOrder(request.orderId))!;
    expect(order.internalNotes).toBe(note);
    expect(log.mock.calls.flat()).toContain(
      JSON.stringify({ event: "partner_request_paid_late", orderId: order.id, reason }),
    );

    // On the sheet that stays in the shop, never on the cards that leave with the flowers.
    const sheet = await buildSheetHtml(order);
    const cards = sheet.indexOf('class="card-row"');
    expect(sheet.slice(0, cards)).toContain(text);
    expect(sheet.slice(cards)).not.toContain(text);
    const family = await buildRequestPage(getRequest(request.id, now)!, { locale: "es" });
    // What a part of the page that runs in the browser is given travels with it, shown or not.
    const confirmation = JSON.stringify(
      await ConfirmationView({ order, locale: "es" }), (key, value) => (key === "type" || key.startsWith("_") ? undefined : value),
    );
    expect(confirmation).toContain(request.titles[0].es.slice(0, 8));
    for (const out of [family, confirmation, JSON.stringify(buildInvoiceModel(order)), JSON.stringify(portalOrders(getPartner(request.homeId)!, "2027-01-08", {}))]) {
      expect(out).not.toContain("Pagado después");
    }
  });

  it("pagada a tiempo no lleva nota", async () => {
    await settle();
    expect((await getOrder(request.orderId))!.internalNotes).toBeUndefined();
  });

  it("si la orden no se guarda, tampoco queda la nota ni el registro", async () => {
    cancel();
    breakInserts("payments");
    await expect(settle()).rejects.toThrow("broken");
    expect(count("orders")).toBe(0);
    expect(log.mock.calls.join()).not.toContain("partner_request_paid_late");
  });
});

describe("comisión", () => {
  it("se gana aunque el convenio termine entre el envío y el pago", async () => {
    setPartnerStatus(request.homeId, "ended", "2027-01-05");
    await settle();
    expect(getReferral(request.orderId)).toMatchObject({ homeId: request.homeId, via: "director" });
  });

  it("un reintento no cambia el «No» de Maky", async () => {
    await settle();
    await setReferral({ orderId: request.orderId, homeId: null, via: "confirmed", actor: "maky" });
    expect(await settle()).toBe("already");
    expect(getReferral(request.orderId)).toMatchObject({ homeId: null, actor: "maky" });
  });
});
