// tests/e2e/partner-chat.spec.ts
// A director on a phone and Maky at the computer, at the same time, against a fake
// Twilio. It writes to the test database. The server it uses, also one already
// running, must have been started with only-this-machine.cjs (see playwright.config.ts).
import { DatabaseSync } from "node:sqlite";
import { test, expect as baseExpect } from "@playwright/test";
import { FAKE_TWILIO, signedText, startFakeTwilio } from "./fake-twilio";
import { expectNoOverflow } from "./overflow";

const PASSWORD = process.env.INTAKE_PASSWORD ?? "test-pass";
// The server's own database. Not read from SQLITE_FILE: in someone's shell that can be the shop's.
const DB_FILE = process.env.E2E_SQLITE_FILE ?? "data/diva.e2e.sqlite";
/** A dev server compiles each page and each API route the first time it is used. */
const expect = baseExpect.configure({ timeout: 120_000 });
const PHONE_SIZE = { width: 390, height: 844 };

function inDb<T>(use: (db: DatabaseSync) => T): T {
  const db = new DatabaseSync(DB_FILE);
  try {
    db.exec("PRAGMA busy_timeout = 10000");
    return use(db);
  } finally {
    db.close();
  }
}

const TWILIO_SETTINGS = {
  twilio_account_sid: FAKE_TWILIO.sid,
  twilio_auth_token: FAKE_TWILIO.token,
  twilio_phone_number: FAKE_TWILIO.from,
  twilio_sms_enabled: "true",
  twilio_dry_run: "false",
};

/** The other tests run with texts in test mode: theirs are put back at the end. */
function useFakeTwilio(): () => void {
  const keys = Object.keys(TWILIO_SETTINGS);
  const marks = keys.map(() => "?").join(", ");
  const save = (key: string, value: string) => inDb((db) =>
    db.prepare("INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, ?, ?)").run(key, value, new Date().toISOString()));
  const before = inDb((db) => db.prepare(`SELECT key, value FROM settings WHERE key IN (${marks})`).all(...keys)) as { key: string; value: string }[];
  for (const [key, value] of Object.entries(TWILIO_SETTINGS)) save(key, value);
  return () => {
    inDb((db) => db.prepare(`DELETE FROM settings WHERE key IN (${marks})`).run(...keys));
    for (const { key, value } of before) save(key, value);
  };
}

/** What each side reads, in its language. */
const WORDS = {
  en: {
    mobile: "Mobile number", getCode: "Text me a code", code: "Six-digit code", signIn: "Sign in",
    ask: "Ask about this order", about: "About", message: "Your message", send: "Send", log: "Messages with Maky",
    sections: "Portal sections", messages: "Messages", unread: "1 unread", replyIn: "Reply in the portal:",
    badge: "1 unread texts", reply: "Your reply", sent: "Sent by text", openChat: "See their portal chat", tag: "Funeral home",
  },
  es: {
    mobile: "Número de celular", getCode: "Envíame un código", code: "Código de seis cifras", signIn: "Entrar",
    ask: "Preguntar por este pedido", about: "Sobre", message: "Tu mensaje", send: "Enviar", log: "Mensajes con Maky",
    sections: "Secciones del portal", messages: "Mensajes", unread: "1 sin leer", replyIn: "Responde en el portal:",
    badge: "1 SMS sin leer", reply: "Tu respuesta", sent: "Enviado por SMS", openChat: "Ver su chat del portal", tag: "Funeraria",
  },
} as const;

for (const locale of ["en", "es"] as const) {
  test(`a director asks about an order and Maky answers, in ${locale}`, async ({ page, browser, baseURL }) => {
    test.setTimeout(1_200_000);
    const w = WORDS[locale];
    const twilio = await startFakeTwilio();
    const putBack = useFakeTwilio();
    try {
      const unique = `${Date.now().toString(36)}${locale}`;
      const director = `516555${String(Date.now() % 10_000).padStart(4, "0")}`;
      const slug = `e2e-chat-${unique}`;
      const homeName = `E2E ${unique} Chat Chapel`;
      const question = `Can it arrive before the viewing? ${unique}`;
      const answer = `Yes, it will be there by two. ${unique}`;
      const byText = `Thank you, see you then. ${unique}`;
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());

      // The panel: a home, one person with access, and an order of theirs.
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(`/${locale}/admin/login?next=/${locale}/admin/dashboard`);
      await page.fill("input[type='password']", PASSWORD);
      await page.click("button[type='submit']");
      await page.waitForURL((url) => url.pathname === `/${locale}/admin/dashboard`);
      const address = { street1: "75 Mineola Ave", city: "Roslyn Heights", state: "NY", zip: "11577", country: "US" };
      const created = await page.request.post("/api/admin/funeral-homes", { data: { name: homeName, address } });
      expect(created.ok()).toBe(true);
      const { homes } = (await created.json()) as { homes: { id: string; name: string }[] };
      const { id: homeId } = homes.find((h) => h.name === homeName)!;
      const homeApi = `/api/admin/funeral-homes/${homeId}`;
      expect((await page.request.patch(homeApi, { data: { status: "active", slug, startedOn: today } })).ok()).toBe(true);
      expect((await page.request.post(`${homeApi}/people`, { data: { name: "Dana Director", phone: director, locale } })).ok()).toBe(true);
      const taken = await page.request.post("/api/admin/orders", {
        data: {
          source: "phone",
          customer: { name: "Zenobia Quillfeather", phone: "9175550911", locale: "en", messagingChannel: "none" },
          fulfillment: {
            method: "delivery", address, recipient: { name: "Rosa Alvarez", phone: "5165550178" },
            window: { date: today, slot: "morning" }, cardMessage: "With all our love, always",
          },
          lines: [{ kind: "custom", title: "Standing spray", priceCents: 20_000, qty: 1 }],
          payment: { status: "paid", method: "cash" },
          referralHomeId: homeId,
        },
      });
      expect(taken.status()).toBe(201);
      const { orderId } = (await taken.json()) as { orderId: string };
      const { n: number } = inDb((db) => db.prepare("SELECT order_number AS n FROM orders WHERE id = ?").get(orderId)) as { n: number };

      // A dev server reloads every open page when it compiles a new route: all of them first.
      const threadKey = `partner:${homeId}:${director}`;
      const threadApi = `/api/admin/messages/${encodeURIComponent(threadKey)}`;
      for (const route of [
        `/${locale}/partners`, `/${locale}/partners/${slug}`, `/${locale}/partners/${slug}/orders`, `/${locale}/partners/${slug}/messages`,
        `/${locale}/admin/messages`, "/api/partners/request-code", "/api/partners/verify", `/api/partners/${slug}/messages`,
        `/api/partners/${slug}/messages/read`, "/api/admin/messages", threadApi, `${threadApi}/read`, `${threadApi}/reply`,
        "/api/admin/attention", "/api/admin/customers/lookup", "/api/twilio/inbound",
      ]) await page.request.get(route, { timeout: 0 });
      await page.goto(`/${locale}/admin/dashboard`);
      await page.waitForLoadState("networkidle");
      const alerts = page.getByTestId("sms-widget");
      await expect(alerts.getByText(homeName)).toHaveCount(0);

      // The director signs in with the code that the shop texted.
      const theirs = await browser.newContext({ locale: locale === "es" ? "es-US" : "en-US", viewport: PHONE_SIZE, hasTouch: true });
      const portal = await theirs.newPage();
      await portal.goto(`/${locale}/partners`);
      await portal.waitForLoadState("networkidle");
      await portal.getByLabel(w.mobile).fill(director);
      await portal.getByRole("button", { name: w.getCode }).click();
      await expect.poll(() => twilio.textsTo(director)).toHaveLength(1);
      await portal.getByLabel(w.code).fill(/\d{6}/.exec(twilio.textsTo(director)[0])![0]);
      await portal.getByRole("button", { name: w.signIn }).click();
      await expect(portal).toHaveURL(new RegExp(`/${locale}/partners/${slug}$`));

      // Asks about an order, from Orders. Two taps are one message.
      const sections = portal.getByRole("navigation", { name: w.sections });
      await portal.goto(`/${locale}/partners/${slug}/orders`);
      await portal.waitForLoadState("networkidle");
      await portal.getByRole("link", { name: `${w.ask}: #${number}` }).tap();
      await expect(portal).toHaveURL(new RegExp(`/${locale}/partners/${slug}/messages$`));
      await expect(portal.getByText(`${w.about} #${number}`)).toBeVisible();
      await portal.getByLabel(w.message, { exact: true }).fill(question);
      await portal.getByRole("button", { name: w.send, exact: true }).dblclick();
      const theirLog = portal.getByRole("log", { name: w.log });
      await expect(theirLog.getByText(question)).toHaveCount(1);
      await expect(theirLog.getByText(`${w.about} #${number}`)).toBeVisible();
      await expect(portal.getByLabel(w.message, { exact: true })).toHaveValue("");
      await expectNoOverflow(portal, "the portal's chat");
      await portal.setViewportSize(PHONE_SIZE);
      // They go and look at something else meanwhile.
      await sections.getByRole("link", { name: w.messages }).waitFor();
      await portal.goto(`/${locale}/partners/${slug}`);

      // Maky, in the open Inbox: the alert and the count, without reloading.
      await expect(alerts.getByText(`Dana Director · ${homeName}`)).toBeVisible();
      await expect(alerts.getByText(question)).toHaveCount(1);
      const nav = page.getByLabel(w.badge);
      await expect(alerts.getByTestId("sms-widget-total")).toHaveText("1");
      await expect(nav.first()).toBeVisible();
      await alerts.getByRole("link", { name: homeName }).click();
      const ourLog = page.getByRole("log", { name: `Dana Director · ${homeName}` });
      await expect(ourLog.getByText(question)).toHaveCount(1);
      await expect(ourLog.getByText(`${w.about} #${number}`)).toBeVisible();
      await expect(nav).toHaveCount(0);
      await expectNoOverflow(page, "the open conversation");

      // And answers. Two clicks are one reply and one text, with the way back to the portal.
      await page.getByLabel(w.reply).fill(answer);
      await page.getByRole("button", { name: w.send, exact: true }).dblclick();
      await expect(ourLog.getByText(answer)).toHaveCount(1);
      await expect(ourLog.getByText(w.sent)).toBeVisible();
      expect(twilio.textsTo(director).slice(1)).toEqual([
        `Maky The Diva Flowers: ${answer} ${w.replyIn} ${baseURL}/${locale}/partners/${slug}/messages`,
      ]);

      // The director sees the number in the menu, reads, and it is gone.
      await portal.reload();
      await expect(sections.getByRole("link", { name: w.unread })).toBeVisible();
      await sections.getByRole("link", { name: w.messages }).tap();
      await expect(theirLog.getByText(answer)).toBeVisible();
      await expect(sections.getByRole("link", { name: w.messages, exact: true })).toBeVisible();
      await portal.goto(`/${locale}/partners/${slug}`);
      await expect(sections.getByRole("link", { name: w.messages, exact: true })).toBeVisible();

      // Answering that text instead: an ordinary conversation that says whose number it is.
      const reply = signedText(baseURL!, director, byText);
      const forged = await page.request.post("/api/twilio/inbound", { form: reply.form, headers: { ...reply.headers, "x-twilio-signature": "forged" } });
      expect(forged.status()).toBe(403);
      expect((await page.request.post("/api/twilio/inbound", reply)).status()).toBe(200);
      await page.goto(`/${locale}/admin/messages`);
      const ordinary = page.getByRole("button").filter({ hasText: byText });
      await expect(ordinary).toContainText(homeName);
      await expect(ordinary).not.toContainText(w.tag);
      await ordinary.click();
      await expect(page.getByRole("region").getByText(byText)).toBeVisible();
      await expect(page.getByLabel(w.reply)).toHaveCount(0);
      await page.getByRole("button", { name: new RegExp(w.openChat) }).click();
      await expect(ourLog.getByText(answer)).toBeVisible();
      await expect(ourLog.getByText(byText)).toHaveCount(0);
      // Nor does the portal show it, nor who bought.
      const { messages } = (await (await portal.request.get(`/api/partners/${slug}/messages`)).json()) as { messages: { body: string }[] };
      expect(messages.map((m) => m.body)).toEqual([question, answer]);
      await portal.goto(`/${locale}/partners/${slug}/messages`);
      const html = await portal.content();
      for (const secret of [orderId, "Zenobia Quillfeather", "9175550911"]) expect(html).not.toContain(secret);

      // A conversation longer than its card scrolls inside it: with hidden room in the card, a browser could slide its header away.
      inDb((db) => {
        const at = (i: number) => new Date(Date.now() - (40 - i) * 60_000).toISOString();
        const portalMessage = db.prepare("INSERT INTO partner_messages (id, client_key, home_id, phone, author, body, created_at, read_at) VALUES (?, ?, ?, ?, 'home', ?, ?, ?)");
        const sms = db.prepare("INSERT INTO inbound_messages (id, from_phone, body, created_at, read_at) VALUES (?, ?, ?, ?, ?)");
        for (let i = 0; i < 30; i++) {
          portalMessage.run(`long-${unique}-${i}`, `long-${unique}-${i}`, homeId, director, `Long ${i}`, at(i), at(i));
          sms.run(`long-sms-${unique}-${i}`, `+1${director}`, `Long ${i}`, at(i), at(i));
        }
      });
      for (const [key, role] of [[threadKey, "log"], [director, "region"]] as const) {
        await page.goto(`/${locale}/admin/messages?c=${encodeURIComponent(key)}`);
        const messages = page.getByRole(role, { name: homeName }).or(page.getByRole(role, { name: director }));
        await expect(messages.getByText("Long 29")).toBeVisible();
        for (const size of [PHONE_SIZE, { width: 1280, height: 900 }]) {
          await page.setViewportSize(size);
          expect(await messages.evaluate((el) => el.scrollHeight > el.clientHeight), "the messages do not fit").toBe(true);
          const card = messages.locator("xpath=ancestor::div[contains(@class, 'rounded-admin-card')]");
          expect(await card.evaluate((el) => el.scrollHeight - el.clientHeight), `hidden room in the card, ${role} at ${size.width}px`).toBe(0);
        }
      }

      await theirs.close();
    } finally {
      putBack();
      await twilio.close();
    }
  });
}
