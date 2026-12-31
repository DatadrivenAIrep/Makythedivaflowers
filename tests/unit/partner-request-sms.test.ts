// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

const sendSms = vi.hoisted(() => vi.fn());
vi.mock("@/lib/twilio-server", () => ({ sendSms }));

import { updateCustomer, upsertOnOrder } from "@/lib/customer-storage";
import { conversationThread } from "@/lib/conversation-storage";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { addFuneralHome } from "@/lib/funeral-homes";
import { setPartnerStatus } from "@/lib/funeral-partners";
import { addPerson } from "@/lib/partner-people";
import { MAX_RESENDS, requestText, requestUrl, sendRequestLink, sendState } from "@/lib/partner-request-sms";
import { RequestError, createRequest, type PartnerRequest } from "@/lib/partner-requests";
import { smsSegments } from "@/lib/sms-segments";
import { requestInputSchema } from "@/schemas/partner-request";
import { ROSLYN, at } from "../helpers/funeral-sales";
import { HEART, seenTotal } from "../helpers/partner-request";

/** January 5, 10:00 in New York; the flowers are due on the 8th at 14:00. */
const NOW = new Date("2027-01-05T15:00:00.000Z");
const DUE = new Date("2027-01-08T19:00:00.000Z");
const PAYER = "5165550120";
const minutes = (n: number) => new Date(NOW.getTime() + n * 60_000);
const iso = (n: number) => minutes(n).toISOString();
let homeId: string;
let request: PartnerRequest;

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://makythedivaflowers.com");
  vi.stubEnv("TWILIO_SMS_ENABLED", "true");
  vi.stubEnv("TWILIO_DRY_RUN", "false");
  vi.useFakeTimers({ toFake: ["Date"] });
  at(NOW.toISOString());
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  sendSms.mockReset().mockResolvedValue({ sid: "SM1" });
  runMigrations();
  const home = setPartnerStatus(addFuneralHome({ name: "Funeraria Peñaranda", address: ROSLYN }).id, "active", "2027-01-01");
  homeId = home.id;
  const person = addPerson(homeId, { name: "Dora Ejemplo", phone: "5165550130", locale: "es" });
  request = createRequest(home, person.id, requestInputSchema.parse({
    clientKey: crypto.randomUUID(), lines: [HEART],
    recipientName: "Rosa Ejemplo", address: ROSLYN, date: "2027-01-08", time: "14:00",
    payerName: "Pablo Ejemplo", payerPhone: PAYER, payerLocale: "es", consent: true,
    ...seenTotal({ lines: [HEART], address: ROSLYN }),
  }), NOW).request;
});
afterEach(() => {
  closeDb();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const send = (n = 0) => sendRequestLink(request.id, "maky", minutes(n));
const state = (n = 0) => sendState(request.id, minutes(n));
type Send = { status: string; error: string | null; body: string; actor: string; created_at: string };
const rows = () => getDb().prepare("SELECT status, error, body, actor, created_at FROM partner_request_sends ORDER BY rowid").all() as Send[];
const setStatus = (status: string) => getDb().prepare("UPDATE partner_requests SET status = ? WHERE id = ?").run(status, request.id);
const rejectOnce = (error: object) => sendSms.mockRejectedValueOnce(Object.assign(new Error(`no se pudo con ${PAYER}`), error));

describe("el texto", () => {
  const ASCII = /^[\x20-\x7e]+$/;

  it("en cada idioma, con la funeraria en letras simples y el link", () => {
    expect(requestUrl("AbCdEfGh")).toBe("https://makythedivaflowers.com/p/AbCdEfGh");
    expect(requestText("Funeraria Peñaranda", "AbCdEfGh", "en")).toBe(
      "Maky The Diva Flowers: Funeraria Penaranda prepared a flower order for you. Review it and pay here: https://makythedivaflowers.com/p/AbCdEfGh Questions? 516 484 3456. Reply STOP to opt out.",
    );
    expect(requestText("Funeraria Peñaranda", "AbCdEfGh", "es")).toBe(
      "Maky The Diva Flowers: Funeraria Penaranda preparo un pedido de flores para usted. Reviselo y pague aqui: https://makythedivaflowers.com/p/AbCdEfGh Preguntas? 516 484 3456. Responda STOP para no recibir mas.",
    );
  });

  it.each([
    ["O’Brien & Sons – Roslyn", "O'Brien & Sons - Roslyn"],
    ["Casa  “Søren”™ `Uno`", "Casa \"Soren\" 'Uno'"],
    ["Uno · Dos «Tres» ´Cuatro´", "Uno Dos \"Tres\" 'Cuatro'"],
    ["A".repeat(39) + " Bcd", "A".repeat(39)],
    ["A".repeat(60), "A".repeat(40)],
  ])("%s", (name, plain) => {
    expect(requestText(name, "AbCdEfGh", "en")).toContain(`Flowers: ${plain} prepared a`);
  });

  it("un nombre sin ninguna letra simple no deja un hueco", () => {
    expect(requestText("平安", "AbCdEfGh", "en")).toContain("Flowers: The funeral home prepared a");
    expect(requestText("平安", "AbCdEfGh", "es")).toContain("Flowers: La funeraria preparo un");
  });

  it.each(["en", "es"] as const)("cabe en 2 mensajes con el nombre más largo (%s)", (locale) => {
    const text = requestText("Ñ".repeat(80), "AbCdEfGh", locale);
    expect(text).toMatch(ASCII);
    expect(smsSegments(text)).toBe(2);
  });
});

describe("enviar el link", () => {
  it("le llega a quien paga, en su idioma, y queda anotado antes de llamar a Twilio", async () => {
    sendSms.mockImplementation(async () => {
      expect(rows()).toMatchObject([{ status: "sending", error: null }]);
      // An open transaction here would make this fail.
      getDb().exec("BEGIN IMMEDIATE; COMMIT");
      return { sid: "SM1" };
    });
    expect(state()).toEqual({ outcome: "not_sent", resendsLeft: MAX_RESENDS, canResendAt: null });
    const sent = { outcome: "sent", resendsLeft: 3, canResendAt: iso(2) };
    expect(await send()).toEqual(sent);
    expect(state()).toEqual(sent);
    const body = requestText("Funeraria Peñaranda", request.code, "es");
    expect(sendSms.mock.calls).toEqual([[PAYER, body]]);
    expect(rows()).toEqual([{ status: "sent", error: null, body, actor: "maky", created_at: iso(0) }]);
  });

  it("primer envío y tres reenvíos; el cuarto reenvío no sale", async () => {
    const left = [];
    for (const n of [0, 2, 4, 6]) left.push((await send(n)).resendsLeft);
    expect(left).toEqual([3, 2, 1, 0]);
    expect(sendSms).toHaveBeenCalledTimes(4);
    expect(await send(60)).toEqual({ outcome: "sent", resendsLeft: 0, canResendAt: null });
    expect(sendSms).toHaveBeenCalledTimes(4);
    expect(rows()).toHaveLength(4);
  });

  it("antes de 2 minutos no se repite", async () => {
    await send();
    expect(await send(1.9)).toEqual({ outcome: "sent", resendsLeft: 3, canResendAt: iso(2) });
    expect(sendSms).toHaveBeenCalledTimes(1);
    expect(state(2).canResendAt).toBeNull();
  });

  it("dos llamadas a la vez mandan un solo SMS", async () => {
    sendSms.mockImplementation(() => new Promise((resolve) => setTimeout(() => resolve({ sid: "SM1" }), 5)));
    const [first, second] = await Promise.all([send(), send()]);
    expect(sendSms).toHaveBeenCalledTimes(1);
    expect(first.outcome).toBe("sent");
    // Still on its way when the second one looked.
    expect(second).toEqual({ outcome: "unconfirmed", resendsLeft: 3, canResendAt: iso(10) });
    expect(rows()).toHaveLength(1);
  });

  it("quien pidió no recibir mensajes no recibe, sin preguntarle a Twilio", async () => {
    const c = upsertOnOrder({ name: "Pablo Ejemplo", phone: PAYER, orderAt: NOW.toISOString() });
    updateCustomer(c.id, { messagingChannel: "none" });
    expect(await send()).toEqual({ outcome: "blocked", resendsLeft: 3, canResendAt: null });
    expect(sendSms).not.toHaveBeenCalled();
    expect(rows()).toMatchObject([{ status: "skipped", error: "opted_out" }]);
  });

  it("si lo dice Twilio, da lo mismo", async () => {
    rejectOnce({ status: 400, code: 21610 });
    expect(await send()).toEqual({ outcome: "blocked", resendsLeft: 3, canResendAt: null });
    expect(state()).toEqual({ outcome: "blocked", resendsLeft: 3, canResendAt: null });
    expect(rows()).toMatchObject([{ status: "skipped", error: "21610" }]);
  });

  it("un fallo no gasta reenvío, se repite enseguida y no deja datos en el registro", async () => {
    await send();
    rejectOnce({ status: 400, code: 21211 });
    expect(await send(2)).toEqual({ outcome: "failed", resendsLeft: 3, canResendAt: null });
    expect(state(2)).toEqual({ outcome: "failed", resendsLeft: 3, canResendAt: null });
    const logged = JSON.stringify(vi.mocked(console.error).mock.calls);
    expect(logged).toContain("21211");
    expect(logged).toContain(request.id);
    for (const secret of [PAYER, "Pablo", "Rosa", "aranda", request.code]) expect(logged).not.toContain(secret);
    expect(await send(2)).toMatchObject({ outcome: "sent", resendsLeft: 2 });
  });

  it("conexión cortada: sin confirmar, y no se repite en 10 minutos", async () => {
    rejectOnce({ code: "ECONNRESET" });
    const unconfirmed = { outcome: "unconfirmed", resendsLeft: 3, canResendAt: iso(10) };
    expect(await send()).toEqual(unconfirmed);
    expect(rows()).toMatchObject([{ status: "sending", error: "ECONNRESET" }]);
    expect(await send(9.9)).toEqual(unconfirmed);
    expect(sendSms).toHaveBeenCalledTimes(1);
    // It may have gone out, so the next one is already a resend.
    expect(await send(10)).toEqual({ outcome: "sent", resendsLeft: 2, canResendAt: iso(12) });
  });

  it("si salió pero no se pudo anotar, lo dice, y la repetición espera", async () => {
    getDb().exec("CREATE TRIGGER no_guarda BEFORE UPDATE ON partner_request_sends BEGIN SELECT RAISE(ABORT, 'lleno'); END");
    expect(await send()).toMatchObject({ outcome: "sent", canResendAt: iso(10) });
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).toContain("partner_request_sms_not_saved");
    await send(5);
    expect(sendSms).toHaveBeenCalledTimes(1);
  });

  it("en modo prueba no sale nada; cuenta mientras dure, y después es como si no hubiera pasado", async () => {
    vi.stubEnv("TWILIO_DRY_RUN", "true");
    expect(await send()).toEqual({ outcome: "sent", resendsLeft: 3, canResendAt: iso(2) });
    await send(1);
    expect(rows()).toMatchObject([{ status: "sent", error: "dry_run" }]);
    expect(await send(2)).toMatchObject({ resendsLeft: 2 });
    expect(sendSms).not.toHaveBeenCalled();
    expect(conversationThread(PAYER).thread).toEqual([]);

    vi.stubEnv("TWILIO_DRY_RUN", "false");
    expect(state(2)).toEqual({ outcome: "not_sent", resendsLeft: 3, canResendAt: null });
    expect(await send(2)).toEqual({ outcome: "sent", resendsLeft: 3, canResendAt: iso(4) });
    expect(sendSms).toHaveBeenCalledTimes(1);
  });
});

describe("cuándo no se envía", () => {
  const refused = async (code: string, when = NOW, id = request.id) => {
    const error = await sendRequestLink(id, "maky", when).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RequestError);
    expect(error).toMatchObject({ code });
  };
  afterEach(() => {
    expect(sendSms).not.toHaveBeenCalled();
  });

  it("pagada, cancelada, vencida o inexistente", async () => {
    for (const status of ["paid", "canceled"]) {
      setStatus(status);
      await refused("not_waiting");
    }
    setStatus("waiting");
    await refused("not_waiting", DUE);
    await refused("not_found", NOW, "nada");
    expect(rows()).toEqual([]);
  });

  it("con la funeraria en pausa o terminada, lo pida quien lo pida", async () => {
    setPartnerStatus(homeId, "paused", "2027-01-05");
    await refused("not_active");
    setPartnerStatus(homeId, "ended", "2027-01-05");
    await refused("not_active");
    expect(rows()).toEqual([]);
  });

  it("con SMS apagado no falla: dice que no se envió, sin anotar nada", async () => {
    vi.stubEnv("TWILIO_SMS_ENABLED", "false");
    expect(await send()).toEqual({ outcome: "not_sent", resendsLeft: 3, canResendAt: null });
    expect(rows()).toEqual([]);
  });
});
