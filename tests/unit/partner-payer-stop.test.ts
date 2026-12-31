// @vitest-environment node
// The family answers STOP to the text with the link, before being a customer.
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const sendSms = vi.hoisted(() => vi.fn());
vi.mock("twilio", () => ({ default: { validateRequest: () => true } }));
vi.mock("@/lib/twilio-config", async (orig) => ({
  ...(await orig<typeof import("@/lib/twilio-config")>()), twilioAuthToken: () => "test_token",
}));
vi.mock("@/lib/twilio-server", () => ({ sendSms }));
vi.mock("@/lib/order-notifications", () => ({ notifyOrderPaid: vi.fn(async () => {}) }));

import { POST } from "@/app/api/twilio/inbound/route";
import { getByPhone, phoneOptedOut, updateCustomer, upsertOnOrder } from "@/lib/customer-storage";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { insertInboundMessage } from "@/lib/inbound-storage";
import { onWebOrderPaid } from "@/lib/on-web-order-paid";
import { getOrder, saveOrder } from "@/lib/order-storage";
import { settleRequest } from "@/lib/partner-request-paid";
import { sendRequestLink } from "@/lib/partner-request-sms";
import type { PartnerRequest } from "@/lib/partner-requests";
import { at } from "../helpers/funeral-sales";
import { NOW, PAYER, paidSession, sentRequest } from "../helpers/partner-request";

const FILES = ["orders", "print"].map((f) => path.join(os.tmpdir(), `diva-test-payer-stop-${f}-${process.pid}.json`));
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
  sendSms.mockReset().mockResolvedValue({ sid: "SM1" });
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

const later = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000);
const reply = async (Body: string, From = `+1${PAYER}`) => {
  const res = await POST(new Request("https://shop.test/api/twilio/inbound", {
    method: "POST", body: new URLSearchParams({ From, Body, MessageSid: "SM_in" }),
  }));
  expect(res.status).toBe(200);
};
const send = (minutes: number) => sendRequestLink(request.id, "maky", later(minutes));
const toPayer = () => sendSms.mock.calls.filter(([to]) => to === PAYER);

describe("quien paga responde STOP sin ser cliente", () => {
  it("el reenvío no sale y lo dice; al pagar queda sin mensajes y sin confirmación", async () => {
    await send(0);
    await reply(" stop\n");
    expect(getByPhone(PAYER)).toBeNull();
    expect(await send(2)).toMatchObject({ outcome: "blocked" });
    expect(toPayer()).toHaveLength(1);

    expect(await settleRequest(request.id, paidSession(request), later(3))).toBe("created");
    expect(getByPhone(PAYER)).toMatchObject({ messagingChannel: "none" });
    expect(toPayer()).toHaveLength(1);
  });

  it("STOP y después START: vuelve a recibir", async () => {
    await reply("STOP");
    await reply("Gracias");
    expect(await send(0)).toMatchObject({ outcome: "blocked" });
    await reply("START");
    expect(await send(2)).toMatchObject({ outcome: "sent" });
    await settleRequest(request.id, paidSession(request), later(3));
    expect(getByPhone(PAYER)).toMatchObject({ messagingChannel: "sms" });
    expect(toPayer()).toHaveLength(2);
  });

  it("STOP, paga y después START: su ficha vuelve a SMS", async () => {
    await reply("STOP");
    await settleRequest(request.id, paidSession(request), later(3));
    await reply("START");
    expect(getByPhone(PAYER)).toMatchObject({ messagingChannel: "sms" });
    expect(phoneOptedOut(PAYER)).toBe(false);
  });

  it("una orden web normal del mismo celular sigue como hoy", async () => {
    await reply("STOP");
    await settleRequest(request.id, paidSession(request), later(3));
    const funeral = (await getOrder(request.orderId))!;
    await saveOrder({
      ...funeral, id: "ord_web", orderNumber: undefined, customerId: undefined, source: "web",
      stripeCheckoutSessionId: undefined, stripePaymentIntentId: undefined,
    });
    await onWebOrderPaid("ord_web");
    expect(getByPhone(PAYER)).toMatchObject({ messagingChannel: "sms" });
    expect(toPayer()).toHaveLength(1);
  });
});

describe("phoneOptedOut", () => {
  const said = (body: string, fromPhone = `1${PAYER}`) => insertInboundMessage({ fromPhone, body });

  it.each(["STOP", "baja", " Unsubscribe "])("%s del celular, con o sin su 1", (word) => {
    said(word);
    for (const phone of [PAYER, `1${PAYER}`, `+1${PAYER}`]) expect(phoneOptedOut(phone)).toBe(true);
    expect(phoneOptedOut("5165550121")).toBe(false);
  });

  it("solo cuenta la palabra sola", () => {
    said("please stop by tomorrow");
    expect(phoneOptedOut(PAYER)).toBe(false);
  });

  it("un START no quita el «sin mensajes» de la ficha", () => {
    const customer = upsertOnOrder({ name: "Pablo", phone: PAYER, orderAt: NOW.toISOString() });
    updateCustomer(customer.id, { messagingChannel: "none" });
    said("STOP");
    said("START");
    expect(phoneOptedOut(PAYER)).toBe(true);
  });

  it("busca por el índice del celular, sin recorrer los mensajes", () => {
    const prepare = vi.spyOn(getDb(), "prepare");
    phoneOptedOut(PAYER);
    const sql = prepare.mock.calls.map(([s]) => s).find((s) => s.includes("inbound_messages"))!;
    prepare.mockRestore();
    const marks = sql.split("?").length - 1;
    const plan = getDb().prepare(`EXPLAIN QUERY PLAN ${sql}`).all(...Array(marks).fill("1")) as { detail: string }[];
    expect(plan.map((p) => p.detail).join()).toContain("idx_inbound_from");
    expect(plan.map((p) => p.detail).join()).not.toMatch(/SCAN inbound_messages/);
  });
});
