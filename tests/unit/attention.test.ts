import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { createInquiry, acknowledge } from "@/lib/inquiry-storage-db";
import { getAttention } from "@/lib/attention";
import { insertInboundMessage } from "@/lib/inbound-storage";
import { addMessage, threadKey } from "@/lib/partner-chat";
import { addPerson } from "@/lib/partner-people";
import { buildTvBoard } from "@/lib/tv-board";
import { getPartner } from "@/lib/funeral-partners";
import { settleRequest } from "@/lib/partner-request-paid";
import { cancelRequest } from "@/lib/partner-request-checkout";
import { createRequest, type PartnerRequest } from "@/lib/partner-requests";
import { requestInputSchema } from "@/schemas/partner-request";
import { ROSLYN, partner } from "../helpers/funeral-sales";
import { HEART, NOW, PAYER, paidSession, seenTotal, sentRequest } from "../helpers/partner-request";

vi.mock("@/lib/stripe-server", () => ({ stripe: { checkout: { sessions: {} } } }));
vi.mock("@/lib/twilio-server", () => ({ sendSms: vi.fn() }));
vi.mock("@/lib/order-notifications", () => ({ notifyOrderPaid: vi.fn(async () => {}) }));

const FILES = ["orders", "print"].map((f) => path.join(os.tmpdir(), `diva-test-attention-${f}-${process.pid}.json`));

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  runMigrations();
  vi.useFakeTimers().setSystemTime(new Date("2026-05-25T14:00:00Z"));
});
afterEach(() => { vi.useRealTimers(); closeDb(); vi.unstubAllEnvs(); });

function seedWebOrder(id: string) {
  getDb().prepare(
    `INSERT INTO orders (id, locale, source, recipient_name, recipient_phone, contact_phone,
       fulfillment_method, window_date, lines_json, subtotal_cents, delivery_cents, tax_cents,
       total_cents, fulfillment_status, payment_status, created_at, updated_at)
     VALUES (?, 'es', 'web', 'Maria', '555', '555', 'delivery', '2026-05-26', '[]',
       0,0,0,0, 'pending', 'paid', '2026-05-25T13:00:00Z', '2026-05-25T13:00:00Z')`,
  ).run(id);
}

it("aggregates pending orders + unacked leads + unacked contacts with counts", async () => {
  seedWebOrder("o1"); // qualifies as web_unacknowledged
  createInquiry({ id: "w1", type: "wedding", contactName: "Ana", contactEmail: "a@x.com", contactPhone: "1", sourceChannel: "web" });
  createInquiry({ id: "c1", type: "contact", contactName: "Luis", contactEmail: "l@x.com", contactPhone: "", sourceChannel: "web" });
  createInquiry({ id: "w2", type: "wedding", contactName: "Bea", contactEmail: "b@x.com", contactPhone: "1", sourceChannel: "web" });
  acknowledge("w2"); // excluded

  const snap = await getAttention();
  expect(snap.counts).toEqual({ orders: 1, inquiries: 1, contacts: 1, sms: 0, partnerRequests: 0, total: 3 });
  expect(snap.items.find((i) => i.id === "o1")?.kind).toBe("order");
  expect(snap.items.find((i) => i.id === "c1")?.label).toBe("Contacto · Luis");
});

it("labels a funeral-home order", async () => {
  seedWebOrder("f1");
  getDb().prepare("UPDATE orders SET source = 'funeral-home' WHERE id = 'f1'").run();
  const snap = await getAttention();
  expect(snap.items.find((i) => i.id === "f1")?.label).toBe("Orden funeraria · Maria");
});

describe("a funeral home's order that nobody has paid", () => {
  // Due on January 8 at 14:00 in New York.
  const see = async (iso: string) => {
    vi.setSystemTime(new Date(iso));
    const { items, counts } = await getAttention();
    expect(counts.partnerRequests).toBe(items.filter((i) => i.kind === "partner_request").length);
    return items.filter((i) => i.kind === "partner_request").map((i) => i.label);
  };
  const TODAY = ["Sin pagar · Funeraria Peñaranda · hoy 2:00 p.m."];
  const TOMORROW = ["Sin pagar · Funeraria Peñaranda · mañana 2:00 p.m."];
  let request: PartnerRequest;
  beforeEach(() => {
    vi.stubEnv("ORDER_STORAGE_FILE", FILES[0]);
    vi.stubEnv("PRINT_QUEUE_FILE", FILES[1]);
    vi.setSystemTime(NOW);
    request = sentRequest();
  });
  afterEach(() => { for (const f of FILES) fs.rmSync(f, { force: true }); });

  it("shows from the day before, on New York's calendar, until it can no longer be paid", async () => {
    expect(await see("2027-01-07T04:59:00Z")).toEqual([]); // the 6th, 23:59
    expect(await see("2027-01-07T05:00:00Z")).toEqual(TOMORROW);
    expect(await see("2027-01-08T04:30:00Z")).toEqual(TOMORROW); // the 7th, 23:30
    expect(await see("2027-01-08T05:00:00Z")).toEqual(TODAY);
    expect(await see("2027-01-08T18:59:00Z")).toEqual(TODAY);
    expect(await see("2027-01-08T19:00:00Z")).toEqual([]);
  });

  it("at 23:30 in New York, what is due that night is still due today", async () => {
    const body = {
      clientKey: crypto.randomUUID(), lines: [HEART], recipientName: "Luis Ejemplo", address: ROSLYN, date: "2027-01-06",
      time: "23:45", payerName: "Ana Ejemplo", payerPhone: PAYER, payerLocale: "en", consent: true,
    };
    createRequest(getPartner(request.homeId)!, request.personId, requestInputSchema.parse({ ...seenTotal(body), ...body }), NOW);
    expect(await see("2027-01-07T04:30:00Z")).toEqual(["Sin pagar · Funeraria Peñaranda · hoy 11:45 p.m."]);
  });

  it("opens the home's page and counts in the panel's total", async () => {
    vi.setSystemTime(new Date("2027-01-08T15:00:00Z"));
    const { items, counts } = await getAttention();
    expect(items).toEqual([{
      kind: "partner_request", id: `partner_request:${request.id}`, createdAt: NOW.toISOString(), label: TODAY[0],
      href: `/admin/funeral-homes/${request.homeId}`,
    }]);
    expect(counts).toEqual({ orders: 0, inquiries: 0, contacts: 0, sms: 0, partnerRequests: 1, total: 1 });
  });

  it("comes before the rest, the first one due first", async () => {
    sentRequest({ date: "2027-01-07", time: "23:00" });
    createInquiry({ id: "c1", type: "contact", contactName: "Luis", contactEmail: "l@x.com", contactPhone: "", sourceChannel: "web" });
    vi.setSystemTime(new Date("2027-01-07T15:00:00Z"));
    expect((await getAttention()).items.map((i) => i.label)).toEqual([
      "Sin pagar · Funeraria Peñaranda · hoy 11:00 p.m.", TOMORROW[0], "Contacto · Luis",
    ]);
  });

  it("a request that cannot be read does not take the rest of the notices with it", async () => {
    createInquiry({ id: "c1", type: "contact", contactName: "Luis", contactEmail: "l@x.com", contactPhone: "", sourceChannel: "web" });
    getDb().prepare("UPDATE partner_requests SET fulfillment_json = '{Rosa' WHERE id = ?").run(request.id);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.setSystemTime(new Date("2027-01-08T15:00:00Z"));
    const { items, counts } = await getAttention();
    expect(items.map((i) => i.id)).toEqual(["c1"]);
    expect(counts).toMatchObject({ contacts: 1, partnerRequests: 0, total: 1 });
    expect(log.mock.calls).toEqual([[JSON.stringify({ event: "attention_partner_requests_failed", error: "SyntaxError" })]]);
    log.mockRestore();
  });

  it("goes away once it is paid or canceled", async () => {
    const canceled = sentRequest();
    expect(await see("2027-01-08T15:00:00Z")).toHaveLength(2);
    await cancelRequest(canceled.id, "maky");
    expect(await see("2027-01-08T15:00:00Z")).toHaveLength(1);
    await settleRequest(request.id, paidSession(request));
    expect(await see("2027-01-08T15:00:00Z")).toEqual([]);
  });
});

describe("what a funeral home writes in the portal", () => {
  const PHONE = "5165550130";
  function start() {
    const homeId = partner("Funeraria Uno");
    addPerson(homeId, { name: "Dora Ejemplo", phone: PHONE, locale: "es" });
    return { homeId, phone: PHONE };
  }

  it("counts with the SMS, and each new message changes the id so it rings again", async () => {
    const mine = start();
    const say = (body: string) => addMessage(mine, { author: "home", body, clientKey: crypto.randomUUID() }).message;
    insertInboundMessage({ fromPhone: "5165550001", body: "hola" });
    vi.setSystemTime(new Date("2026-05-25T14:01:00Z"));
    const first = say("Una");
    const item = {
      kind: "sms", createdAt: first.at, label: "Funeraria · Dora Ejemplo · Funeraria Uno", conversationKey: threadKey(mine),
    };
    let snap = await getAttention();
    expect(snap.items[0]).toEqual({ ...item, id: `sms:${first.id}`, preview: "Una", count: 1 });
    expect(snap.items[1].label).toBe("SMS · (516) 555-0001");
    expect(snap.counts).toEqual({ orders: 0, inquiries: 0, contacts: 0, sms: 2, partnerRequests: 0, total: 2 });

    const second = say("Dos");
    addMessage(mine, { author: "shop", body: "Respuesta", clientKey: crypto.randomUUID() });
    snap = await getAttention();
    expect(snap.items[0]).toEqual({ ...item, id: `sms:${second.id}`, preview: "Dos", count: 2 });
    expect(snap.counts.sms).toBe(2);

    // The workshop's TV gets them as it gets an SMS.
    const { attention } = await buildTvBoard(new Date());
    expect([attention.items, attention.counts]).toEqual([snap.items, snap.counts]);
  });

  it("one that cannot be read does not take the customers' SMS with it", async () => {
    addMessage(start(), { author: "home", body: "MENSAJE-PRIVADO", clientKey: crypto.randomUUID() });
    insertInboundMessage({ fromPhone: "5165550001", body: "hola" });
    getDb().exec("DROP TABLE partner_messages");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await getAttention()).counts).toMatchObject({ sms: 1, total: 1 });
    expect(log.mock.calls).toEqual([[JSON.stringify({ event: "partner_chat_read_failed", error: "ERR_SQLITE_ERROR" })]]);
    log.mockRestore();
  });
});
