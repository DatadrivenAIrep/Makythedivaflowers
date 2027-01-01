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

import { openMonths } from "@/lib/commission-ledger";
import { closeMonth, voidStatement } from "@/lib/commission-statements";
import { createDraft, recordSend } from "@/lib/campaign-storage";
import { upsertOnOrder } from "@/lib/customer-storage";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { getPartner } from "@/lib/funeral-partners";
import { insertInboundMessage } from "@/lib/inbound-storage";
import { insertMessage, updateMessage } from "@/lib/message-storage";
import {
  ChatError, addMessage, markThreadRead, parseThreadKey, readThread, sendFromHome, threadKey, unreadFor,
  type About, type Thread,
} from "@/lib/partner-chat";
import { addPerson, removePerson } from "@/lib/partner-people";
import { portalOrders } from "@/lib/partner-portal-view";
import { createRequest, priceRequest } from "@/lib/partner-requests";
import { requestInputSchema } from "@/schemas/partner-request";
import type { Partner } from "@/types/funeral-partner";
import { MINEOLA, ROSLYN, at, order, partner, refer, sale } from "../helpers/funeral-sales";
import { HEART } from "../helpers/partner-request";

const ORDER_FILE = path.join(os.tmpdir(), `diva-test-partner-chat-${process.pid}.json`);
const PHONE = "5165550101";
const PHONE_2 = "5165550102";
let h: string;
let other: string;
let person: string;
let mine: Thread;

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("ORDER_STORAGE_FILE", ORDER_FILE);
  vi.useFakeTimers({ toFake: ["Date"] });
  at("2027-01-05T15:00:00.000Z");
  runMigrations();
  h = partner("Roslyn Heights Funeral Home");
  other = partner("Otra Funeraria", MINEOLA);
  person = addPerson(h, { name: "Directora A", phone: PHONE, locale: "en" }).id;
  addPerson(h, { name: "Director Dos", phone: PHONE_2, locale: "es" });
  addPerson(other, { name: "Directora A", phone: PHONE, locale: "es" });
  mine = { homeId: h, phone: PHONE };
});
afterEach(() => {
  closeDb();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  fs.rmSync(ORDER_FILE, { force: true });
});

const key = () => crypto.randomUUID();
const say = (body: string, t = mine, author: "home" | "shop" = "home", about?: About) =>
  addMessage(t, { author, body, clientKey: key(), about }).message;
const bodies = (t = mine) => readThread(t).map((m) => m.body);
const rows = () => (getDb().prepare("SELECT COUNT(*) AS n FROM partner_messages").get() as { n: number }).n;
function codeOf(fn: () => unknown): string {
  try { fn(); } catch (e) {
    expect(e).toBeInstanceOf(ChatError);
    return (e as ChatError).code;
  }
  return "nothing thrown";
}

function request(homeId: string, personId: string, lines = [HEART]) {
  const body = {
    clientKey: key(), lines, recipientName: "Rosa Ejemplo", address: ROSLYN, date: "2027-01-08", time: "14:00",
    payerName: "Pablo Ejemplo", payerPhone: "5165550120", payerLocale: "es", consent: true,
    expectedTotalCents: priceRequest(lines, ROSLYN.zip).totals.totalCents,
  };
  return createRequest(getPartner(homeId) as Partner, personId, requestInputSchema.parse(body)).request;
}

describe("la llave del hilo", () => {
  it("va y vuelve, y una que no es de un hilo da null", () => {
    expect(threadKey(mine)).toBe(`partner:${h}:${PHONE}`);
    expect(parseThreadKey(threadKey(mine))).toEqual(mine);
    for (const bad of ["", "partner:", `partner:${h}`, `partner::${PHONE}`, `partner:${h}:516555010`, `x:${h}:${PHONE}`, `partner:${h}:${PHONE}1`, `phone:${PHONE}`]) {
      expect(parseThreadKey(bad), bad).toBeNull();
    }
  });
});

describe("guardar", () => {
  it("la misma clientKey devuelve el guardado, aunque cambie lo demás", () => {
    const clientKey = key();
    const first = addMessage(mine, { author: "home", body: "Hola", clientKey });
    expect(first).toEqual({
      message: { id: expect.any(String), author: "home", body: "Hola", about: null, at: "2027-01-05T15:00:00.000Z" },
      created: true,
    });
    at("2027-01-05T15:01:00.000Z");
    const again = { message: first.message, created: false };
    expect(addMessage(mine, { author: "home", body: "Otra cosa", clientKey, about: { orderNumber: 1 } })).toEqual(again);
    expect(addMessage(mine, { author: "home", body: " ", clientKey })).toEqual(again);
    expect(rows()).toBe(1);
  });

  it("esa clientKey desde otro hilo, o del otro lado, es not_found", () => {
    const clientKey = key();
    addMessage(mine, { author: "home", body: "Hola", clientKey });
    for (const t of [{ homeId: h, phone: PHONE_2 }, { homeId: other, phone: PHONE }]) {
      expect(codeOf(() => addMessage(t, { author: "home", body: "Hola", clientKey }))).toBe("not_found");
    }
    expect(codeOf(() => addMessage(mine, { author: "shop", body: "Hola", clientKey }))).toBe("not_found");
    expect(rows()).toBe(1);
  });

  it("1,000 caracteres pasan, 1,001 no, y solo espacios es empty", () => {
    expect(say(`  ${"a".repeat(1000)}\n`).body).toHaveLength(1000);
    expect(codeOf(() => say("a".repeat(1001)))).toBe("too_long");
    for (const blank of ["", "  \n\t "]) expect(codeOf(() => say(blank))).toBe("empty");
    expect(rows()).toBe(1);
  });

  it("el texto se guarda tal cual", () => {
    const body = "<b>Hola</b>\n\nhttps://example.com 🌹 ' \" ;--";
    say(body);
    expect(bodies()).toEqual([body]);
  });

  it("más de 30 en 15 minutos no entran; un reintento sí contesta y no cuenta", () => {
    const keys = Array.from({ length: 30 }, key);
    const send = (clientKey: string, t = mine) => sendFromHome(t, { body: "Hola", clientKey });
    send(keys[0]);
    expect(send(keys[0]).created).toBe(false);
    for (const k of keys.slice(1)) expect(send(k).created).toBe(true);
    expect(codeOf(() => send(key()))).toBe("rate_limited");
    expect(send(keys[3]).created).toBe(false);
    say("De la tienda", mine, "shop");
    expect(send(key(), { homeId: h, phone: PHONE_2 }).created).toBe(true);
    at("2027-01-05T15:15:00.000Z");
    expect(send(key()).created).toBe(true);
  });
});

describe("la hora", () => {
  it("es la de cuando le tocó guardar, no la de cuando empezó a esperar", () => {
    const db = getDb();
    const exec = db.exec.bind(db);
    const wait = vi.spyOn(db, "exec").mockImplementation((sql) => {
      if (sql === "BEGIN IMMEDIATE") at("2027-01-05T15:00:04.000Z");
      return exec(sql);
    });
    expect(say("Hola").at).toBe("2027-01-05T15:00:04.000Z");
    at("2027-01-05T15:00:00.000Z");
    expect(sendFromHome(mine, { body: "Hola", clientKey: key() }).message.at).toBe("2027-01-05T15:00:04.000Z");
    wait.mockRestore();
  });
});

describe("leer", () => {
  it("cada persona en cada funeraria tiene su hilo", () => {
    say("De A en la primera");
    say("De A en la otra", { homeId: other, phone: PHONE });
    say("De su compañero", { homeId: h, phone: PHONE_2 });
    expect(bodies()).toEqual(["De A en la primera"]);
    expect(bodies({ homeId: other, phone: PHONE })).toEqual(["De A en la otra"]);
    expect(bodies({ homeId: h, phone: PHONE_2 })).toEqual(["De su compañero"]);
  });

  it("quitar y volver a agregar a la persona conserva el hilo", () => {
    say("Antes");
    removePerson(h, person);
    addPerson(h, { name: "Directora A", phone: PHONE, locale: "en" });
    say("Después");
    expect(bodies()).toEqual(["Antes", "Después"]);
  });

  it("van en orden, y las del mismo instante como llegaron", () => {
    at("2027-01-05T16:00:00.000Z");
    for (const b of ["2", "3", "4"]) say(b);
    addMessage(mine, { author: "home", body: "1", clientKey: key() }, new Date("2027-01-05T15:30:00.000Z"));
    expect(bodies()).toEqual(["1", "2", "3", "4"]);
  });

  it("son las últimas 500", () => {
    for (let i = 1; i <= 502; i++) say(String(i));
    const all = bodies();
    expect([all.length, all[0], all[499]]).toEqual([500, "3", "502"]);
  });

  it("ningún SMS del mismo celular sale: pedidos, campañas ni entrantes", () => {
    const customer = upsertOnOrder({ name: "Directora A", phone: PHONE, orderAt: "2027-01-05T15:00:00.000Z" });
    const sms = insertMessage({
      orderId: "o1", customerId: customer.id, channel: "sms", template: "delivered", locale: "es", toPhone: PHONE,
    } as Parameters<typeof insertMessage>[0]);
    updateMessage(sms, { status: "sent", body: "Tu pedido llegó" });
    recordSend({ campaignId: createDraft({ bodyEs: "Rebajas" }).id, customerId: customer.id, phone: PHONE, status: "sent" });
    insertInboundMessage({ fromPhone: `+1${PHONE}`, customerId: customer.id, body: "Gracias" });
    expect(readThread(mine)).toEqual([]);
    expect(unreadFor(mine)).toBe(0);
    say("Hola");
    expect(bodies()).toEqual(["Hola"]);
  });
});

describe("marcar leído", () => {
  it("cada lado marca solo lo del otro, hasta el que vio", () => {
    say("Pregunta");
    const first = say("Respuesta 1", mine, "shop");
    const own = say("Otra pregunta");
    // The same instant: only the order of arrival tells them apart.
    say("Respuesta 2", mine, "shop");
    expect(unreadFor(mine)).toBe(2);
    expect(markThreadRead(mine, "home", first.id)).toBe(1);
    expect(unreadFor(mine)).toBe(1);
    expect(markThreadRead(mine, "home", own.id)).toBe(0);
    expect(markThreadRead(mine, "home", readThread(mine).at(-1)!.id)).toBe(1);
    expect(unreadFor(mine)).toBe(0);
    const unreadOfHome = () =>
      (getDb().prepare("SELECT COUNT(*) AS n FROM partner_messages WHERE author = 'home' AND read_at IS NULL").get() as { n: number }).n;
    expect(unreadOfHome()).toBe(2);
    expect(markThreadRead(mine, "shop", first.id)).toBe(1);
    expect(unreadOfHome()).toBe(1);
  });

  it("la hora de lectura es la primera", () => {
    const { id } = say("Respuesta", mine, "shop");
    markThreadRead(mine, "home", id);
    at("2027-01-05T18:00:00.000Z");
    expect(markThreadRead(mine, "home", id)).toBe(0);
    expect(getDb().prepare("SELECT read_at FROM partner_messages").get()).toEqual({ read_at: "2027-01-05T15:00:00.000Z" });
  });

  it("un mensaje de otro hilo, o inventado, no marca nada", () => {
    say("Respuesta", mine, "shop");
    at("2027-01-05T16:00:00.000Z");
    const theirs = say("Ajeno", { homeId: h, phone: PHONE_2 }, "shop");
    for (const upTo of [theirs.id, "inventado"]) expect(markThreadRead(mine, "home", upTo)).toBe(0);
    expect(unreadFor(mine)).toBe(1);
    expect(unreadFor({ homeId: h, phone: PHONE_2 })).toBe(1);
  });
});

describe("sobre un pedido", () => {
  const numberOf = (id: string) =>
    (getDb().prepare("SELECT order_number AS n FROM orders WHERE id = ?").get(id) as { n: number }).n;
  const aboutOrder = (orderNumber: number, t = mine) => say("¿Cómo va?", t, "home", { orderNumber }).about;

  it("vale para los que el portal muestra, y solo esos", async () => {
    await order("mio", 10_000);
    await refer("mio", h);
    await order("anulado", 10_000, { status: "canceled" });
    await refer("anulado", h);
    await order("ajeno", 10_000);
    await refer("ajeno", other);
    await order("sin-referir", 10_000);
    await order("sin-pagar", 10_000, { source: "web" });
    await refer("sin-pagar", h);
    const seen = portalOrders(getPartner(h) as Partner, "2027-01-05", {}).orders.map((o) => o.number);
    for (const id of ["mio", "anulado", "ajeno", "sin-referir", "sin-pagar"]) {
      const n = numberOf(id);
      if (seen.includes(n)) expect(aboutOrder(n), id).toBe(`#${n}`);
      else expect(codeOf(() => aboutOrder(n)), id).toBe("not_found");
    }
    expect(seen.toSorted()).toEqual([numberOf("mio"), numberOf("anulado")].toSorted());
    expect(codeOf(() => aboutOrder(999_999))).toBe("not_found");
    expect(getDb().prepare("SELECT about_order_id, about_request_id FROM partner_messages LIMIT 1").get())
      .toEqual({ about_order_id: "mio", about_request_id: null });
  });

  it("uno que sigue en un reporte vale aunque ahora sea de otra funeraria, hasta que se anule el reporte", async () => {
    await sale(h, "o1", 100_000, "2027-01-10T15:00:00.000Z");
    at("2027-02-01T15:00:00.000Z");
    const total = openMonths(h, "2027-02-01").find((m) => m.month === "2027-01")!.totalCents;
    const { id } = closeMonth(h, "2027-01", "2027-02-01", "maky", total);
    await refer("o1", other);
    const n = numberOf("o1");
    const seen = () => portalOrders(getPartner(h) as Partner, "2027-02-01", {}).orders.map((o) => o.number);
    expect(seen()).toEqual([n]);
    expect(aboutOrder(n)).toBe(`#${n}`);
    voidStatement(id);
    expect(seen()).toEqual([]);
    expect(codeOf(() => aboutOrder(n))).toBe("not_found");
  });

  it("una solicitud lleva el nombre del arreglo en el idioma de quien escribe, y no cambia después", () => {
    const r = request(h, person, [HEART, { productId: "p-sym-beloved-heart", variantId: "standing", qty: 2 }]);
    const ask = (t: Thread) => say("¿Ya pagaron?", t, "home", { requestCode: r.code }).about;
    expect(ask(mine)).toBe(`${r.titles[0].en} +1`);
    expect(ask({ homeId: h, phone: PHONE_2 })).toBe(`${r.titles[0].es} +1`);
    getDb().prepare("UPDATE partner_requests SET titles_json = ?").run(JSON.stringify([{ en: "X", es: "X", qty: 1, cents: 1 }]));
    expect(readThread(mine)[0].about).toBe(`${r.titles[0].en} +1`);
    for (const code of [r.code, "inventado"]) {
      expect(codeOf(() => say("Hola", { homeId: other, phone: PHONE }, "home", { requestCode: code }))).toBe("not_found");
    }
  });
});
