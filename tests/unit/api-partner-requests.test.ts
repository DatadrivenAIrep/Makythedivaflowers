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

import { GET as catalogGet } from "@/app/api/partners/[slug]/catalog/route";
import { POST as cancelPost } from "@/app/api/partners/[slug]/requests/[code]/cancel/route";
import { POST as resendPost } from "@/app/api/partners/[slug]/requests/[code]/resend/route";
import { GET as listGet, POST as createPost } from "@/app/api/partners/[slug]/requests/route";
import { PRODUCTS } from "@/data/products";
import { SMALLER_SYMPATHY_SLUGS, SYMPATHY_PRODUCT_SLUGS } from "@/data/sympathy-pieces";
import { updateCustomer, upsertOnOrder } from "@/lib/customer-storage";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { setPartnerStatus } from "@/lib/funeral-partners";
import { PARTNER_SESSION_COOKIE, signPartnerSession } from "@/lib/partner-auth";
import { addPerson, personFor, removePerson } from "@/lib/partner-people";
import { openCheckout } from "@/lib/partner-request-checkout";
import { settleRequest } from "@/lib/partner-request-paid";
import type { CatalogItem, PortalRequest } from "@/lib/partner-request-view";
import { getRequestByCode, priceRequest } from "@/lib/partner-requests";
import { setImageOverride } from "@/lib/product-images";
import { setPriceOverride } from "@/lib/product-prices";
import { __resetRateLimitForTests } from "@/lib/rate-limit";
import { fakeStripe } from "../helpers/fake-stripe";
import { MINEOLA, ROSLYN, at, partner } from "../helpers/funeral-sales";
import { HEART, NOW, PAYER, paidSession, seenTotal } from "../helpers/partner-request";

const FILES = ["orders", "print"].map((f) => path.join(os.tmpdir(), `diva-test-api-requests-${f}-${process.pid}.json`));
const A = "roslyn-heights-funeral-home";
const B = "otra-funeraria";
const PHONE_A = "5165550101";
const PHONE_A2 = "5165550103";
const PHONE_B = "5165550102";
const stripe = fakeStripe();
Object.assign(mocks.sessions, { create: stripe.create, retrieve: stripe.retrieve, expire: stripe.expire });
let h: string;
let other: string;
let personA: string;

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("ORDER_STORAGE_FILE", FILES[0]);
  vi.stubEnv("PRINT_QUEUE_FILE", FILES[1]);
  vi.stubEnv("INTAKE_SESSION_SECRET", "test-secret-test-secret-test-secret");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://makythedivaflowers.com");
  vi.stubEnv("TWILIO_SMS_ENABLED", "true");
  vi.stubEnv("TWILIO_DRY_RUN", "false");
  vi.useFakeTimers({ toFake: ["Date"] });
  at(NOW.toISOString());
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.sendSms.mockReset().mockResolvedValue({ sid: "SM1" });
  mocks.notifyOrderPaid.mockReset().mockResolvedValue(undefined);
  stripe.reset();
  __resetRateLimitForTests();
  runMigrations();
  h = partner("Roslyn Heights Funeral Home");
  other = partner("Otra Funeraria", MINEOLA);
  personA = addPerson(h, { name: "Directora A", phone: PHONE_A, locale: "en" }).id;
  addPerson(h, { name: "Directora Dos", phone: PHONE_A2, locale: "en" });
  addPerson(other, { name: "Director B", phone: PHONE_B, locale: "es" });
  at(new Date(NOW.getTime() + 1000).toISOString());
});
afterEach(() => {
  closeDb();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  for (const f of FILES) fs.rmSync(f, { force: true });
});

const input = (over: Record<string, unknown> = {}) => {
  const body = {
    clientKey: crypto.randomUUID(), lines: [HEART], recipientName: "Rosa Ejemplo", address: ROSLYN,
    date: "2027-01-08", time: "14:00", cardMessage: "Con cariño", payerName: "Pablo Ejemplo", payerPhone: PAYER,
    payerLocale: "es", consent: true, ...over,
  };
  return { ...seenTotal(body), ...body };
};

type Handler = (req: Request, ctx: { params: Promise<never> }) => Promise<Response>;
type Options = { phone?: string | null; slug?: string; body?: string; type?: string };

async function call(handler: unknown, method: string, code = "", o: Options = {}) {
  const phone = o.phone === undefined ? PHONE_A : o.phone;
  const headers: Record<string, string> = {};
  if (phone) headers.cookie = `${PARTNER_SESSION_COOKIE}=${signPartnerSession(phone)}`;
  if (o.body !== undefined) headers["content-type"] = o.type ?? "application/json";
  const slug = o.slug ?? A;
  const req = new Request(`http://localhost/api/partners/${slug}/requests/${code}/x`, { method, headers, body: o.body });
  const res = await (handler as Handler)(req, { params: Promise.resolve({ slug, code }) as Promise<never> });
  expect(res.headers.get("cache-control")).toBe("private, no-store");
  const text = await res.text();
  return { status: res.status, text, json: JSON.parse(text) };
}
const post = (body: unknown, o: Options = {}) => call(createPost, "POST", "", { body: JSON.stringify(body), ...o });
const list = (o: Options = {}) => call(listGet, "GET", "", o);
const resend = (code: string, o: Options = {}) => call(resendPost, "POST", code, o);
const cancel = (code: string, o: Options = {}) => call(cancelPost, "POST", code, o);
const catalog = (o: Options = {}) => call(catalogGet, "GET", "", o);
const create = async (over: Record<string, unknown> = {}, o: Options = {}): Promise<PortalRequest> => {
  const res = await post(input(over), o);
  expect(res.status).toBe(201);
  return res.json.request;
};
const count = (table: string) => (getDb().prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
const minutes = (n: number) => at(new Date(NOW.getTime() + 1000 + n * 60_000).toISOString());
const optOut = () => {
  const c = upsertOnOrder({ name: "Pablo Ejemplo", phone: PAYER, orderAt: NOW.toISOString() });
  updateCustomer(c.id, { messagingChannel: "none" });
};
const refused = (status: number, error: string) => ({ status, json: { error } });

describe("la puerta", () => {
  const everything = (o: Options) => [
    list(o), post(input(), o), post({ quote: true, lines: [HEART], zip: "11577" }, o),
    resend("nada", o), cancel("nada", o), catalog(o),
  ];

  it("401 sin sesión y 404 con una funeraria ajena", async () => {
    for (const res of await Promise.all(everything({ phone: null }))) expect(res).toMatchObject(refused(401, "signed_out"));
    for (const res of await Promise.all(everything({ slug: B }))) expect(res).toMatchObject(refused(404, "not_found"));
    expect(count("partner_requests")).toBe(0);
  });

  it("la persona quitada queda fuera en la siguiente llamada", async () => {
    const { code } = await create();
    minutes(5);
    const cookiePhone = { phone: PHONE_A };
    removePerson(h, personA);
    for (const res of await Promise.all([...everything(cookiePhone), resend(code), cancel(code)])) {
      expect(res).toMatchObject(refused(401, "signed_out"));
    }
    expect(getRequestByCode(code)?.state).toBe("waiting");
    expect(mocks.sendSms).toHaveBeenCalledTimes(1);
  });

  it("personFor: solo quien tiene acceso hoy a esa funeraria", () => {
    expect(personFor(h, `+1${PHONE_A}`)?.id).toBe(personA);
    expect(personFor(other, PHONE_A)).toBeNull();
    expect(personFor(h, "123")).toBeNull();
    removePerson(h, personA);
    expect(personFor(h, PHONE_A)).toBeNull();
  });
});

describe("alta", () => {
  it("crea, manda el SMS y devuelve lo que la pantalla necesita, sin ids", async () => {
    const res = await post(input({ personId: "otra", homeId: other, lines: [{ ...HEART, priceCents: 1 }] }));
    expect(res.status).toBe(201);
    const saved = getRequestByCode(res.json.request.code)!;
    expect(res.json).toEqual({
      request: {
        code: saved.code,
        titles: saved.titles.map(({ en, es, qty }) => ({ en, es, qty })),
        totalCents: priceRequest([HEART], "11577").totals.totalCents,
        recipientName: "Rosa Ejemplo", dueDate: "2027-01-08", dueTime: "14:00",
        payerName: "Pablo Ejemplo", payerPhone: PAYER, state: "waiting",
        send: { outcome: "sent", resendsLeft: 3, canResendAt: new Date(NOW.getTime() + 121_000).toISOString() },
        payUrl: `https://makythedivaflowers.com/p/${saved.code}`,
        sentAt: new Date().toISOString(), sentBy: "Directora A",
        repeat: {
          lines: [HEART], recipientName: "Rosa Ejemplo", address: ROSLYN, cardMessage: "Con cariño",
          payerLocale: "es", payerName: "Pablo Ejemplo", payerPhone: PAYER,
        },
      },
    });
    expect(saved).toMatchObject({ homeId: h, personId: personA });
    expect(mocks.sendSms).toHaveBeenCalledTimes(1);
    expect(mocks.sendSms.mock.calls[0][0]).toBe(PAYER);
  });

  it("SMS bloqueado, fallido o apagado: queda creada, lo dice y da el link", async () => {
    mocks.sendSms.mockRejectedValueOnce(Object.assign(new Error("no"), { status: 400, code: 21211 }));
    expect(await create()).toMatchObject({ send: { outcome: "failed" }, payUrl: expect.stringContaining("/p/") });
    vi.stubEnv("TWILIO_SMS_ENABLED", "false");
    expect(await create()).toMatchObject({ send: { outcome: "not_sent" }, payUrl: expect.stringContaining("/p/") });
    vi.stubEnv("TWILIO_SMS_ENABLED", "true");
    optOut();
    expect(await create()).toMatchObject({
      state: "waiting", send: { outcome: "blocked" }, payUrl: expect.stringContaining("/p/"),
    });
    expect(count("partner_requests")).toBe(3);
  });

  it("si el envío revienta después de crearla, igual responde 201 con la solicitud", async () => {
    getDb().exec("CREATE TRIGGER sin_envios BEFORE INSERT ON partner_request_sends BEGIN SELECT RAISE(ABORT, 'lleno'); END");
    const request = await create();
    expect(request).toMatchObject({ state: "waiting", send: { outcome: "not_sent" } });
    const logged = JSON.stringify(vi.mocked(console.error).mock.calls);
    expect(logged).toContain("partner_request_send_failed");
    for (const secret of [PAYER, PHONE_A, "Pablo", "Rosa", request.code]) expect(logged).not.toContain(secret);
  });

  it("la misma clientKey da 200 con la original y un solo SMS, también a la vez", async () => {
    const body = input();
    const [first, second] = await Promise.all([post(body), post(body)]);
    expect([first.status, second.status]).toEqual([201, 200]);
    const third = await post({ ...body, recipientName: "Otra Persona" });
    expect(third.status).toBe(200);
    expect(third.json).toEqual(first.json);
    expect(second.json.request.code).toBe(first.json.request.code);
    expect(mocks.sendSms).toHaveBeenCalledTimes(1);
    expect(count("partner_requests")).toBe(1);
  });

  it.each([
    ["not_active", {}, () => setPartnerStatus(h, "paused", "2027-01-05")],
    ["zip_not_in_zone", { address: { ...ROSLYN, zip: "90210" } }, () => {}],
    ["product_unavailable", { lines: [{ ...HEART, productId: "nada" }] }, () => {}],
    ["past_time", { date: "2027-01-05", time: "09:00" }, () => {}],
    ["phone_invalid", { payerPhone: "555" }, () => {}],
  ])("409 %s", async (code, over, arrange) => {
    arrange();
    expect(await post(input(over))).toMatchObject(refused(409, code));
    expect(count("partner_requests")).toBe(0);
    expect(mocks.sendSms).not.toHaveBeenCalled();
  });

  it("400 con un cuerpo mal hecho o que no es JSON declarado", async () => {
    const good = JSON.stringify(input());
    const answers = [
      await post({}), await post(null), await post(input({ consent: false })), await post(input({ clientKey: "x" })),
      await post(input({ date: "2027-02-30" })), await post({ ...input(), quote: true }),
      await post({ quote: true, lines: [], zip: "11577" }), await post({ quote: true, lines: [HEART], zip: "x" }),
      await post(0, { body: "{" }), await post(0, { body: good, type: "text/plain" }),
      await post(0, { body: good, type: "text/plain; application/json" }),
    ];
    for (const res of answers) expect(res).toMatchObject(refused(400, "invalid_body"));
    expect(count("partner_requests")).toBe(0);
    expect((await post(0, { body: good, type: "application/json; charset=utf-8" })).status).toBe(201);
  });

  it("10 altas por persona cada 15 minutos; solo cuenta lo que crea algo", async () => {
    const first = input();
    await create(first);
    for (let i = 0; i < 12; i++) {
      await post({});
      await post({ quote: true, lines: [HEART], zip: "11577" });
      await post(input({ payerPhone: "555" }));
      expect((await post(first)).status).toBe(200);
    }
    for (let i = 0; i < 9; i++) await create();
    expect(await post(input())).toMatchObject(refused(429, "rate_limited"));
    expect((await post(first)).status).toBe(200);
    expect(count("partner_requests")).toBe(10);
    expect(mocks.sendSms).toHaveBeenCalledTimes(10);
    await create({}, { phone: PHONE_A2 });
    minutes(15);
    await create();
  });
});

describe("el total que vio el director", () => {
  it("si ya no es el de hoy, 409: no crea nada ni escribe a la familia; con el nuevo, sí", async () => {
    const body = input();
    setPriceOverride(HEART.productId, HEART.variantId, 77_700);
    expect(await post(body)).toMatchObject(refused(409, "price_changed"));
    expect(count("partner_requests")).toBe(0);
    expect(mocks.sendSms).not.toHaveBeenCalled();
    const { totalCents } = (await post({ quote: true, lines: [HEART], zip: "11577" })).json;
    const res = await post({ ...body, expectedTotalCents: totalCents });
    expect(res.status).toBe(201);
    expect(res.json.request.totalCents).toBe(totalCents);
  });

  it("una clientKey conocida da la original aunque el precio haya cambiado", async () => {
    const body = input();
    const first = await post(body);
    setPriceOverride(HEART.productId, HEART.variantId, 77_700);
    const again = await post(body);
    expect(again.status).toBe(200);
    expect(again.json).toEqual(first.json);
    expect(mocks.sendSms).toHaveBeenCalledTimes(1);
  });

  it("es obligatorio", async () => {
    for (const expectedTotalCents of [undefined, null, "100", 1.5]) {
      expect(await post({ ...input(), expectedTotalCents })).toMatchObject(refused(400, "invalid_body"));
    }
  });
});

describe("un cuerpo con `quote`", () => {
  it("nunca crea: lo que no sea `true` es un 400", async () => {
    for (const quote of [false, null, "true", 1, {}]) {
      expect(await post({ ...input(), quote })).toMatchObject(refused(400, "invalid_body"));
    }
    expect(count("partner_requests")).toBe(0);
    expect(mocks.sendSms).not.toHaveBeenCalled();
  });
});

describe("cotizar", () => {
  it("los mismos totales que el alta, sin dejar ninguna fila", async () => {
    setPriceOverride(HEART.productId, HEART.variantId, 77_700);
    const quote = await post({ quote: true, lines: [HEART], zip: "11577" });
    expect(quote.status).toBe(200);
    expect(quote.json.subtotalCents).toBe(77_700);
    expect(count("partner_requests")).toBe(0);
    expect(mocks.sendSms).not.toHaveBeenCalled();
    const { code } = await create();
    expect(quote.json).toEqual(getRequestByCode(code)!.totals);
  });

  it("dice por qué no se puede", async () => {
    expect(await post({ quote: true, lines: [HEART], zip: "90210" })).toMatchObject(refused(409, "zip_not_in_zone"));
    expect(await post({ quote: true, lines: [{ ...HEART, variantId: "x" }], zip: "11577" }))
      .toMatchObject(refused(409, "product_unavailable"));
    setPartnerStatus(h, "paused", "2027-01-05");
    expect(await post({ quote: true, lines: [HEART], zip: "11577" })).toMatchObject(refused(409, "not_active"));
  });
});

describe("lista", () => {
  it("las de la casa, de la más nueva a la más vieja, sin las pagadas y sin ids", async () => {
    const paid = await create();
    minutes(1);
    const canceled = await create();
    minutes(2);
    const waiting = await create({ cardMessage: undefined }, { phone: PHONE_A2 });
    await create({}, { slug: B, phone: PHONE_B });
    await cancel(canceled.code);
    const inDb = getRequestByCode(paid.code)!;
    await openCheckout(inDb.id);
    await settleRequest(inDb.id, paidSession(inDb));

    const res = await list();
    expect(res.status).toBe(200);
    expect(res.json.requests.map((r: PortalRequest) => [r.code, r.state, r.sentBy])).toEqual([
      [waiting.code, "waiting", "Directora Dos"], [canceled.code, "canceled", "Directora A"],
    ]);
    expect(res.json.requests[0].repeat.cardMessage).toBe("");
    expect(res.json.requests[1].payUrl).toBeNull();
    const rows = getDb().prepare("SELECT id, order_id FROM partner_requests").all() as { id: string; order_id: string }[];
    for (const secret of ["orderId", "requestId", "cs_", "pi_", "pablo@example.com", h, personA, ...rows.flatMap((r) => [r.id, r.order_id])]) {
      expect(res.text).not.toContain(secret);
    }
  });

  it("pasada la hora de entrega ya no da el link; y quien la envió sigue con su nombre aunque ya no esté", async () => {
    const { code } = await create();
    at("2027-01-08T18:59:59.000Z");
    expect((await list()).json.requests[0].payUrl).toContain(code);
    removePerson(h, personA);
    at("2027-01-08T19:00:00.000Z");
    const [request] = (await list({ phone: PHONE_A2 })).json.requests;
    expect(request).toMatchObject({ state: "expired", payUrl: null, sentBy: "Directora A" });
  });
});

describe("reenviar", () => {
  it("manda otro y lo dice; demasiado pronto o sin reenvíos no dice que salió", async () => {
    const { code } = await create();
    const early = await resend(code);
    expect(early.status).toBe(200);
    expect(early.json).toMatchObject({ sent: false, request: { code, send: { outcome: "sent", resendsLeft: 3 } } });
    for (const n of [1, 2, 3]) {
      minutes(n * 2);
      expect((await resend(code, { phone: PHONE_A2 })).json).toMatchObject({ sent: true, request: { send: { outcome: "sent", resendsLeft: 3 - n } } });
    }
    minutes(60);
    expect((await resend(code)).json).toMatchObject({ sent: false, request: { send: { outcome: "sent", resendsLeft: 0 } } });
    expect(mocks.sendSms).toHaveBeenCalledTimes(4);
  });

  it("dos toques a la vez: uno salió y el otro no dice que sí", async () => {
    const { code } = await create();
    minutes(3);
    const answers = await Promise.all([resend(code), resend(code)]);
    expect(answers.map((r) => r.json.sent)).toEqual([true, false]);
    expect(mocks.sendSms).toHaveBeenCalledTimes(2);
  });

  it("sin confirmar cuenta como que pudo salir; fallido, bloqueado o apagado, no", async () => {
    const { code } = await create();
    minutes(3);
    mocks.sendSms.mockRejectedValueOnce(Object.assign(new Error("no"), { status: 400, code: 21211 }));
    expect((await resend(code)).json).toMatchObject({ sent: false, request: { send: { outcome: "failed" } } });
    vi.stubEnv("TWILIO_SMS_ENABLED", "false");
    expect((await resend(code)).json).toMatchObject({ sent: false });
    vi.stubEnv("TWILIO_SMS_ENABLED", "true");
    mocks.sendSms.mockRejectedValueOnce(Object.assign(new Error("no"), { code: "ECONNRESET" }));
    expect((await resend(code)).json).toMatchObject({ sent: true, request: { send: { outcome: "unconfirmed" } } });
    minutes(20);
    optOut();
    expect((await resend(code)).json).toMatchObject({ sent: false, request: { send: { outcome: "blocked" } } });
  });

  it("la de otra funeraria da 404 y no manda nada, igual que una inventada", async () => {
    const theirs = await create({}, { slug: B, phone: PHONE_B });
    minutes(5);
    for (const code of [theirs.code, "nada"]) expect(await resend(code)).toMatchObject(refused(404, "not_found"));
    expect(mocks.sendSms).toHaveBeenCalledTimes(1);
  });

  it("409 en pausa o si ya no espera el pago", async () => {
    const { code } = await create();
    minutes(5);
    setPartnerStatus(h, "paused", "2027-01-05");
    expect(await resend(code)).toMatchObject(refused(409, "not_active"));
    setPartnerStatus(h, "active", "2027-01-05");
    await cancel(code);
    expect(await resend(code)).toMatchObject(refused(409, "not_waiting"));
    expect(mocks.sendSms).toHaveBeenCalledTimes(1);
  });

  it("10 por persona cada 15 minutos, aparte de las altas", async () => {
    const { code } = await create();
    minutes(3);
    mocks.sendSms.mockRejectedValue(Object.assign(new Error("no"), { status: 400, code: 21211 }));
    for (let i = 0; i < 10; i++) expect((await resend(code)).status).toBe(200);
    expect(await resend(code)).toMatchObject(refused(429, "rate_limited"));
    expect(mocks.sendSms).toHaveBeenCalledTimes(11);
    expect((await resend(code, { phone: PHONE_A2 })).status).toBe(200);
    expect((await post(input())).status).toBe(201);
  });
});

describe("cancelar", () => {
  it("la cancela y cierra el cobro abierto, también en pausa o terminada", async () => {
    for (const status of ["active", "paused", "ended"] as const) {
      setPartnerStatus(h, "active", "2027-01-05");
      const { code } = await create();
      await openCheckout(getRequestByCode(code)!.id);
      setPartnerStatus(h, status, "2027-01-05");
      const res = await cancel(code);
      expect(res.status).toBe(200);
      expect(res.json.request).toMatchObject({ code, state: "canceled", payUrl: null });
      expect(stripe.open()).toEqual([]);
    }
    const by = getDb().prepare("SELECT DISTINCT canceled_by FROM partner_requests").all();
    expect(by).toEqual([{ canceled_by: personA }]);
  });

  it("409 si la familia ya pagó", async () => {
    const { code } = await create();
    const { id } = getRequestByCode(code)!;
    await openCheckout(id);
    stripe.pay(stripe.open()[0]);
    const res = await cancel(code);
    expect(res).toMatchObject(refused(409, "already_paid"));
    expect(getRequestByCode(code)?.state).toBe("paid");
    expect(await cancel(code)).toMatchObject(refused(409, "already_paid"));
  });

  it("503 si Stripe no contesta, y sigue en espera", async () => {
    const { code } = await create();
    await openCheckout(getRequestByCode(code)!.id);
    stripe.retrieve.mockRejectedValueOnce(Object.assign(new Error("no"), { code: "ETIMEDOUT" }));
    expect(await cancel(code)).toMatchObject(refused(503, "stripe_unavailable"));
    expect(getRequestByCode(code)?.state).toBe("waiting");
  });

  it("la de otra funeraria da 404 y sigue igual", async () => {
    const theirs = await create({}, { slug: B, phone: PHONE_B });
    expect(await cancel(theirs.code)).toMatchObject(refused(404, "not_found"));
    expect(getRequestByCode(theirs.code)?.state).toBe("waiting");
  });

  it("un fallo inesperado no deja el código del link en el registro", async () => {
    const { code } = await create();
    getDb().exec("CREATE TRIGGER no_guarda BEFORE UPDATE ON partner_requests BEGIN SELECT RAISE(ABORT, 'lleno'); END");
    expect(await cancel(code)).toMatchObject(refused(500, "server_error"));
    const logged = JSON.stringify(vi.mocked(console.error).mock.calls);
    expect(logged).toContain(`[partner-portal] /api/partners/${A}/requests/[code]/x: `);
    for (const secret of [code, PAYER, PHONE_A, "Pablo", "Directora"]) expect(logged).not.toContain(secret);
  });
});

describe("catálogo", () => {
  it("la foto es la que se cambió en el panel, como en la tienda y en la página de la familia", async () => {
    const [first, second] = (await catalog()).json.items as CatalogItem[];
    setImageOverride(first.productId, "/uploads/otra.webp");
    const after = (await catalog()).json.items as CatalogItem[];
    expect(after[0].image).toBe("/uploads/otra.webp");
    expect(after[1].image).toBe(second.image);
  });

  it("las piezas de condolencias en su orden, sin repetir, con el precio de hoy", async () => {
    setPriceOverride(HEART.productId, HEART.variantId, 77_700);
    const res = await catalog();
    expect(res.status).toBe(200);
    const items = res.json.items as CatalogItem[];
    const buyable = [...new Set<string>([...SYMPATHY_PRODUCT_SLUGS, ...SMALLER_SYMPATHY_SLUGS])]
      .map((slug) => PRODUCTS.find((p) => p.slug === slug)!)
      .filter((p) => p.active && !p.quoteOnly);
    expect(items.map((i) => i.productId)).toEqual(buyable.map((p) => p.id));
    const heart = items.find((i) => i.productId === HEART.productId)!;
    const product = PRODUCTS.find((p) => p.id === HEART.productId)!;
    expect(heart).toEqual({
      productId: product.id, name: product.title, image: product.images[0].src,
      variants: product.variants.map((v) => ({
        id: v.id, label: v.label, priceCents: v.id === HEART.variantId ? 77_700 : v.priceCents,
      })),
    });
  });

  it("no ofrece lo que no se puede comprar, y todo lo que ofrece se puede cotizar", async () => {
    const [first, second, third] = (await catalog()).json.items as CatalogItem[];
    const find = (id: string) => PRODUCTS.find((p) => p.id === id)!;
    const saved = { active: find(first.productId).active, quoteOnly: find(second.productId).quoteOnly };
    try {
      find(first.productId).active = false;
      find(second.productId).quoteOnly = true;
      for (const v of third.variants) setPriceOverride(third.productId, v.id, 0);
      const items = (await catalog()).json.items as CatalogItem[];
      const ids = items.map((i) => i.productId);
      for (const gone of [first, second, third]) expect(ids).not.toContain(gone.productId);
      for (const { productId, variants } of items) {
        for (const v of variants) {
          expect(priceRequest([{ productId, variantId: v.id, qty: 1 }], "11577").totals.subtotalCents).toBe(v.priceCents);
        }
      }
    } finally {
      Object.assign(find(first.productId), { active: saved.active });
      Object.assign(find(second.productId), { quoteOnly: saved.quoteOnly });
    }
  });
});
