// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const mocks = vi.hoisted(() => ({
  sendSms: vi.fn(), notifyOrderPaid: vi.fn(), sessions: {} as Record<string, unknown>,
}));
vi.mock("@/lib/twilio-server", () => ({ sendSms: mocks.sendSms }));
vi.mock("@/lib/order-notifications", () => ({ notifyOrderPaid: mocks.notifyOrderPaid }));
vi.mock("@/lib/stripe-server", () => ({ stripe: { checkout: { sessions: mocks.sessions } } }));

import { POST } from "@/app/p/[code]/pay/route";
import { GET } from "@/app/p/[code]/route";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { setPartnerStatus } from "@/lib/funeral-partners";
import { getOrder } from "@/lib/order-storage";
import { settleRequest } from "@/lib/partner-request-paid";
import type { PartnerRequest } from "@/lib/partner-requests";
import { setPriceOverride } from "@/lib/product-prices";
import { fakeStripe } from "../helpers/fake-stripe";
import { at } from "../helpers/funeral-sales";
import { HEART, NOW, PAYER, paidSession, sentRequest } from "../helpers/partner-request";

const FILES = ["orders", "print"].map((f) => path.join(os.tmpdir(), `diva-test-request-page-${f}-${process.pid}.json`));
const stripe = fakeStripe();
Object.assign(mocks.sessions, { create: stripe.create, retrieve: stripe.retrieve, expire: stripe.expire });
let request: PartnerRequest;

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("ORDER_STORAGE_FILE", FILES[0]);
  vi.stubEnv("PRINT_QUEUE_FILE", FILES[1]);
  vi.stubEnv("TWILIO_SMS_ENABLED", "true");
  vi.stubEnv("TWILIO_DRY_RUN", "false");
  vi.useFakeTimers({ toFake: ["Date"] });
  at(NOW.toISOString());
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.sendSms.mockReset().mockResolvedValue({ sid: "SM1" });
  mocks.notifyOrderPaid.mockReset().mockResolvedValue(undefined);
  stripe.reset();
  runMigrations();
  request = sentRequest();
});
afterEach(() => {
  closeDb();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  for (const f of FILES) fs.rmSync(f, { force: true });
});

const params = (code: string) => ({ params: Promise.resolve({ code }) });
const get = (qs = "", code = request.code) => GET(new Request(`https://shop.test/p/${code}${qs}`), params(code));
const html = async (qs = "") => (await get(qs)).text();
const pay = (qs = "", code = request.code) =>
  POST(new Request(`https://shop.test/p/${code}/pay${qs}`, { method: "POST" }), params(code));
const setStatus = (status: string) =>
  getDb().prepare("UPDATE partner_requests SET status = ? WHERE id = ?").run(status, request.id);
const PHONE = 'href="tel:+15164843456"';
const refreshOf = (page: string) => /<meta http-equiv="refresh" content="([^"]+)">/.exec(page)?.[1]?.replaceAll("&amp;", "&");

function expectPrivate(res: Response) {
  expect(res.headers.get("cache-control")).toBe("no-store");
  expect(res.headers.get("x-robots-tag")).toBe("noindex");
  expect(res.headers.get("referrer-policy")).toBe("no-referrer");
}

describe("GET /p/[code]", () => {
  it("en espera: todo lo que la familia necesita ver antes de pagar", async () => {
    const res = await get();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    expectPrivate(res);
    const page = await res.text();
    expect(page).toContain('<html lang="es">');
    for (const text of [
      "Funeraria Peñaranda", "Corazón Amado", "Rosa Ejemplo", "75 Mineola Ave", "Roslyn Heights, NY 11577",
      "viernes, 8 de enero", "2:00", "Con cariño", "Flores", "Entrega", "Impuesto", "Total", "beloved-heart.jpg", PHONE,
    ]) expect(page).toContain(text);
    expect(page).toContain(`method="post" action="/p/${request.code}/pay"`);
    expect(page).toContain(`Pagar $${(request.totals.totalCents / 100).toFixed(2)}`);
    expect(refreshOf(page)).toBeUndefined();
  });

  it("?lang= cambia el idioma, y el botón y el enlace lo conservan", async () => {
    const page = await html("?lang=en");
    expect(page).toContain('<html lang="en">');
    for (const text of ["Beloved Heart", "Friday, January 8", "2:00 PM", "Pay $"]) expect(page).toContain(text);
    expect(page).toContain(`action="/p/${request.code}/pay?lang=en"`);
    expect(page).toContain(`href="/p/${request.code}?lang=es"`);
    expect(await html("?lang=xx")).toContain('<html lang="es">');
  });

  it("no lleva los ids ni el celular de quien paga, en ningún estado", async () => {
    const check = (page: string) => {
      for (const secret of [request.orderId, request.id, PAYER, "555-0120", "orderId", "requestId"]) {
        expect(page).not.toContain(secret);
      }
    };
    check(await html());
    check(await html("?paid=1"));
    await settleRequest(request.id, paidSession(request));
    check(await html());
    setStatus("canceled");
    check(await html());
  });

  it("escapa lo que alguien escribió", async () => {
    request = sentRequest({
      cardMessage: `<script>alert("x")</script>\nTu familia`, recipientName: "Rosa <b>E</b>",
      address: { ...request.fulfillment.address, placeName: `"><img src=x onerror=1>` },
    });
    const page = await html();
    expect(page).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
    expect(page).toContain("Rosa &lt;b&gt;E&lt;/b&gt;");
    for (const raw of ["<script", "<b>E", "<img src=x"]) expect(page).not.toContain(raw);
  });

  it("los precios son los enviados, no los de hoy", async () => {
    setPriceOverride(HEART.productId, HEART.variantId, 99_900);
    const page = await html();
    expect(page).toContain(`$${(request.titles[0].cents / 100).toFixed(2)}`);
    expect(page).not.toContain("$999");
  });

  it("una pieza que ya no está en el catálogo sale con su nombre y su precio, sin foto", async () => {
    getDb().prepare("UPDATE partner_requests SET lines_json = ? WHERE id = ?")
      .run(JSON.stringify([{ ...request.lines[0], productId: "p-gone" }]), request.id);
    const page = await html();
    expect(page).toContain("Corazón Amado");
    expect(page).toContain(`$${(request.titles[0].cents / 100).toFixed(2)}`);
    expect(page).not.toContain("beloved-heart.jpg");
  });

  it("pagada: el número de orden y ningún botón", async () => {
    await settleRequest(request.id, paidSession(request));
    const number = (await getOrder(request.orderId))?.orderNumber;
    expect(number).toBeTypeOf("number");
    for (const qs of ["", "?paid=1"]) {
      const page = await html(qs);
      expect(page).toContain(`#${number}`);
      expect(page).not.toContain("<form");
      expect(refreshOf(page)).toBeUndefined();
    }
  });

  it("confirmando: se recarga cada 5 segundos durante un minuto, sin botón de pagar", async () => {
    let qs = "?paid=1&lang=en";
    let reloads = 0;
    for (let page = await html(qs); refreshOf(page); page = await html(qs)) {
      expect(page).not.toContain("<form");
      const [, path_] = /^5;url=\/p\/\w{8}(\?.+)$/.exec(refreshOf(page)!)!;
      expect(path_).toContain("lang=en");
      qs = path_;
      expect(++reloads).toBeLessThanOrEqual(12);
    }
    expect(reloads).toBe(12);
    const last = await html(qs);
    expect(last).toContain(PHONE);
    expect(last).toContain("Check again");
    expect(last).not.toContain("<form");
    await settleRequest(request.id, paidSession(request));
    expect(await html(qs)).toContain("Payment received");
  });

  it("si pagó y mientras tanto pasó la hora, sigue confirmando", async () => {
    at("2027-01-08T19:00:05Z");
    expect(refreshOf(await html("?paid=1"))).toBeDefined();
  });

  it("cancelada o vencida: que llame", async () => {
    at("2027-01-08T19:00:00Z");
    const late = await html();
    at(NOW.toISOString());
    setStatus("canceled");
    const canceled = await html("?paid=1");
    for (const page of [late, canceled]) {
      expect(page).toContain(PHONE);
      expect(page).not.toContain("<form");
      expect(refreshOf(page)).toBeUndefined();
    }
    expect(canceled).toContain("cancelado");
  });

  it("código malo o desconocido: 404", async () => {
    for (const code of ["nope", "AbCdEfGh", "<script>"]) {
      const res = await get("", code);
      expect(res.status).toBe(404);
      expectPrivate(res);
      expect(await res.text()).toContain(PHONE);
    }
  });

  it("nunca llama a Stripe, ni con una sesión abierta", async () => {
    await pay();
    vi.clearAllMocks();
    await html();
    await html("?paid=1");
    await settleRequest(request.id, paidSession(request));
    await html();
    setStatus("canceled");
    await html();
    for (const call of [stripe.create, stripe.retrieve, stripe.expire]) expect(call).not.toHaveBeenCalled();
  });
});

describe("POST /p/[code]/pay", () => {
  it("dos a la vez van a la misma sesión, y un tercero también", async () => {
    const all = [...await Promise.all([pay(), pay()]), await pay()];
    for (const res of all) {
      expect(res.status).toBe(303);
      expect(res.headers.get("location")).toBe("https://checkout.stripe.test/cs_1");
      expectPrivate(res);
    }
    expect(stripe.sessions.size).toBe(1);
  });

  it("ya pagada: de vuelta a la página", async () => {
    await pay();
    stripe.pay("cs_1");
    const res = await pay("?lang=en");
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe(`/p/${request.code}?lang=en`);
    expect(await html()).toContain("Pago recibido");
  });

  it("pasada la hora: sin cobro, y la página dice que llame", async () => {
    at("2027-01-08T19:00:00Z");
    const res = await pay();
    expect(res.headers.get("location")).toBe(`/p/${request.code}`);
    expect(stripe.create).not.toHaveBeenCalled();
  });

  it("todas las cantidades llevan centavos, también las redondas", async () => {
    const totals = { ...request.totals, deliveryCents: 2_500, totalCents: 120_000 };
    getDb().prepare("UPDATE partner_requests SET totals_json = ? WHERE id = ?").run(JSON.stringify(totals), request.id);
    for (const lang of ["es", "en"]) {
      const page = await html(`?lang=${lang}`);
      expect(page).toContain("$25.00");
      expect(page).toContain("$1,200.00");
      const amounts = page.match(/\$\d[\d,.]*/g)!;
      expect(amounts.length).toBeGreaterThanOrEqual(6);
      for (const amount of amounts) expect(amount).toMatch(/\.\d{2}$/);
    }
  });

  it("la funeraria en pausa: la página y el cobro siguen", async () => {
    setPartnerStatus(request.homeId, "paused", "2027-01-05");
    expect(await html()).toContain("<form");
    expect((await pay()).headers.get("location")).toContain("checkout.stripe.test");
  });

  it("si Stripe falla, lo dice y deja intentar otra vez", async () => {
    stripe.create.mockRejectedValueOnce(new Error("down"));
    const res = await pay("?lang=en");
    expect(res.status).toBe(409);
    expectPrivate(res);
    const page = await res.text();
    expect(page).toContain('role="alert"');
    expect(page).toContain(`action="/p/${request.code}/pay?lang=en"`);
    expect(page).toContain(PHONE);
  });

  it("si Stripe falla y mientras tanto quedó cancelada o pagada, sale esa página", async () => {
    await pay();
    stripe.retrieve.mockImplementationOnce(async () => { setStatus("canceled"); throw new Error("down"); });
    const canceled = await pay();
    expect(canceled.status).toBe(200);
    const page = await canceled.text();
    expect(page).toContain("cancelado");
    expect(page).not.toContain("<form");

    setStatus("waiting");
    stripe.retrieve.mockImplementationOnce(async () => {
      await settleRequest(request.id, paidSession(request));
      throw new Error("down");
    });
    expect(await (await pay()).text()).toContain("Pago recibido");
  });

  it("cobrada pero sin poder guardar la orden: que no pague otra vez", async () => {
    await pay();
    stripe.pay("cs_1");
    getDb().exec("CREATE TRIGGER broken BEFORE INSERT ON orders BEGIN SELECT RAISE(ABORT, 'broken'); END");
    const res = await pay();
    expect(res.status).toBe(409);
    expectPrivate(res);
    const page = await res.text();
    expect(page).toContain("no pague otra vez");
    expect(page).toContain(`href="/p/${request.code}?paid=1&amp;n=12&amp;lang=en"`);
    expect(page).toContain(PHONE);
    expect(page).not.toContain("<form");
  });

  it("código desconocido: 404", async () => {
    expect((await pay("", "AbCdEfGh")).status).toBe(404);
    expect((await pay("", "nope")).status).toBe(404);
  });
});
