// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { POST as readPost } from "@/app/api/partners/[slug]/messages/read/route";
import { GET as listGet, POST as sendPost } from "@/app/api/partners/[slug]/messages/route";
import { GET as summaryGet } from "@/app/api/partners/[slug]/summary/route";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { getPartner, setPartnerStatus } from "@/lib/funeral-partners";
import { PARTNER_SESSION_COOKIE, signPartnerSession } from "@/lib/partner-auth";
import { addMessage } from "@/lib/partner-chat";
import { addPerson, removePerson } from "@/lib/partner-people";
import { createRequest } from "@/lib/partner-requests";
import { requestInputSchema } from "@/schemas/partner-request";
import { MINEOLA, ROSLYN, at, order, partner, refer } from "../helpers/funeral-sales";
import { HEART, seenTotal } from "../helpers/partner-request";

const ORDER_FILE = path.join(os.tmpdir(), `diva-test-api-messages-${process.pid}.json`);
const A = "roslyn-heights-funeral-home";
const B = "otra-funeraria";
const PHONE_A = "5165550101";
const PHONE_A2 = "5165550103";
const PHONE_B = "5165550102";
let h: string;
let other: string;
let personA: string;
let personB: string;

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("ORDER_STORAGE_FILE", ORDER_FILE);
  vi.stubEnv("INTAKE_SESSION_SECRET", "test-secret-test-secret-test-secret");
  vi.useFakeTimers({ toFake: ["Date"] });
  at("2027-01-05T15:00:00.000Z");
  runMigrations();
  h = partner("Roslyn Heights Funeral Home");
  other = partner("Otra Funeraria", MINEOLA);
  personA = addPerson(h, { name: "Directora A", phone: PHONE_A, locale: "en" }).id;
  addPerson(h, { name: "Directora Dos", phone: PHONE_A2, locale: "en" });
  personB = addPerson(other, { name: "Director B", phone: PHONE_B, locale: "es" }).id;
});
afterEach(() => {
  closeDb();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  fs.rmSync(ORDER_FILE, { force: true });
});

type Handler = (req: Request, ctx: { params: Promise<never> }) => Promise<Response>;
type Options = { phone?: string | null; slug?: string; cookie?: string };

async function call(handler: unknown, method: string, body?: unknown, o: Options = {}) {
  const phone = o.phone === undefined ? PHONE_A : o.phone;
  const cookie = o.cookie ?? (phone ? `${PARTNER_SESSION_COOKIE}=${signPartnerSession(phone)}` : "");
  const slug = o.slug ?? A;
  const req = new Request(`http://localhost/api/partners/${slug}/messages`, {
    method, headers: { cookie, "content-type": "application/json" },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  const res = await (handler as Handler)(req, { params: Promise.resolve({ slug }) as Promise<never> });
  expect(res.headers.get("cache-control")).toBe("private, no-store");
  const text = await res.text();
  return { status: res.status, text, json: JSON.parse(text) };
}
const list = (o?: Options) => call(listGet, "GET", undefined, o);
const send = (over: Record<string, unknown> = {}, o?: Options) =>
  call(sendPost, "POST", { clientKey: crypto.randomUUID(), body: "Hola", ...over }, o);
const read = (upTo: unknown, o?: Options) => call(readPost, "POST", { upTo }, o);
const unread = async (o?: Options) => (await call(summaryGet, "GET", undefined, o)).json.unreadMessages;
const fromShop = (body: string, phone = PHONE_A) =>
  addMessage({ homeId: h, phone }, { author: "shop", body, clientKey: crypto.randomUUID() }).message;
const refused = (status: number, error: string) => ({ status, json: { error } });
function requestOfOther(): string {
  const body = {
    clientKey: crypto.randomUUID(), lines: [HEART], recipientName: "Rosa Ejemplo", address: ROSLYN, date: "2027-01-08", time: "14:00",
    payerName: "Pablo Ejemplo", payerPhone: "5165550120", payerLocale: "es", consent: true,
  };
  return createRequest(getPartner(other)!, personB, requestInputSchema.parse({ ...seenTotal(body), ...body })).request.code;
}
const rows = () => (getDb().prepare("SELECT COUNT(*) AS n FROM partner_messages").get() as { n: number }).n;

describe("la puerta", () => {
  const everything = (o: Options) => Promise.all([list(o), send({}, o), read("x", o)]);

  it("401 sin sesión y 404 con una funeraria ajena", async () => {
    for (const res of await everything({ phone: null })) expect(res).toMatchObject(refused(401, "signed_out"));
    for (const res of await everything({ slug: B })) expect(res).toMatchObject(refused(404, "not_found"));
    expect(rows()).toBe(0);
  });

  it("la persona quitada queda fuera en la siguiente llamada", async () => {
    const cookie = `${PARTNER_SESSION_COOKIE}=${signPartnerSession(PHONE_A)}`;
    expect((await send({}, { cookie })).status).toBe(201);
    at("2027-01-05T15:05:00.000Z");
    removePerson(h, personA);
    for (const res of await everything({ cookie })) expect(res).toMatchObject(refused(401, "signed_out"));
    expect(rows()).toBe(1);
  });

  it("pausada o terminada hace menos de un año, puede escribir y leer", async () => {
    for (const status of ["paused", "ended"] as const) {
      setPartnerStatus(h, status, "2027-01-05");
      expect((await send()).status).toBe(201);
      expect((await list()).status).toBe(200);
    }
    at("2028-01-05T15:00:00.000Z");
    expect(await send()).toMatchObject(refused(401, "signed_out"));
  });
});

describe("escribir", () => {
  it("201 la primera vez y 200 al repetir la clave, con el mismo mensaje y sin datos internos", async () => {
    await order("ord_secreto", 10_000);
    await refer("ord_secreto", h);
    const { n } = getDb().prepare("SELECT order_number AS n FROM orders").get() as { n: number };
    const clientKey = crypto.randomUUID();
    const first = await send({ clientKey, about: { orderNumber: n } });
    expect(first.status).toBe(201);
    expect(first.json).toEqual({
      message: { id: expect.any(String), author: "home", body: "Hola", about: `#${n}`, at: "2027-01-05T15:00:00.000Z" },
    });
    expect(await send({ clientKey, body: "Distinto" })).toMatchObject({ status: 200, json: first.json });
    const { text, json } = await list();
    expect(json).toEqual({ messages: [first.json.message] });
    for (const secret of ["ord_secreto", clientKey, PHONE_A, h]) expect(text).not.toContain(secret);
  });

  it("un pedido o una solicitud ajenos responden igual que uno inventado", async () => {
    await order("b1", 10_000);
    await refer("b1", other);
    const { n } = getDb().prepare("SELECT order_number AS n FROM orders").get() as { n: number };
    const theirs = requestOfOther();
    const answers = await Promise.all([
      send({ about: { requestCode: theirs } }),
      send({ about: { orderNumber: n } }), send({ about: { orderNumber: 999_999 } }), send({ about: { requestCode: "inventado" } }),
    ]);
    for (const res of answers) expect(res).toEqual({ status: 409, text: '{"error":"refused"}', json: { error: "refused" } });
    expect(rows()).toBe(0);
  });

  it("la clave de un compañero se rechaza, sin confundirse con no tener acceso", async () => {
    const clientKey = crypto.randomUUID();
    await send({ clientKey });
    expect(await send({ clientKey }, { phone: PHONE_A2 })).toMatchObject(refused(409, "refused"));
    expect(rows()).toBe(1);
  });

  it("400 con un cuerpo raro, vacío o largo", async () => {
    const bad = [
      { clientKey: "x" }, { body: 5 }, { body: undefined }, { about: {} }, { about: null }, { about: { orderNumber: "1" } },
      { about: { orderNumber: 1.5 } }, { about: { requestCode: "" } }, { about: { orderNumber: 1, requestCode: "x" } },
    ];
    for (const over of bad) expect(await send(over), JSON.stringify(over)).toMatchObject(refused(400, "invalid_body"));
    expect(await call(sendPost, "POST", "{")).toMatchObject(refused(400, "invalid_body"));
    expect(await send({ body: "  " })).toMatchObject(refused(400, "empty"));
    expect(await send({ body: "a".repeat(1001) })).toMatchObject(refused(400, "too_long"));
    expect(rows()).toBe(0);
  });

  it("429 después de 30 en 15 minutos, para esa persona", async () => {
    const clientKey = crypto.randomUUID();
    for (let i = 0; i < 3; i++) await send({ clientKey });
    for (let i = 0; i < 29; i++) expect((await send()).status).toBe(201);
    expect(await send()).toMatchObject(refused(429, "rate_limited"));
    expect((await send({ clientKey })).status).toBe(200);
    expect((await send({}, { phone: PHONE_A2 })).status).toBe(201);
  });

  it("un fallo no deja el texto ni el teléfono en el registro", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    getDb().exec("DROP TABLE partner_messages");
    expect(await send({ body: "MENSAJE-PRIVADO" })).toMatchObject(refused(500, "server_error"));
    const logged = log.mock.calls.flat().map(String).join(" ");
    expect(logged).toContain("[partner-portal]");
    for (const secret of ["MENSAJE-PRIVADO", PHONE_A]) expect(logged).not.toContain(secret);
  });
});

describe("leer", () => {
  it("un compañero no ve el hilo ni sus no leídos", async () => {
    await send({ body: "Solo mío" });
    fromShop("Respuesta");
    expect((await list({ phone: PHONE_A2 })).json).toEqual({ messages: [] });
    expect(await unread({ phone: PHONE_A2 })).toBe(0);
    expect(await unread()).toBe(1);
  });

  it("marca hasta el último visto; lo que llegó después sigue sin leer", async () => {
    await send();
    const seen = fromShop("Una");
    const later = fromShop("Dos");
    expect(await unread()).toBe(2);
    expect(await read(seen.id, { phone: PHONE_A2 })).toMatchObject({ status: 200, json: { unreadMessages: 0 } });
    expect(await unread()).toBe(2);
    expect(await read(seen.id)).toMatchObject({ status: 200, json: { unreadMessages: 1 } });
    expect(await read(later.id)).toMatchObject({ status: 200, json: { unreadMessages: 0 } });
    expect(await unread()).toBe(0);
    // What the home wrote is still new for the shop.
    expect(getDb().prepare("SELECT COUNT(*) AS n FROM partner_messages WHERE author = 'home' AND read_at IS NULL").get()).toEqual({ n: 1 });
  });

  it("400 sin el último visto", async () => {
    for (const upTo of [undefined, "", 5, null]) expect(await read(upTo)).toMatchObject(refused(400, "invalid_body"));
  });
});
