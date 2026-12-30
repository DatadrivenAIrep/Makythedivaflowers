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
const sendSms = vi.hoisted(() => vi.fn());
vi.mock("@/lib/twilio-server", () => ({ sendSms }));

import { POST } from "@/app/api/admin/funeral-homes/statements/[sid]/notify/route";
import { signSession } from "@/lib/admin-auth";
import { closeMonth, voidStatement } from "@/lib/commission-statements";
import { updateCustomer, upsertOnOrder } from "@/lib/customer-storage";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { getPartnerDetail } from "@/lib/funeral-partner-overview";
import { SLUG_MAX } from "@/lib/funeral-partner-defaults";
import { getPartner, setPartnerStatus } from "@/lib/funeral-partners";
import { listNotices, noticeText, notifyStatement } from "@/lib/partner-notices";
import { addPerson, removePerson } from "@/lib/partner-people";
import { smsSegments } from "@/lib/sms-segments";
import { at, january, partner } from "../helpers/funeral-sales";

const ORDER_FILE = path.join(os.tmpdir(), `diva-test-notices-${process.pid}.json`);
const ANA = "5165550101", BEA = "5165550102", LUZ = "5165550103";
const NOW = new Date("2027-02-01T15:00:00.000Z");
const minutes = (n: number) => new Date(NOW.getTime() + n * 60_000);
let h: string;
let sid: string;

beforeEach(async () => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("ORDER_STORAGE_FILE", ORDER_FILE);
  vi.stubEnv("INTAKE_SESSION_SECRET", "test-secret-test-secret-test-secret");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://makythedivaflowers.com");
  vi.stubEnv("TWILIO_SMS_ENABLED", "true");
  vi.stubEnv("TWILIO_DRY_RUN", "false");
  vi.useFakeTimers({ toFake: ["Date"] });
  at("2027-01-01T15:00:00.000Z");
  runMigrations();
  h = partner("Roslyn");
  await january(h);
  sid = closeMonth(h, "2027-01", "2027-02-01", "maky", 136_000).id;
  sendSms.mockReset().mockResolvedValue({ sid: "SM1" });
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(() => {
  closeDb();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  fs.rmSync(ORDER_FILE, { force: true });
});

const add = (name: string, phone: string, locale: "en" | "es" = "en") => addPerson(h, { name, phone, locale });
const optOut = (phone: string) => {
  const c = upsertOnOrder({ name: "Cliente", phone, orderAt: NOW.toISOString() });
  updateCustomer(c.id, { messagingChannel: "none" });
};
type Notice = { person_id: string; status: string; error: string | null; created_at: string };
const rows = () => getDb().prepare("SELECT person_id, status, error, created_at FROM commission_statement_notices ORDER BY rowid").all() as Notice[];
const reached = () => sendSms.mock.calls.map(([to]) => to).sort();
const refused = (code: string) => expect(notifyStatement(sid, NOW)).rejects.toMatchObject({ code });
const NONE = { sent: 0, skipped: 0, failed: 0, unknown: 0, recent: 0, recentUnconfirmed: 0, gone: 0, dryRun: false };
/** Who the report's lasting line names, and as what. */
const line = () => listNotices(h).flatMap((n) => n.people.map((p) => `${p.name}: ${p.outcome}`));

describe("el texto", () => {
  const s = { number: "FC-1001", month: "2027-01", totalCents: 136_000 };

  it("en cada idioma, con el mes, el total y la dirección de sus reportes", () => {
    expect(noticeText(s, "roslyn", "en")).toBe(
      "Maky The Diva Flowers: your January 2027 commission report FC-1001 is ready, $1,360.00. See it at https://makythedivaflowers.com/en/partners/roslyn/reports Reply STOP to opt out.",
    );
    expect(noticeText(s, "roslyn", "es")).toBe(
      "Maky The Diva Flowers: ya puedes ver tu reporte de comisiones FC-1001 de enero de 2027, $1,360.00. https://makythedivaflowers.com/es/partners/roslyn/reports Responde STOP para no recibir mas.",
    );
  });

  it("sin nada que pagar no parece que se deba dinero", () => {
    expect(noticeText({ ...s, totalCents: 0 }, "r", "en")).toContain("is ready, with no payment this time. See it");
    expect(noticeText({ ...s, totalCents: 0 }, "r", "es")).toContain("de enero de 2027, sin pago esta vez. https");
    expect(noticeText({ ...s, totalCents: -4_050 }, "r", "en")).toContain("with no payment this time (-$40.50 carries over). See it");
    expect(noticeText({ ...s, totalCents: -4_050 }, "r", "es")).toContain("sin pago esta vez (-$40.50 pasa al siguiente). https");
  });

  it.each(["en", "es"] as const)("cabe en 2 mensajes con el link más largo, cualquier mes y cualquier total (%s)", (locale) => {
    for (let m = 1; m <= 12; m++) {
      for (const totalCents of [99_999_999, 0, -99_999_999]) {
        const text = noticeText({ number: "FC-100001", month: `2027-${String(m).padStart(2, "0")}`, totalCents }, "a".repeat(SLUG_MAX), locale);
        expect(smsSegments(text), text).toBeLessThanOrEqual(2);
        expect(text).toMatch(/^[\x20-\x7e]+$/);
      }
    }
  });
});

describe("avisar", () => {
  it("cada persona recibe el suyo en su idioma, y queda anotado", async () => {
    const ana = add("Ana", ANA), bea = add("Bea", BEA, "es");
    expect(await notifyStatement(sid, NOW)).toEqual({ ...NONE, sent: 2 });
    const statement = { number: "FC-1001", month: "2027-01", totalCents: 136_000 };
    const { slug } = getPartner(h)!;
    expect(new Map(sendSms.mock.calls as [string, string][])).toEqual(new Map([
      [ANA, noticeText(statement, slug!, "en")], [BEA, noticeText(statement, slug!, "es")],
    ]));
    expect(rows()).toEqual([ana, bea].map((p) => ({ person_id: p.id, status: "sent", error: null, created_at: NOW.toISOString() })));
    expect(listNotices(h)).toEqual([{
      statementId: sid, people: ["Ana", "Bea"].map((name) => ({ name, outcome: "sent", at: NOW.toISOString(), hasAccess: true })),
    }]);
  });

  it("dos llamadas a la vez mandan un solo SMS por persona, y la reserva va antes del envío", async () => {
    add("Ana", ANA);
    add("Bea", BEA);
    sendSms.mockImplementation(async () => {
      expect(rows().map((r) => r.status)).toEqual(["sending", "sending"]);
      // An open transaction here would make this fail.
      getDb().exec("BEGIN IMMEDIATE; COMMIT");
      await new Promise((resolve) => setTimeout(resolve, 5));
      return { sid: "SM1" };
    });
    const [a, b] = await Promise.all([notifyStatement(sid, NOW), notifyStatement(sid, NOW)]);
    expect([a, b]).toEqual([{ ...NONE, sent: 2 }, { ...NONE, recent: 2, recentUnconfirmed: 2 }]);
    expect(reached()).toEqual([ANA, BEA]);
  });

  it("antes de 10 minutos no se repite; después sí", async () => {
    add("Ana", ANA);
    await notifyStatement(sid, NOW);
    expect(await notifyStatement(sid, minutes(9))).toEqual({ ...NONE, recent: 1 });
    expect(await notifyStatement(sid, minutes(11))).toEqual({ ...NONE, sent: 1 });
    expect(sendSms).toHaveBeenCalledTimes(2);
    // Twice to one person is still one person told.
    expect(listNotices(h)).toEqual([{ statementId: sid, people: [{ name: "Ana", outcome: "sent", at: minutes(11).toISOString(), hasAccess: true }] }]);
  });

  it("un envío que quedó a medias frena 10 minutos y luego deja repetir", async () => {
    const ana = add("Ana", ANA);
    getDb().prepare("INSERT INTO commission_statement_notices VALUES ('n', ?, ?, 'sending', NULL, ?)").run(sid, ana.id, NOW.toISOString());
    expect(await notifyStatement(sid, minutes(5))).toEqual({ ...NONE, recent: 1, recentUnconfirmed: 1 });
    expect(sendSms).not.toHaveBeenCalled();
    // Still so once it may be repeated: time does not confirm it.
    at(minutes(30).toISOString());
    expect(line()).toEqual(["Ana: unconfirmed"]);
    expect(await notifyStatement(sid, minutes(31))).toEqual({ ...NONE, sent: 1 });
    expect(line()).toEqual(["Ana: sent"]);
  });

  it("un fallo no detiene a los demás, y se puede repetir enseguida solo a quien le falló", async () => {
    add("Ana", ANA);
    add("Bea", BEA);
    sendSms.mockImplementation(async (to: string, body: string) => {
      if (to === ANA) throw Object.assign(new Error(`The 'To' number +1${to} is not valid: ${body}`), { code: 21211 });
      return { sid: "SM1" };
    });
    expect(await notifyStatement(sid, NOW)).toEqual({ ...NONE, sent: 1, failed: 1 });
    expect(rows().map((r) => [r.status, r.error])).toEqual([["failed", "21211"], ["sent", null]]);
    const logged = JSON.stringify(vi.mocked(console.error).mock.calls);
    expect(logged).toContain("21211");
    expect(logged).not.toMatch(/5550101|commission report|Ana/);

    sendSms.mockReset().mockResolvedValue({ sid: "SM2" });
    expect(await notifyStatement(sid, NOW)).toEqual({ ...NONE, sent: 1, recent: 1 });
    expect(reached()).toEqual([ANA]);
  });

  it.each([
    ["400 con código", { status: 400, code: 21211 }, "21211"],
    ["429 sin código", { status: 429 }, "429"],
    ["sin configurar", { message: "twilio_not_configured" }, "twilio_not_configured"],
    ["sin número propio", { message: "twilio_from_missing" }, "twilio_from_missing"],
    ["cuenta mal escrita", { message: "accountSid must start with AC" }, "twilio_account_invalid"],
  ])("rechazado (%s): falló, y se repite enseguida", async (_case, error, saved) => {
    add("Ana", ANA);
    sendSms.mockRejectedValueOnce(Object.assign(new Error(`no se pudo con ${ANA}`), error));
    expect(await notifyStatement(sid, NOW)).toEqual({ ...NONE, failed: 1 });
    expect(rows()).toMatchObject([{ status: "failed", error: saved }]);
    expect(await notifyStatement(sid, NOW)).toEqual({ ...NONE, sent: 1 });
  });

  it.each([
    ["sin respuesta a tiempo", { code: "ECONNABORTED" }, "ECONNABORTED"],
    ["conexión cortada", { code: "ECONNRESET" }, "ECONNRESET"],
    ["408", { status: 408, code: 20408 }, "20408"],
    ["503", { status: 503 }, "503"],
    ["500 con código de Twilio", { status: 500, code: 20500 }, "20500"],
    ["algo inesperado", {}, "Error"],
  ])("sin saber si salió (%s): no se repite en 10 minutos, y después sí", async (_case, error, saved) => {
    add("Ana", ANA);
    sendSms.mockRejectedValueOnce(Object.assign(new Error(`no se pudo con ${ANA}`), error));
    expect(await notifyStatement(sid, NOW)).toEqual({ ...NONE, unknown: 1 });
    expect(rows()).toMatchObject([{ status: "sending", error: saved }]);
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(ANA);
    expect(line()).toEqual(["Ana: unconfirmed"]);
    expect(await notifyStatement(sid, minutes(9))).toEqual({ ...NONE, recent: 1, recentUnconfirmed: 1 });
    expect(sendSms).toHaveBeenCalledTimes(1);
    expect(await notifyStatement(sid, minutes(11))).toEqual({ ...NONE, sent: 1 });
  });

  it("un número que no sirve falla sin pedirle nada a Twilio", async () => {
    getDb().prepare("INSERT INTO funeral_home_people (id, home_id, name, phone, locale, created_at) VALUES ('mal', ?, 'Mal', '123', 'en', 'x')").run(h);
    expect(await notifyStatement(sid, NOW)).toEqual({ ...NONE, failed: 1 });
    expect(rows()).toMatchObject([{ status: "failed", error: "phone_invalid" }]);
    expect(sendSms).not.toHaveBeenCalled();
  });

  it("mezclados, suman las personas que hay", async () => {
    const ana = add("Ana", ANA);
    add("Bea", BEA);
    add("Luz", LUZ);
    add("Eva", "5165550104");
    add("Sol", "5165550105");
    await notifyStatement(sid, NOW, [ana.id]);
    optOut(BEA);
    sendSms.mockImplementation(async (to: string) => {
      if (to === LUZ) throw Object.assign(new Error("x"), { status: 400, code: 21211 });
      if (to === "5165550104") throw Object.assign(new Error("x"), { code: "ETIMEDOUT" });
      return { sid: "SM1" };
    });
    expect(await notifyStatement(sid, NOW)).toEqual({ ...NONE, sent: 1, skipped: 1, failed: 1, unknown: 1, recent: 1 });
    expect(line().sort()).toEqual(["Ana: sent", "Bea: skipped", "Eva: unconfirmed", "Luz: failed", "Sol: sent"]);
  });

  it("quien pidió no recibir mensajes no recibe, lo diga la tienda o Twilio", async () => {
    add("Ana", ANA);
    add("Bea", BEA);
    add("Luz", LUZ);
    optOut(ANA);
    sendSms.mockImplementation(async (to: string) => {
      if (to === BEA) throw Object.assign(new Error("unsubscribed"), { code: 21610 });
      return { sid: "SM1" };
    });
    expect(await notifyStatement(sid, NOW)).toEqual({ ...NONE, sent: 1, skipped: 2 });
    expect(reached()).toEqual([BEA, LUZ]);
    expect(rows().map((r) => [r.status, r.error])).toEqual([["skipped", "opted_out"], ["skipped", "21610"], ["sent", null]]);
  });

  it("solo a quien está hoy, aunque estuviera al abrir la ficha, y solo a quien se mostró", async () => {
    const ana = add("Ana", ANA), bea = add("Bea", BEA);
    add("Luz", LUZ);
    removePerson(h, bea.id);
    expect(await notifyStatement(sid, NOW, [ana.id, bea.id])).toEqual({ ...NONE, sent: 1, gone: 1 });
    expect(reached()).toEqual([ANA]);
  });

  it("un fallo queda a la vista hasta que un envío bueno lo reemplaza, aunque ya no esté", async () => {
    const ana = add("Ana", ANA);
    sendSms.mockRejectedValueOnce(Object.assign(new Error("x"), { status: 400, code: 21211 }));
    await notifyStatement(sid, NOW);
    expect(line()).toEqual(["Ana: failed"]);
    await notifyStatement(sid, minutes(1));
    expect(line()).toEqual(["Ana: sent"]);
    removePerson(h, ana.id);
    expect(line()).toEqual(["Ana: sent"]);
  });

  it("dice quién ya no tiene acceso, y quien vuelve con el mismo celular lo recupera", async () => {
    const ana = add("Ana", ANA);
    add("Bea", BEA);
    await notifyStatement(sid, NOW);
    const access = () => listNotices(h)[0].people.map((p) => [p.name, p.hasAccess]);
    removePerson(h, ana.id);
    expect(access()).toEqual([["Ana", false], ["Bea", true]]);
    add("Ana", ANA);
    expect(access()).toEqual([["Ana", true], ["Bea", true]]);
  });

  it("si el mismo número es dos clientes, basta con que uno haya pedido no recibir", async () => {
    add("Ana", ANA);
    upsertOnOrder({ name: "Cliente", phone: ANA, orderAt: NOW.toISOString() });
    optOut(`1${ANA}`);
    expect(await notifyStatement(sid, NOW)).toEqual({ ...NONE, skipped: 1 });
    expect(sendSms).not.toHaveBeenCalled();
  });

  it("un mismo celular recibe uno: repetido en los datos, o sacado y vuelto a agregar", async () => {
    const ana = add("Ana", ANA);
    getDb().prepare("INSERT INTO funeral_home_people (id, home_id, name, phone, locale, created_at) VALUES ('dup', ?, 'Ana dos', ?, 'en', 'x')").run(h, `+1${ANA}`);
    expect(await notifyStatement(sid, NOW)).toEqual({ ...NONE, sent: 1 });
    removePerson(h, ana.id);
    removePerson(h, "dup");
    add("Ana otra vez", ANA);
    expect(await notifyStatement(sid, minutes(5))).toEqual({ ...NONE, recent: 1 });
    expect(sendSms).toHaveBeenCalledTimes(1);
  });

  it("en modo prueba no sale nada ni cuenta como avisado, y no frena el aviso de verdad", async () => {
    add("Ana", ANA);
    vi.stubEnv("TWILIO_DRY_RUN", "true");
    expect(await notifyStatement(sid, NOW)).toEqual({ ...NONE, sent: 1, dryRun: true });
    expect(await notifyStatement(sid, minutes(1))).toEqual({ ...NONE, recent: 1, dryRun: true });
    expect(sendSms).not.toHaveBeenCalled();
    optOut(BEA);
    add("Bea", BEA);
    expect(await notifyStatement(sid, minutes(1))).toMatchObject({ skipped: 1 });
    expect(listNotices(h)).toEqual([]);
    updateCustomer(upsertOnOrder({ name: "Bea", phone: BEA, orderAt: NOW.toISOString() }).id, { messagingChannel: "sms" });
    vi.stubEnv("TWILIO_DRY_RUN", "false");
    expect(await notifyStatement(sid, minutes(2))).toEqual({ ...NONE, sent: 2 });
  });
});

describe("cuándo no se avisa", () => {
  afterEach(() => {
    expect(sendSms).not.toHaveBeenCalled();
  });

  it("con SMS apagado, sin guardar filas", async () => {
    add("Ana", ANA);
    vi.stubEnv("TWILIO_SMS_ENABLED", "false");
    await refused("sms_disabled");
    expect(rows()).toEqual([]);
  });

  it("sin personas, un reporte anulado, un portal cerrado o un reporte que no existe", async () => {
    await refused("no_people");
    add("Ana", ANA);
    await expect(notifyStatement(sid, NOW, ["otra"])).rejects.toMatchObject({ code: "no_people" });
    await expect(notifyStatement("nope", NOW)).rejects.toMatchObject({ code: "not_found" });
    setPartnerStatus(h, "ended", "2027-02-01");
    await expect(notifyStatement(sid, new Date("2028-02-02T15:00:00.000Z"))).rejects.toMatchObject({ code: "portal_closed" });
    voidStatement(sid);
    await refused("statement_void");
    expect(rows()).toEqual([]);
  });
});

describe("la ruta", () => {
  const post = (body: unknown, id = sid, auth = true) => POST(new Request("http://localhost/x", {
    method: "POST", headers: auth ? { cookie: `intake_session=${signSession()}` } : {}, body: typeof body === "string" ? body : JSON.stringify(body),
  }), { params: Promise.resolve({ sid: id }) });
  const error = async (res: Promise<Response>) => { const r = await res; return [r.status, (await r.json()).error]; };

  it("responde con la ficha al día y lo que pasó", async () => {
    const ana = add("Ana", ANA);
    const res = await post({ personIds: [ana.id] });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.notified).toEqual({ ...NONE, sent: 1 });
    expect(body.partner.id).toBe(h);
    expect(body.notices).toEqual([{ statementId: sid, people: [{ name: "Ana", outcome: "sent", at: expect.any(String), hasAccess: true }] }]);
  });

  it("401 sin sesión, 400 sin personas, 404, 409 y 503, sin mandar nada", async () => {
    const ids = { personIds: [add("Ana", ANA).id] };
    expect(await error(post(ids, sid, false))).toEqual([401, "unauthorized"]);
    expect(await error(post("{nope"))).toEqual([400, "invalid_body"]);
    expect(await error(post({ personIds: [] }))).toEqual([400, "invalid_body"]);
    expect(await error(post(ids, "nope"))).toEqual([404, "not_found"]);
    expect(await error(post({ personIds: ["otra"] }))).toEqual([409, "no_people"]);
    vi.stubEnv("TWILIO_SMS_ENABLED", "false");
    expect(await error(post(ids))).toEqual([503, "sms_disabled"]);
    vi.stubEnv("TWILIO_SMS_ENABLED", "true");
    voidStatement(sid);
    expect(await error(post(ids))).toEqual([409, "statement_void"]);
    expect(sendSms).not.toHaveBeenCalled();
  });
});

describe("la ficha", () => {
  const detail = (today = "2027-02-01") => getPartnerDetail(h, today)!;

  it("lleva la dirección del portal y el texto exacto de cada reporte", () => {
    const d = detail();
    expect(d.portalUrl).toBe("https://makythedivaflowers.com/en/partners");
    expect(d.portalOpen).toBe(true);
    const s = d.statements[0];
    const { slug } = d.partner;
    expect(d.noticeTexts).toEqual({ [sid]: { en: noticeText(s, slug!, "en"), es: noticeText(s, slug!, "es") } });
  });

  it("dice quién pidió no recibir mensajes y de qué número salen", () => {
    add("Ana", ANA);
    const bea = add("Bea", BEA);
    optOut(BEA);
    vi.stubEnv("TWILIO_PHONE_NUMBER", "+15165550188");
    expect(detail()).toMatchObject({ optedOut: [bea.id], textsFrom: "+15165550188" });
    vi.stubEnv("TWILIO_PHONE_NUMBER", "");
    expect(detail().textsFrom).toBeNull();
  });

  it("un STOP de quien no es cliente se sabe por Twilio, hasta que un aviso vuelve a salir", async () => {
    const ana = add("Ana", ANA);
    sendSms.mockRejectedValueOnce(Object.assign(new Error("unsubscribed"), { status: 400, code: 21610 }));
    await notifyStatement(sid, NOW);
    expect(detail().optedOut).toEqual([ana.id]);
    await notifyStatement(sid, minutes(1));
    expect(detail().optedOut).toEqual([]);
  });

  it.each([["true", "false", false], ["false", "false", true], ["true", "true", true]])(
    "SMS encendidos %s y modo prueba %s: apagados para el portal %s", (enabled, dryRun, off) => {
      vi.stubEnv("TWILIO_SMS_ENABLED", enabled);
      vi.stubEnv("TWILIO_DRY_RUN", dryRun);
      expect(detail().smsOff).toBe(off);
    });

  it("cerrado el portal, o anulado el reporte, no hay texto que mandar", () => {
    setPartnerStatus(h, "ended", "2027-02-01");
    expect(detail("2028-01-31").portalOpen).toBe(true);
    expect(detail("2028-02-01")).toMatchObject({ portalOpen: false, noticeTexts: {} });
    voidStatement(sid);
    expect(detail().noticeTexts).toEqual({});
  });
});
