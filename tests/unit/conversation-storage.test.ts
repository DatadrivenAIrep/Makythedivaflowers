import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { upsertOnOrder } from "@/lib/customer-storage";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { addFuneralHome } from "@/lib/funeral-homes";
import * as partners from "@/lib/funeral-partners";
import { setPartnerStatus } from "@/lib/funeral-partners";
import { insertInboundMessage } from "@/lib/inbound-storage";
import { insertMessage, updateMessage } from "@/lib/message-storage";
import { addMessage, threadKey, type Thread } from "@/lib/partner-chat";
import * as people from "@/lib/partner-people";
import { addPerson, removePerson } from "@/lib/partner-people";
import {
  groupConversations,
  listConversations,
  listUnreadConversations,
  markConversationRead,
  conversationThread,
  type RawEvent,
} from "@/lib/conversation-storage";

function ev(p: Partial<RawEvent>): RawEvent {
  return {
    id: "x",
    key: "k",
    phone: "5168512815",
    direction: "out",
    kind: "transactional",
    text: "t",
    at: "2026-08-01T00:00:00Z",
    ...p,
  };
}

describe("groupConversations (pure)", () => {
  it("groups by key, newest first, with the latest preview + direction", () => {
    const out = groupConversations([
      ev({ key: "cus_1", name: "Ana", at: "2026-08-01T00:00:00Z", text: "order received", direction: "out" }),
      ev({ key: "cus_1", name: "Ana", at: "2026-08-03T00:00:00Z", text: "gracias!", direction: "in" }),
      ev({ key: "cus_2", name: "Bob", at: "2026-08-02T00:00:00Z", text: "on the way", direction: "out" }),
    ]);
    expect(out.map((c) => c.key)).toEqual(["cus_1", "cus_2"]); // cus_1 latest is Aug 3
    expect(out[0]).toMatchObject({ name: "Ana", lastPreview: "gracias!", lastDirection: "in", count: 2 });
    expect(out[1]).toMatchObject({ name: "Bob", count: 1 });
  });

  it("fills in a name from a later event when the first event lacks one", () => {
    const out = groupConversations([
      ev({ key: "cus_1", phone: "5168512815", at: "2026-08-01T00:00:00Z" }),
      ev({ key: "cus_1", phone: "5168512815", name: "Ana", at: "2026-08-02T00:00:00Z" }),
    ]);
    expect(out[0].name).toBe("Ana");
  });
});

const DAY = 86_400_000;

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  runMigrations();
});
afterEach(() => {
  closeDb();
  vi.unstubAllEnvs();
});

function seed() {
  const seen = new Date(Date.now() - 10 * DAY).toISOString();
  getDb()
    .prepare(
      `INSERT INTO customers (id, name, phone, email, order_count, first_seen_at, last_seen_at)
       VALUES ('c1', 'Ana', '5168512815', 'ana@x.com', 1, ?, ?)`,
    )
    .run(seen, seen);

  const t1 = new Date(Date.now() - 3 * DAY).toISOString();
  getDb()
    .prepare(
      `INSERT INTO messages (id, order_id, customer_id, channel, template, locale, to_phone,
         to_email, provider_sid, status, error, body, created_at, updated_at)
       VALUES ('m1', 'o1', 'c1', 'sms', 'order_confirmed', 'es', '5168512815', NULL, NULL,
         'sent', NULL, 'Tu pedido fue confirmado', ?, ?)`,
    )
    .run(t1, t1);

  const t2 = new Date(Date.now() - 2 * DAY).toISOString();
  getDb()
    .prepare(
      `INSERT INTO campaigns (id, body_es, body_en, segment, status, recipient_count,
         sent_count, failed_count, created_at, sent_at)
       VALUES ('camp1', 'Oferta especial hoy!', 'Special offer today!', 'sms-marketing',
         'sent', 1, 1, 0, ?, ?)`,
    )
    .run(t2, t2);
  getDb()
    .prepare(
      `INSERT INTO campaign_sends (id, campaign_id, customer_id, phone, status, provider_sid, error, created_at)
       VALUES ('cs1', 'camp1', 'c1', '5168512815', 'sent', NULL, NULL, ?)`,
    )
    .run(t2);

  const t3 = new Date(Date.now() - 1 * DAY).toISOString();
  getDb()
    .prepare(
      `INSERT INTO inbound_messages (id, from_phone, customer_id, body, provider_sid, created_at)
       VALUES ('in1', '5168512815', 'c1', 'gracias!', NULL, ?)`,
    )
    .run(t3);
}

describe("listConversations / conversationThread (DB-backed)", () => {
  it("groups transactional + campaign + inbound rows for the same customer into one conversation", () => {
    seed();
    const list = listConversations();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ key: "c1", name: "Ana", count: 3, lastDirection: "in", lastPreview: "gracias!" });

    const { conversation, thread } = conversationThread("c1");
    expect(conversation).toMatchObject({ key: "c1", count: 3 });
    expect(thread).toHaveLength(3);
    expect(thread.map((t) => t.kind)).toEqual(["transactional", "campaign", "inbound"]);
    expect(thread.map((t) => t.direction)).toEqual(["out", "out", "in"]);
    expect(thread[0]).toMatchObject({ text: "Tu pedido fue confirmado", template: "order_confirmed" });
    expect(thread[1]).toMatchObject({ text: "Oferta especial hoy!" });
    expect(thread[2]).toMatchObject({ text: "gracias!" });
    // chronological (oldest first)
    for (let i = 1; i < thread.length; i++) {
      expect(thread[i - 1].at <= thread[i].at).toBe(true);
    }
  });

  it("returns an empty thread and null conversation for an unknown key", () => {
    seed();
    const { conversation, thread } = conversationThread("nope");
    expect(conversation).toBeNull();
    expect(thread).toEqual([]);
  });

  it("folds a null-customer_id outbound row into the matching customer's thread by last-10 phone", () => {
    // Regression for the SMS inbox fragmentation bug: an outbound transactional
    // message can land with customer_id = NULL (e.g. an exact-digit lookup missed
    // because the order's phone was stored in an 11-digit form), while an inbound
    // reply from the same person resolves customer_id via fuzzy last-10 matching.
    // Without folding, that produces two threads for one person: one keyed by
    // customer id (named), one keyed by bare phone (unnamed).
    const seen = new Date(Date.now() - 10 * DAY).toISOString();
    getDb()
      .prepare(
        `INSERT INTO customers (id, name, phone, email, order_count, first_seen_at, last_seen_at)
         VALUES ('c1', 'Ana', '5168512815', 'ana@x.com', 1, ?, ?)`,
      )
      .run(seen, seen);

    const t1 = new Date(Date.now() - 2 * DAY).toISOString();
    getDb()
      .prepare(
        `INSERT INTO messages (id, order_id, customer_id, channel, template, locale, to_phone,
           to_email, provider_sid, status, error, body, created_at, updated_at)
         VALUES ('m1', 'o1', NULL, 'sms', 'order_confirmed', 'es', '15168512815', NULL, NULL,
           'sent', NULL, 'Tu pedido fue confirmado', ?, ?)`,
      )
      .run(t1, t1);

    const t2 = new Date(Date.now() - 1 * DAY).toISOString();
    getDb()
      .prepare(
        `INSERT INTO inbound_messages (id, from_phone, customer_id, body, provider_sid, created_at)
         VALUES ('in1', '5168512815', 'c1', 'gracias!', NULL, ?)`,
      )
      .run(t2);

    const list = listConversations();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ key: "c1", name: "Ana", count: 2 });
  });
});

describe("conversationThread MMS", () => {
  it("outbound MMS rows expose a relative mediaUrl", () => {
    const tok = "c".repeat(32);
    // No customer row for this phone → the conversation key is the last 10 digits.
    const id = insertMessage({
      orderId: "o1", channel: "sms", template: "delivered", locale: "es",
      toPhone: "+15165550100", mediaUrl: `https://makythedivaflowers.com/api/delivery-photo/${tok}`,
    });
    updateMessage(id, { status: "sent", body: "¡Entregado!" });
    const { thread } = conversationThread("5165550100");
    expect(thread.find((m) => m.id === id)?.mediaUrl).toBe(`/api/delivery-photo/${tok}`);
  });
});

describe("the payment link of a funeral home's request", () => {
  const at = (n: number) => `2027-01-05T15:0${n}:00.000Z`;
  function request(payerPhone: string) {
    const db = getDb();
    db.prepare("INSERT INTO funeral_homes (id, name, address_json, created_at) VALUES ('h1', 'Funeraria Uno', '{}', ?)").run(at(0));
    db.prepare(
      `INSERT INTO partner_requests (id, code, client_key, home_id, person_id, payer_name, payer_phone, locale, consent_at,
         lines_json, titles_json, totals_json, fulfillment_json, window_date, window_time, order_id, created_at, updated_at)
       VALUES ('r1', 'AbCdEfGh', 'k1', 'h1', 'p1', 'Pablo Ejemplo', ?, 'es', ?, '[]', '[]', '{}', '{}', '2027-01-08', '14:00', 'do_x', ?, ?)`,
    ).run(payerPhone, at(0), at(0), at(0));
    const send = db.prepare("INSERT INTO partner_request_sends (id, request_id, status, error, body, actor, created_at) VALUES (?, 'r1', ?, ?, ?, 'maky', ?)");
    send.run("s1", "failed", "21211", "falló", at(1));
    send.run("s2", "sending", "ECONNRESET", "sin confirmar", at(2));
    send.run("s3", "skipped", "opted_out", "omitido", at(3));
    send.run("s4", "sent", "dry_run", "de prueba", at(4));
    send.run("s5", "sent", null, "el link", at(5));
  }

  it("shows only what really went out, in the payer's thread", () => {
    request("5165550120");
    expect(conversationThread("5165550120").thread).toEqual([
      { id: "s5", direction: "out", kind: "transactional", text: "el link", template: "partner_request", status: "sent", at: at(5) },
    ]);
  });

  it("names a payer who is not a customer yet, also when they reply", () => {
    request("5165550120");
    expect(listConversations().map((c) => [c.key, c.name])).toEqual([["5165550120", "Pablo Ejemplo"]]);
    getDb().prepare("INSERT INTO inbound_messages (id, from_phone, body, created_at) VALUES ('in1', '+15165550120', 'gracias', ?)").run(at(6));
    expect(listUnreadConversations().map((c) => c.name)).toEqual(["Pablo Ejemplo"]);
    expect(listConversations().map((c) => c.name)).toEqual(["Pablo Ejemplo"]);
  });

  it("does not name anyone after a link that never went out", () => {
    request("5165550120");
    getDb().prepare("DELETE FROM partner_request_sends WHERE id = 's5'").run();
    getDb().prepare("INSERT INTO inbound_messages (id, from_phone, body, created_at) VALUES ('in1', '+15165550120', 'hola', ?)").run(at(6));
    expect(listConversations().map((c) => c.name)).not.toContain("Pablo Ejemplo");
  });

  it("joins the thread of a payer who is already a customer, under the customer's name", () => {
    seed();
    request("5168512815");
    expect(listConversations()[0].name).toBe((getDb().prepare("SELECT name FROM customers WHERE id = 'c1'").get() as { name: string }).name);
    expect(conversationThread("c1").thread.map((m) => m.id)).toContain("s5");
    expect(listConversations()).toHaveLength(1);
  });
});

describe("a funeral home's chat", () => {
  const PHONE = "5165550130";
  const T = (n: number) => new Date(Date.UTC(2027, 0, 5, 15, n));
  let mine: Thread;
  let person: string;
  const say = (body: string, n: number, author: "home" | "shop" = "home", t = mine) =>
    addMessage(t, { author, body, clientKey: crypto.randomUUID() }, T(n)).message.id;
  function home(name: string) {
    const address = { street1: "1 Main St", city: "Mineola", state: "NY", zip: "11501", country: "US" as const };
    return setPartnerStatus(addFuneralHome({ name, address }).id, "active", "2027-01-01").id;
  }
  function inbound(body: string, n: number, customerId?: string) {
    vi.setSystemTime(T(n));
    return insertInboundMessage({ fromPhone: `+1${PHONE}`, customerId, body });
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] }).setSystemTime(T(0));
    mine = { homeId: home("Funeraria Uno"), phone: PHONE };
    person = addPerson(mine.homeId, { name: "Dora Ejemplo", phone: PHONE, locale: "es" }).id;
  });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it("a director who is also a customer has two conversations, and reading one leaves the other", () => {
    const customer = upsertOnOrder({ name: "Dora Clienta", phone: PHONE, orderAt: T(0).toISOString() });
    inbound("Mi pedido personal", 1, customer.id);
    say("Del portal", 2);
    const last = say("Otra del portal", 3);
    const partner = { homeId: mine.homeId, canReply: true };
    const homes = [{ name: "Funeraria Uno", key: threadKey(mine) }];
    expect(listConversations()).toEqual([
      { key: threadKey(mine), name: "Dora Ejemplo · Funeraria Uno", phone: PHONE, lastAt: T(3).toISOString(),
        lastPreview: "Otra del portal", lastDirection: "in", count: 2, unread: 2, partner },
      { key: customer.id, name: "Dora Clienta", phone: PHONE, customerId: customer.id, lastAt: T(1).toISOString(),
        lastPreview: "Mi pedido personal", lastDirection: "in", count: 1, unread: 1, homes },
    ]);
    expect(listUnreadConversations()).toEqual([
      { key: threadKey(mine), name: "Dora Ejemplo · Funeraria Uno", phone: PHONE, unread: 2, lastAt: T(3).toISOString(),
        lastPreview: "Otra del portal", lastId: last, partner },
      { key: customer.id, name: "Dora Clienta", phone: PHONE, unread: 1, lastAt: T(1).toISOString(),
        lastPreview: "Mi pedido personal", lastId: expect.any(String) },
    ]);
    expect(conversationThread(customer.id).thread.map((m) => m.text)).toEqual(["Mi pedido personal"]);
    expect(conversationThread(customer.id).conversation?.homes).toEqual(homes);

    expect(markConversationRead(customer.id)).toBe(1);
    expect(listUnreadConversations().map((c) => c.key)).toEqual([threadKey(mine)]);
    inbound("Otro SMS", 4, customer.id);
    expect(markConversationRead(threadKey(mine), last)).toBe(2);
    expect(listUnreadConversations().map((c) => c.key)).toEqual([customer.id]);
  });

  it("an SMS answer lands in the normal conversation of a number nobody knows, with every home it is in", () => {
    const other = home("Funeraria Dos");
    addPerson(other, { name: "Dora E.", phone: PHONE, locale: "es" });
    say("Del portal", 1);
    inbound("Contesto por SMS", 2);
    const normal = listConversations().find((c) => c.key === PHONE);
    expect(normal).toMatchObject({ lastPreview: "Contesto por SMS", count: 1, homes: [
      { name: "Funeraria Dos", key: threadKey({ homeId: other, phone: PHONE }) }, { name: "Funeraria Uno", key: threadKey(mine) },
    ] });
    expect(conversationThread(threadKey(mine)).thread.map((m) => m.text)).toEqual(["Del portal"]);
  });

  it("shows both sides, what it is about, and nothing of the SMS on what the home wrote", () => {
    const a = say("Hola", 1);
    const b = say("Dime", 2, "shop");
    getDb().prepare("UPDATE partner_messages SET about_label = '#4821' WHERE id = ?").run(a);
    getDb().prepare("UPDATE partner_messages SET sms_status = 'skipped', sms_error = 'opted_out' WHERE id = ?").run(b);
    const { conversation, thread } = conversationThread(threadKey(mine));
    expect(conversation).toMatchObject({ key: threadKey(mine), count: 2, unread: 1, lastDirection: "out", lastPreview: "Dime" });
    expect(thread).toEqual([
      { id: a, direction: "in", kind: "partner", text: "Hola", about: "#4821", at: T(1).toISOString() },
      { id: b, direction: "out", kind: "partner", text: "Dime", status: "skipped", at: T(2).toISOString() },
    ]);
  });

  it("without access the thread stays, by name, but takes no reply, and the customer loses the label", () => {
    say("Hola", 1);
    inbound("SMS", 2);
    removePerson(mine.homeId, person);
    const [normal, thread] = listConversations();
    expect(thread).toMatchObject({ name: "Dora Ejemplo · Funeraria Uno", partner: { canReply: false } });
    expect(normal).not.toHaveProperty("homes");
    // Added again under another name.
    addPerson(mine.homeId, { name: "Dora Nueva", phone: PHONE, locale: "es" });
    expect(listConversations()[1]).toMatchObject({ name: "Dora Nueva · Funeraria Uno", partner: { canReply: true } });
    setPartnerStatus(mine.homeId, "ended", "2027-01-05");
    expect(listConversations()[1].partner?.canReply).toBe(true);
    vi.setSystemTime(new Date("2028-01-05T15:00:00Z"));
    expect(listConversations()[1].partner?.canReply).toBe(false);
  });

  it("marks up to what was on screen, and nothing without it", () => {
    const seen = say("Una", 1);
    say("Dos", 1);
    expect(markConversationRead(threadKey(mine))).toBe(0);
    expect(markConversationRead(threadKey(mine), seen)).toBe(1);
    expect(listUnreadConversations()).toMatchObject([{ unread: 1, lastPreview: "Dos" }]);
  });

  it("someone nobody has written to yet opens as an empty conversation, and is not in the list", () => {
    const { conversation, thread } = conversationThread(threadKey(mine));
    expect(conversation).toMatchObject({
      key: threadKey(mine), name: "Dora Ejemplo · Funeraria Uno", phone: PHONE, count: 0, unread: 0,
      partner: { homeId: mine.homeId, canReply: true },
    });
    expect(thread).toEqual([]);
    expect(listConversations()).toEqual([]);
    expect(listUnreadConversations()).toEqual([]);
    // Once the portal closes they are still on the home's card, but take no reply.
    setPartnerStatus(mine.homeId, "ended", "2027-01-05");
    vi.setSystemTime(new Date("2028-01-05T15:00:00Z"));
    expect(conversationThread(threadKey(mine)).conversation?.partner?.canReply).toBe(false);
  });

  it("a number or a home nobody knows, or someone removed without a word, is null and empty", () => {
    removePerson(mine.homeId, person);
    for (const key of [threadKey(mine), threadKey({ ...mine, phone: "5165550199" }), `partner:fh_nope:${PHONE}`, `partner:${mine.homeId}:12`, "partner:"]) {
      expect(conversationThread(key)).toEqual({ conversation: null, thread: [] });
    }
  });

  it("opening one thread reads only that one, and each row's home once", () => {
    const other = { homeId: home("Funeraria Dos"), phone: PHONE };
    addPerson(other.homeId, { name: "Dora E.", phone: PHONE, locale: "es" });
    say("Hola", 1);
    say("Otra", 2, "home", other);
    const readPartner = vi.spyOn(partners, "readPartner");
    expect(conversationThread(threadKey(mine)).conversation?.lastPreview).toBe("Hola");
    expect(readPartner.mock.calls).toEqual([[mine.homeId]]);
    readPartner.mockClear();
    listUnreadConversations();
    expect(readPartner.mock.calls.map(([id]) => id).sort()).toEqual([mine.homeId, other.homeId].sort());
  });

  it("the alerts, asked for all day, do not look up whose portal each customer gets into", () => {
    inbound("SMS", 1);
    const homesByPhone = vi.spyOn(people, "homesByPhone");
    expect(listUnreadConversations()).toHaveLength(1);
    expect(homesByPhone).not.toHaveBeenCalled();
    listConversations();
    expect(homesByPhone).toHaveBeenCalledTimes(1);
  });

  it("a chat that cannot be read leaves the customers alone and logs only a code", () => {
    say("MENSAJE-PRIVADO", 1);
    inbound("Un cliente", 2);
    const unread = listUnreadConversations().filter((c) => !c.partner);
    getDb().exec("DROP TABLE partner_messages");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(listConversations()).toMatchObject([{ key: PHONE, homes: [{ name: "Funeraria Uno" }] }]);
    expect(listUnreadConversations()).toEqual(unread);
    expect(conversationThread(PHONE).thread).toHaveLength(1);
    expect(conversationThread(threadKey(mine))).toEqual({ conversation: null, thread: [] });
    getDb().exec("DROP TABLE funeral_home_people");
    expect(listConversations().map((c) => c.key)).toEqual([PHONE]);
    for (const [line] of log.mock.calls) {
      expect(JSON.parse(line)).toEqual({ event: "partner_chat_read_failed", error: "ERR_SQLITE_ERROR" });
    }
    expect(log).toHaveBeenCalled();
  });
});
