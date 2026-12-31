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

import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { setPartnerStatus } from "@/lib/funeral-partners";
import { UnconfirmedPayment, cancelRequest, closeCheckout, openCheckout } from "@/lib/partner-request-checkout";
import { settleRequest } from "@/lib/partner-request-paid";
import { getRequest, type PartnerRequest } from "@/lib/partner-requests";
import { fakeStripe, stripeError } from "../helpers/fake-stripe";
import { at } from "../helpers/funeral-sales";
import { NOW, PAYER, paidSession, sentRequest } from "../helpers/partner-request";

const FILES = ["orders", "print"].map((f) => path.join(os.tmpdir(), `diva-test-request-checkout-${f}-${process.pid}.json`));
const stripe = fakeStripe();
Object.assign(mocks.sessions, { create: stripe.create, retrieve: stripe.retrieve, expire: stripe.expire });

let request: PartnerRequest;
let log: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("ORDER_STORAGE_FILE", FILES[0]);
  vi.stubEnv("PRINT_QUEUE_FILE", FILES[1]);
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://shop.test");
  vi.stubEnv("TWILIO_SMS_ENABLED", "true");
  vi.stubEnv("TWILIO_DRY_RUN", "false");
  vi.useFakeTimers({ toFake: ["Date"] });
  at(NOW.toISOString());
  vi.spyOn(console, "log").mockImplementation(() => {});
  log = vi.spyOn(console, "error").mockImplementation(() => {});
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

const urlOf = (id: string) => ({ kind: "pay", url: `https://checkout.stripe.test/${id}` });
const seconds = (iso: string) => Date.parse(iso) / 1000;
const keys = () => stripe.create.mock.calls.map(([, o]) => o.idempotencyKey);
const expiries = () => stripe.create.mock.calls.map(([p]) => (p as unknown as { expires_at: number }).expires_at);
const count = (table: string) => (getDb().prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
const saved = () => getDb()
  .prepare("SELECT status, stripe_session_id, stripe_expires_at, stripe_attempt, canceled_by FROM partner_requests WHERE id = ?")
  .get(request.id) as Record<string, unknown>;

/** Holds one Stripe call until `go`, and says when it was reached. */
function gate() {
  let go!: () => void;
  let reached!: () => void;
  const until = new Promise<void>((r) => { go = r; });
  const arrived = new Promise<void>((r) => { reached = r; });
  return { go, arrived, wait: () => { reached(); return until; } };
}

describe("openCheckout", () => {
  it("un renglón con el total enviado, solo tarjeta, y la solicitud en los dos metadata", async () => {
    expect(await openCheckout(request.id)).toEqual(urlOf("cs_1"));
    const metadata = { kind: "partner_request", requestId: request.id };
    const [params] = stripe.create.mock.calls[0];
    expect(params).toEqual({
      mode: "payment",
      payment_method_types: ["card"],
      line_items: [{
        price_data: {
          currency: "usd", unit_amount: request.totals.totalCents, product_data: { name: "Maky The Diva Flowers" },
        },
        quantity: 1,
      }],
      metadata,
      payment_intent_data: { metadata },
      locale: "es",
      expires_at: seconds("2027-01-06T14:59:00Z"),
      success_url: `https://shop.test/p/${request.code}?paid=1`,
      cancel_url: `https://shop.test/p/${request.code}`,
    });
    expect(JSON.stringify(params)).not.toContain(request.orderId);
  });

  it("dos toques a la vez son la misma sesión, y un tercero no crea otra", async () => {
    const both = await Promise.all([openCheckout(request.id), openCheckout(request.id)]);
    expect(both).toEqual([urlOf("cs_1"), urlOf("cs_1")]);
    expect(stripe.create.mock.calls[1]).toEqual(stripe.create.mock.calls[0]);
    expect(keys()).toEqual([`${request.id}:1`, `${request.id}:1`]);
    at("2027-01-05T15:05:00Z");
    expect(await openCheckout(request.id)).toEqual(urlOf("cs_1"));
    expect(stripe.create).toHaveBeenCalledTimes(2);
  });

  it("mientras Stripe crea la sesión, el segundo toque la espera sin soltar el intento", async () => {
    const slow = gate();
    stripe.holdNext(slow.wait);
    const first = openCheckout(request.id);
    await slow.arrived;
    const second = openCheckout(request.id);
    await vi.waitFor(() => expect(stripe.create).toHaveBeenCalledTimes(2));
    await new Promise((done) => setTimeout(done, 50));
    expect(saved()).toMatchObject({ stripe_attempt: 1, stripe_expires_at: expiries()[0] });
    slow.go();
    expect(await Promise.all([first, second])).toEqual([urlOf("cs_1"), urlOf("cs_1")]);
    expect(stripe.sessions.size).toBe(1);
  });

  it("si el toque que esperaba falla, el segundo abre un intento nuevo", async () => {
    const slow = gate();
    stripe.holdNext(async () => { await slow.wait(); throw stripeError("api_error"); });
    const first = openCheckout(request.id);
    await slow.arrived;
    const second = openCheckout(request.id);
    await vi.waitFor(() => expect(stripe.create).toHaveBeenCalledTimes(2));
    slow.go();
    await expect(first).rejects.toMatchObject({ code: "stripe_unavailable" });
    expect(await second).toEqual(urlOf("cs_1"));
    expect(saved().stripe_attempt).toBe(2);
  });

  it("si cancelan mientras espera a otro toque, los dos quedan cerrados", async () => {
    const slow = gate();
    stripe.holdNext(slow.wait);
    const first = openCheckout(request.id);
    await slow.arrived;
    const second = openCheckout(request.id);
    await vi.waitFor(() => expect(stripe.create).toHaveBeenCalledTimes(2));
    await cancelRequest(request.id, "director");
    expect(await second).toEqual({ kind: "closed" });
    slow.go();
    expect(await first).toEqual({ kind: "closed" });
    expect(stripe.open()).toEqual([]);
  });

  it("la espera tiene límite, y el intento sigue vivo para el próximo toque", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setTimeout"] });
    at(NOW.toISOString());
    const slow = gate();
    stripe.holdNext(slow.wait);
    const first = openCheckout(request.id);
    await slow.arrived;
    const second = expect(openCheckout(request.id)).rejects.toMatchObject({ code: "stripe_unavailable" });
    await vi.advanceTimersByTimeAsync(20_000);
    await second;
    expect(saved()).toMatchObject({ stripe_attempt: 1, stripe_expires_at: expiries()[0] });
    slow.go();
    expect(await first).toEqual(urlOf("cs_1"));
  });

  it("cada llamada a Stripe lleva 15 segundos y un solo reintento", async () => {
    await openCheckout(request.id);
    await cancelRequest(request.id, "director");
    for (const { mock } of [stripe.create, stripe.retrieve, stripe.expire]) {
      expect(mock.calls).toHaveLength(1);
      expect((mock.calls[0] as unknown[]).at(-1)).toMatchObject({ timeout: 15_000, maxNetworkRetries: 1 });
    }
  });

  it("una sesión que Stripe no conoce no estorba: abre otra", async () => {
    await openCheckout(request.id);
    stripe.forget("cs_1");
    expect(await openCheckout(request.id)).toMatchObject({ kind: "pay" });
    expect(saved().stripe_attempt).toBe(2);
  });

  it.each(["api_error", "ETIMEDOUT", "platform_api_key_expired"])("con %s al consultar no abre otra", async (code) => {
    await openCheckout(request.id);
    stripe.retrieve.mockRejectedValueOnce(stripeError(code));
    await expect(openCheckout(request.id)).rejects.toMatchObject({ code: "stripe_unavailable" });
    expect(saved()).toMatchObject({ stripe_session_id: "cs_1", stripe_attempt: 1 });
  });

  it("si la orden no se pudo guardar, el error lo distingue", async () => {
    await openCheckout(request.id);
    stripe.pay("cs_1");
    getDb().exec("CREATE TRIGGER broken BEFORE INSERT ON orders BEGIN SELECT RAISE(ABORT, 'broken'); END");
    await expect(openCheckout(request.id)).rejects.toBeInstanceOf(UnconfirmedPayment);
    await expect(cancelRequest(request.id, "director")).rejects.toMatchObject({ code: "stripe_unavailable" });
    expect(saved().status).toBe("waiting");
  });

  it("vencida la sesión, crea la del intento siguiente", async () => {
    await openCheckout(request.id);
    await stripe.real.expire("cs_1");
    at("2027-01-06T16:00:00Z");
    expect(await openCheckout(request.id)).toEqual(urlOf("cs_2"));
    expect(keys()).toEqual([`${request.id}:1`, `${request.id}:2`]);
    expect(saved()).toMatchObject({ stripe_session_id: "cs_2", stripe_attempt: 2 });
  });

  it("la sesión ya pagada se convierte en orden y no se crea otra", async () => {
    await openCheckout(request.id);
    stripe.pay("cs_1");
    expect(await openCheckout(request.id)).toEqual({ kind: "paid" });
    expect(await openCheckout(request.id)).toEqual({ kind: "paid" });
    expect(stripe.create).toHaveBeenCalledTimes(1);
    expect([count("orders"), count("print_jobs")]).toEqual([1, 1]);
  });

  it("el aviso de Stripe y el botón a la vez: una orden y una impresión", async () => {
    await openCheckout(request.id);
    stripe.pay("cs_1");
    const [step] = await Promise.all([
      openCheckout(request.id),
      settleRequest(request.id, paidSession(request, { id: "cs_1" })),
      openCheckout(request.id),
    ]);
    expect(step).toEqual({ kind: "paid" });
    expect([count("orders"), count("payments"), count("print_jobs")]).toEqual([1, 1, 1]);
    expect(mocks.notifyOrderPaid).toHaveBeenCalledTimes(1);
    expect(saved().stripe_session_id).toBe("cs_1");
  });

  it("pasada la hora no cobra, ni con una sesión que siga abierta", async () => {
    at("2027-01-08T18:50:00Z");
    await openCheckout(request.id);
    // Stripe asks for 30 minutes at least.
    expect(expiries()).toEqual([seconds("2027-01-08T19:21:00Z")]);
    at("2027-01-08T19:00:00Z");
    expect(await openCheckout(request.id)).toEqual({ kind: "closed" });
    expect(stripe.create).toHaveBeenCalledTimes(1);
  });

  it("vence a la hora de la entrega cuando faltan menos de 24 horas", async () => {
    at("2027-01-08T15:00:00Z");
    await openCheckout(request.id);
    expect(expiries()).toEqual([seconds("2027-01-08T19:00:00Z")]);
  });

  it("pagada justo antes de la hora y sin aviso todavía: el botón la completa", async () => {
    at("2027-01-08T18:50:00Z");
    await openCheckout(request.id);
    stripe.pay("cs_1");
    at("2027-01-08T19:05:00Z");
    expect(await openCheckout(request.id)).toEqual({ kind: "paid" });
    expect(count("orders")).toBe(1);
  });

  it("con el convenio pausado o terminado, lo enviado se puede pagar", async () => {
    setPartnerStatus(request.homeId, "paused", "2027-01-05");
    expect(await openCheckout(request.id)).toEqual(urlOf("cs_1"));
  });

  it("si Stripe falla, el siguiente intento es nuevo", async () => {
    stripe.create.mockRejectedValueOnce(Object.assign(new Error(`bad url /p/${request.code}`), { code: "api_error" }));
    await expect(openCheckout(request.id)).rejects.toMatchObject({ code: "stripe_unavailable" });
    expect(saved()).toMatchObject({ stripe_session_id: null, stripe_expires_at: null });
    at("2027-01-05T15:10:00Z");
    expect(await openCheckout(request.id)).toEqual(urlOf("cs_1"));
    expect(keys()).toEqual([`${request.id}:1`, `${request.id}:2`]);

    const lines = log.mock.calls.flat().join(" ");
    expect(lines).toContain("api_error");
    for (const secret of [request.code, PAYER, "Pablo", "Rosa"]) expect(lines).not.toContain(secret);
  });

  it("dos toques y uno falla después: el que falló recibe la sesión del otro", async () => {
    const late = gate();
    stripe.create.mockImplementationOnce(async () => { await late.wait(); throw new Error("down"); });
    const failing = openCheckout(request.id);
    await late.arrived;
    expect(await openCheckout(request.id)).toEqual(urlOf("cs_1"));
    late.go();
    expect(await failing).toEqual(urlOf("cs_1"));
    expect(saved()).toMatchObject({ stripe_session_id: "cs_1", stripe_attempt: 1, stripe_expires_at: expiries()[0] });
  });

  it("dos toques y uno falla antes: la sesión del otro queda guardada con su vencimiento", async () => {
    const slow = gate();
    stripe.create.mockImplementationOnce(async (...args) => { await slow.wait(); return stripe.real.create(...args); });
    const first = openCheckout(request.id);
    await slow.arrived;
    stripe.create.mockRejectedValueOnce(new Error("down"));
    await expect(openCheckout(request.id)).rejects.toMatchObject({ code: "stripe_unavailable" });
    slow.go();
    expect(await first).toEqual(urlOf("cs_1"));
    expect(saved()).toMatchObject({ stripe_session_id: "cs_1", stripe_expires_at: expiries()[0] });
  });

  it("si otro intento ocupó su lugar, la sesión que sobra se cierra", async () => {
    const slow = gate();
    stripe.create.mockImplementationOnce(async (...args) => { await slow.wait(); return stripe.real.create(...args); });
    const first = openCheckout(request.id);
    await slow.arrived;
    stripe.create.mockRejectedValueOnce(new Error("down"));
    await expect(openCheckout(request.id)).rejects.toMatchObject({ code: "stripe_unavailable" });
    expect(await openCheckout(request.id)).toEqual(urlOf("cs_1"));
    slow.go();
    expect(await first).toEqual(urlOf("cs_1"));
    expect(stripe.open()).toEqual(["cs_1"]);
    expect(stripe.sessions.size).toBe(2);
  });

  it("si no puede cerrar la que sobra, queda en el registro con su código", async () => {
    const slow = gate();
    stripe.holdNext(slow.wait);
    const opening = openCheckout(request.id);
    await slow.arrived;
    await cancelRequest(request.id, "director");
    stripe.expire.mockRejectedValueOnce(stripeError("rate_limit"));
    slow.go();
    expect(await opening).toEqual({ kind: "closed" });
    const line = log.mock.calls.flat().map(String).find((l: string) => l.includes("rate_limit"));
    expect(JSON.parse(line!)).toMatchObject({ requestId: request.id, error: "rate_limit" });
  });

  it("no toca la sesión guardada de una pagada", async () => {
    const slow = gate();
    stripe.create.mockImplementationOnce(async (...args) => { await slow.wait(); return stripe.real.create(...args); });
    const opening = openCheckout(request.id);
    await slow.arrived;
    await settleRequest(request.id, paidSession(request, { id: "cs_paid" }));
    slow.go();
    expect(await opening).toEqual({ kind: "paid" });
    expect(saved()).toMatchObject({ status: "paid", stripe_session_id: "cs_paid" });
    expect(stripe.open()).toEqual([]);
  });

  it("una solicitud que no existe", async () => {
    await expect(openCheckout("nada")).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("cancelar", () => {
  it("cierra la sesión en Stripe antes de marcar", async () => {
    await openCheckout(request.id);
    stripe.expire.mockImplementationOnce(async (id) => {
      expect(saved().status).toBe("waiting");
      return stripe.real.expire(id);
    });
    expect(await cancelRequest(request.id, "director")).toBe("canceled");
    expect(stripe.open()).toEqual([]);
    expect(saved()).toMatchObject({ status: "canceled", canceled_by: "director" });
    expect(await openCheckout(request.id)).toEqual({ kind: "closed" });
    expect(await cancelRequest(request.id, "otra persona")).toBe("canceled");
    expect(saved().canceled_by).toBe("director");
  });

  it("sin cobro abierto no llama a Stripe", async () => {
    expect(await cancelRequest(request.id, "director")).toBe("canceled");
    expect(stripe.retrieve).not.toHaveBeenCalled();
    expect(stripe.expire).not.toHaveBeenCalled();
  });

  it("si la familia ya pagó, queda pagada y con su orden", async () => {
    await openCheckout(request.id);
    stripe.pay("cs_1");
    expect(await cancelRequest(request.id, "director")).toBe("paid");
    expect(getRequest(request.id)?.state).toBe("paid");
    expect(count("orders")).toBe(1);
    expect(await cancelRequest(request.id, "director")).toBe("paid");
  });

  it("si paga entre la consulta y el cierre, queda pagada", async () => {
    await openCheckout(request.id);
    stripe.expire.mockImplementationOnce(async (id) => { stripe.pay(id); return stripe.real.expire(id); });
    expect(await cancelRequest(request.id, "director")).toBe("paid");
    expect(getRequest(request.id)?.state).toBe("paid");
  });

  it("si Stripe no responde, sigue en espera", async () => {
    await openCheckout(request.id);
    stripe.retrieve.mockRejectedValueOnce(new Error("down"));
    await expect(cancelRequest(request.id, "director")).rejects.toMatchObject({ code: "stripe_unavailable" });
    stripe.expire.mockRejectedValueOnce(new Error("down"));
    await expect(cancelRequest(request.id, "director")).rejects.toMatchObject({ code: "stripe_unavailable" });
    expect(getRequest(request.id)?.state).toBe("waiting");
  });

  it("una sesión que Stripe no conoce no impide cancelar", async () => {
    await openCheckout(request.id);
    stripe.forget("cs_1");
    expect(await cancelRequest(request.id, "director")).toBe("canceled");
  });

  it("si la familia abre otra sesión mientras se cierra la primera, también la cierra", async () => {
    await openCheckout(request.id);
    stripe.expire.mockImplementationOnce(async (id) => {
      const closed = await stripe.real.expire(id);
      expect(await openCheckout(request.id)).toEqual(urlOf("cs_2"));
      return closed;
    });
    expect(await cancelRequest(request.id, "director")).toBe("canceled");
    expect(stripe.sessions.size).toBe(2);
    expect(stripe.open()).toEqual([]);
  });

  it("si cancela mientras Stripe crea la sesión, la familia no recibe un cobro", async () => {
    const slow = gate();
    stripe.create.mockImplementationOnce(async (...args) => { await slow.wait(); return stripe.real.create(...args); });
    const opening = openCheckout(request.id);
    await slow.arrived;
    expect(await cancelRequest(request.id, "director")).toBe("canceled");
    slow.go();
    expect(await opening).toEqual({ kind: "closed" });
    expect(stripe.open()).toEqual([]);
    expect(saved().status).toBe("canceled");
  });

  it("closeCheckout solo cierra el cobro", async () => {
    expect(await closeCheckout(request.id)).toBe("closed");
    await openCheckout(request.id);
    expect(await closeCheckout(request.id)).toBe("closed");
    expect(getRequest(request.id)?.state).toBe("waiting");
    expect(await openCheckout(request.id)).toEqual(urlOf("cs_2"));
    stripe.pay("cs_2");
    expect(await closeCheckout(request.id)).toBe("paid");
  });

  it("una vencida se puede cancelar; una que no existe, no", async () => {
    at("2027-01-09T15:00:00Z");
    expect(await cancelRequest(request.id, "director")).toBe("canceled");
    await expect(cancelRequest("nada", "director")).rejects.toMatchObject({ code: "not_found" });
  });
});
