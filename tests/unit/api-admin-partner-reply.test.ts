// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

const sendSms = vi.hoisted(() => vi.fn());
vi.mock("@/lib/twilio-server", () => ({ sendSms }));

import { POST as readPost } from "@/app/api/admin/messages/[key]/read/route";
import { POST as replyPost } from "@/app/api/admin/messages/[key]/reply/route";
import { GET as threadGet } from "@/app/api/admin/messages/[key]/route";
import { signSession } from "@/lib/admin-auth";
import { conversationThread } from "@/lib/conversation-storage";
import { updateCustomer, upsertOnOrder } from "@/lib/customer-storage";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { setPartnerStatus } from "@/lib/funeral-partners";
import { insertInboundMessage } from "@/lib/inbound-storage";
import { addMessage, readThread, replyText, replyToThread, threadKey, type Thread } from "@/lib/partner-chat";
import { addPerson, removePerson } from "@/lib/partner-people";
import { at, partner } from "../helpers/funeral-sales";

const SITE = "https://makythedivaflowers.com";
const SLUG = "funeraria-penaranda";
const PHONE = "5165550130";
const PHONE_ES = "5165550131";
const PRIVATE = "MENSAJE-PRIVADO";
let h: string;
let person: string;
let mine: Thread;

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("INTAKE_SESSION_SECRET", "test-secret-test-secret-test-secret");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", SITE);
  vi.stubEnv("TWILIO_SMS_ENABLED", "true");
  vi.stubEnv("TWILIO_DRY_RUN", "false");
  vi.useFakeTimers({ toFake: ["Date"] });
  at("2027-01-05T15:00:00.000Z");
  vi.spyOn(console, "error").mockImplementation(() => {});
  sendSms.mockReset().mockResolvedValue({ sid: "SM1" });
  runMigrations();
  h = partner("Funeraria Peñaranda");
  person = addPerson(h, { name: "Dora Ejemplo", phone: PHONE, locale: "en" }).id;
  addPerson(h, { name: "Diego Ejemplo", phone: PHONE_ES, locale: "es" });
  mine = { homeId: h, phone: PHONE };
  addMessage(mine, { author: "home", body: "¿Cómo va el pedido?", clientKey: crypto.randomUUID() });
});
afterEach(() => {
  closeDb();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

type Handler = (req: Request, ctx: { params: Promise<{ key: string }> }) => Promise<Response>;
async function call(handler: Handler, key: string, body?: unknown, signedIn = true) {
  const req = new Request("http://localhost/api/admin/messages/x", {
    method: body === undefined ? "GET" : "POST",
    headers: signedIn ? { cookie: `intake_session=${signSession()}` } : {},
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  const res = await handler(req, { params: Promise.resolve({ key }) });
  return { status: res.status, json: await res.json() };
}
const reply = (over: Record<string, unknown> = {}, key = threadKey(mine)) =>
  call(replyPost, key, { clientKey: crypto.randomUUID(), body: "Ya va en camino", ...over });
const fromShop = () => readThread(mine).filter((m) => m.author === "shop").map((m) => m.body);
const saved = () =>
  getDb().prepare("SELECT sms_status, sms_error FROM partner_messages WHERE author = 'shop' ORDER BY rowid").all();
const shown = () => conversationThread(threadKey(mine)).thread.filter((m) => m.direction === "out").map((m) => m.status);
const logged = () => vi.mocked(console.error).mock.calls.flat().map(String).join(" ");

describe("el texto del SMS", () => {
  it("exacto en cada idioma, en caracteres simples", () => {
    expect(replyText("  “Sí”, mañana\n\na las 3 — ¡listo! 🌹", SLUG, "en")).toBe(
      `Maky The Diva Flowers: "Si", manana a las 3 - listo! Reply in the portal: ${SITE}/en/partners/${SLUG}/messages`);
    expect(replyText("Ya salió", SLUG, "es")).toBe(
      `Maky The Diva Flowers: Ya salio Responde en el portal: ${SITE}/es/partners/${SLUG}/messages`);
  });

  it("solo emojis: queda el link, sin espacios de más", () => {
    expect(replyText("🌹❤️", SLUG, "en")).toBe(`Maky The Diva Flowers: Reply in the portal: ${SITE}/en/partners/${SLUG}/messages`);
  });

  it("uno largo se corta entre palabras en 300, con el link entero", () => {
    const end = ` Reply in the portal: ${SITE}/en/partners/${SLUG}/messages`;
    const textOf = (body: string) => {
      const sms = replyText(body, SLUG, "en");
      expect(sms.endsWith(end)).toBe(true);
      expect(sms).toMatch(/^[\x20-\x7e]+$/);
      return sms.slice("Maky The Diva Flowers: ".length, -end.length);
    };
    expect(textOf("a".repeat(300))).toBe("a".repeat(300));
    expect(textOf("ramo ".repeat(200))).toBe(`${"ramo ".repeat(59).trim()}...`);
    expect(textOf(`${"a".repeat(297)} bcd`)).toBe(`${"a".repeat(297)}...`);
    expect(textOf("á".repeat(1000))).toBe(`${"a".repeat(297)}...`);
  });
});

describe("la puerta", () => {
  it("401 sin sesión", async () => {
    const res = await call(replyPost, threadKey(mine), { clientKey: crypto.randomUUID(), body: "Hola" }, false);
    expect(res).toEqual({ status: 401, json: { error: "unauthorized" } });
    expect(sendSms).not.toHaveBeenCalled();
  });

  it("404 con un cliente común, aunque su número sea el de una persona", async () => {
    const customer = upsertOnOrder({ name: "Dora Ejemplo", phone: PHONE, orderAt: "2027-01-01T00:00:00.000Z" });
    insertInboundMessage({ fromPhone: `+1${PHONE}`, customerId: customer.id, body: "Hola" });
    for (const key of [customer.id, PHONE, "partner:", `partner:${h}:123`, "%"]) {
      expect(await reply({}, key), key).toEqual({ status: 404, json: { error: "not_found" } });
    }
    expect(sendSms).not.toHaveBeenCalled();
    expect(fromShop()).toEqual([]);
  });

  it("400 con un cuerpo raro, vacío o largo", async () => {
    const error = async (over: Record<string, unknown>) => {
      const { status, json } = await reply(over);
      return [status, json.error];
    };
    expect(await error({ clientKey: "x" })).toEqual([400, "invalid_body"]);
    expect(await error({ body: 5 })).toEqual([400, "invalid_body"]);
    expect((await call(replyPost, threadKey(mine), "{")).status).toBe(400);
    expect(await error({ body: "  " })).toEqual([400, "empty"]);
    expect(await error({ body: "a".repeat(1001) })).toEqual([400, "too_long"]);
    expect(fromShop()).toEqual([]);
    expect(sendSms).not.toHaveBeenCalled();
  });

  it("la llave vale codificada y sin codificar, en las tres rutas", async () => {
    const last = readThread(mine).at(-1)!.id;
    for (const key of [threadKey(mine), encodeURIComponent(threadKey(mine))]) {
      expect((await reply({}, key)).status).toBe(200);
      expect((await call(threadGet, key)).json.conversation.key).toBe(threadKey(mine));
      expect((await call(readPost, key, { upTo: last })).status).toBe(200);
    }
  });
});

describe("responder", () => {
  it("guarda el mensaje en el hilo y lo manda por SMS en el idioma de la persona", async () => {
    const res = await reply();
    expect(res).toEqual({
      status: 200,
      json: { message: { id: expect.any(String), author: "shop", body: "Ya va en camino", about: null, at: "2027-01-05T15:00:00.000Z" }, sms: "sent" },
    });
    expect(sendSms.mock.calls).toEqual([[PHONE, replyText("Ya va en camino", SLUG, "en")]]);
    expect(saved()).toEqual([{ sms_status: "sent", sms_error: null }]);
    await reply({}, threadKey({ homeId: h, phone: PHONE_ES }));
    expect(sendSms).toHaveBeenLastCalledWith(PHONE_ES, replyText("Ya va en camino", SLUG, "es"));
    expect(fromShop()).toHaveLength(1);
  });

  it("la fila está guardada como `sending` antes de llamar a Twilio", async () => {
    let before: unknown;
    sendSms.mockImplementation(async () => { before = saved(); return { sid: "SM1" }; });
    await reply();
    expect(before).toEqual([{ sms_status: "sending", sms_error: null }]);
  });

  it("dos envíos a la vez con la misma clave: un mensaje y un SMS", async () => {
    const clientKey = crypto.randomUUID();
    const [a, b] = await Promise.all([reply({ clientKey }), reply({ clientKey, body: "Otra cosa" })]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(b.json.message).toEqual(a.json.message);
    expect(a.json.sms).toBe("sent");
    expect(fromShop()).toEqual(["Ya va en camino"]);
    expect(sendSms).toHaveBeenCalledTimes(1);
  });

  it("repetir la clave da el primer resultado, aunque ya no tenga acceso", async () => {
    sendSms.mockRejectedValueOnce(Object.assign(new Error("x"), { status: 400, code: 21211 }));
    const clientKey = crypto.randomUUID();
    const first = await reply({ clientKey });
    expect(first.json.sms).toBe("failed");
    removePerson(h, person);
    at("2027-01-05T18:00:00.000Z");
    expect(await reply({ clientKey })).toEqual(first);
    expect(sendSms).toHaveBeenCalledTimes(1);
  });

  it("una clave de otro hilo, o que usó la funeraria, es 404", async () => {
    const clientKey = crypto.randomUUID();
    await reply({ clientKey });
    expect((await reply({ clientKey }, threadKey({ homeId: h, phone: PHONE_ES }))).status).toBe(404);
    const theirs = crypto.randomUUID();
    addMessage(mine, { author: "home", body: "Hola", clientKey: theirs });
    expect((await reply({ clientKey: theirs })).status).toBe(404);
    expect(sendSms).toHaveBeenCalledTimes(1);
  });

  it("si el servidor cae entre guardar y mandar, reintentar no manda otro; a los 2 minutos no se sabe", async () => {
    sendSms.mockReturnValue(new Promise(() => {}));
    const clientKey = crypto.randomUUID();
    void replyToThread(mine, { body: "Hola", clientKey });
    expect(shown()).toEqual(["sending"]);
    at("2027-01-05T15:02:00.000Z");
    expect(shown()).toEqual(["sending"]);
    at("2027-01-05T15:02:00.001Z");
    expect(shown()).toEqual(["unknown"]);
    expect((await reply({ clientKey })).json.sms).toBe("unknown");
    expect(fromShop()).toEqual(["Hola"]);
    expect(sendSms).toHaveBeenCalledTimes(1);
  });

  it("409 sin acceso: quitada, portal cerrado o funeraria inventada; nada se guarda ni se manda", async () => {
    const refused = { status: 409, json: { error: "no_access" } };
    expect(await reply({}, `partner:inventada:${PHONE}`)).toEqual(refused);
    setPartnerStatus(h, "paused", "2027-01-05");
    expect((await reply()).status).toBe(200);
    setPartnerStatus(h, "ended", "2027-01-05");
    expect((await reply()).status).toBe(200);
    at("2028-01-05T15:00:00.000Z");
    expect(await reply()).toEqual(refused);
    at("2027-01-06T15:00:00.000Z");
    removePerson(h, person);
    expect(await reply()).toEqual(refused);
    expect(fromShop()).toHaveLength(2);
    expect(sendSms).toHaveBeenCalledTimes(2);
  });
});

describe("qué pasó con el SMS", () => {
  const outcome = async (sms: string, row: { sms_status: string; sms_error: string | null }) => {
    const { status, json } = await reply({ body: PRIVATE });
    expect(status).toBe(200);
    expect(json.sms).toBe(sms);
    expect(fromShop()).toEqual([PRIVATE]);
    expect(saved()).toEqual([row]);
    expect(shown()).toEqual([sms]);
    for (const secret of [PRIVATE, PHONE]) expect(logged()).not.toContain(secret);
    return json;
  };

  it("con STOP: guardado y `skipped`", async () => {
    const c = upsertOnOrder({ name: "Dora Ejemplo", phone: PHONE, orderAt: "2027-01-01T00:00:00.000Z" });
    updateCustomer(c.id, { messagingChannel: "none" });
    await outcome("skipped", { sms_status: "skipped", sms_error: "opted_out" });
    expect(sendSms).not.toHaveBeenCalled();
  });

  it("Twilio lo rechaza: `failed`", async () => {
    sendSms.mockRejectedValue(Object.assign(new Error(`no a ${PHONE}`), { status: 400, code: 21211 }));
    await outcome("failed", { sms_status: "failed", sms_error: "21211" });
    expect(logged()).toContain("21211");
  });

  it("Twilio no contesta: `unknown`", async () => {
    sendSms.mockRejectedValue(Object.assign(new Error(`no a ${PHONE}`), { code: "ECONNRESET" }));
    await outcome("unknown", { sms_status: "unknown", sms_error: "ECONNRESET" });
  });

  it("SMS apagado: `off`", async () => {
    vi.stubEnv("TWILIO_SMS_ENABLED", "false");
    await outcome("off", { sms_status: "off", sms_error: null });
    expect(sendSms).not.toHaveBeenCalled();
  });

  it("modo de prueba: guardado como enviado, y dice que fue de prueba, también al repetir y al leer", async () => {
    vi.stubEnv("TWILIO_DRY_RUN", "true");
    expect((await outcome("sent", { sms_status: "sent", sms_error: "dry_run" })).dryRun).toBe(true);
    expect(sendSms).not.toHaveBeenCalled();
    vi.stubEnv("TWILIO_DRY_RUN", "false");
    expect(conversationThread(threadKey(mine)).thread.at(-1)).toMatchObject({ status: "sent", dryRun: true });
  });

  it("si no se pudo anotar el resultado, igual lo dice y no manda otro", async () => {
    getDb().exec(`CREATE TRIGGER broken BEFORE UPDATE OF sms_status ON partner_messages
      WHEN OLD.sms_status = 'sending' BEGIN SELECT RAISE(ABORT, 'broken'); END`);
    const clientKey = crypto.randomUUID();
    expect((await reply({ clientKey, body: PRIVATE })).json.sms).toBe("sent");
    expect((await reply({ clientKey, body: PRIVATE })).json.sms).toBe("unknown");
    expect(sendSms).toHaveBeenCalledTimes(1);
    expect(logged()).toContain("partner_reply_sms_not_saved");
    for (const secret of [PRIVATE, PHONE]) expect(logged()).not.toContain(secret);
  });
});

describe("el hilo dice si los SMS salen", () => {
  it.each([["true", "false", false], ["true", "true", true], ["false", "false", true]])("encendidos %s, prueba %s", async (enabled, dryRun, smsOff) => {
    vi.stubEnv("TWILIO_SMS_ENABLED", enabled);
    vi.stubEnv("TWILIO_DRY_RUN", dryRun);
    expect((await call(threadGet, threadKey(mine))).json.smsOff).toBe(smsOff);
  });

  it("una conversación normal no lo lleva", async () => {
    insertInboundMessage({ fromPhone: "+15165550199", body: "Hola" });
    expect((await call(threadGet, "5165550199")).json).not.toHaveProperty("smsOff");
  });
});

describe("marcar leído", () => {
  it("marca hasta el último visto; sin él, 400 y nada cambia", async () => {
    const seen = readThread(mine).at(-1)!.id;
    addMessage(mine, { author: "home", body: "Otra", clientKey: crypto.randomUUID() });
    const unread = () => conversationThread(threadKey(mine)).conversation!.unread;
    for (const body of ["", "{", {}, { upTo: 5 }]) {
      expect(await call(readPost, threadKey(mine), body)).toEqual({ status: 400, json: { error: "invalid_body" } });
    }
    expect(unread()).toBe(2);
    expect((await call(readPost, threadKey(mine), { upTo: seen })).json).toEqual({ marked: 1 });
    expect(unread()).toBe(1);
  });
});
