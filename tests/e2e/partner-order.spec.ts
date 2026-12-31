// tests/e2e/partner-order.spec.ts
// From what a director puts together to a paid order, against a fake Stripe. It
// writes to the test database. The server it uses, also one already running, must
// have been started with only-this-machine.cjs (see playwright.config.ts).
import { createHmac } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { test, expect as baseExpect, type Page } from "@playwright/test";
import { signedEvent, startFakeStripe, type Session } from "./fake-stripe";
import { expectNoOverflow } from "./overflow";

const PASSWORD = process.env.INTAKE_PASSWORD ?? "test-pass";
const SECRET = process.env.INTAKE_SESSION_SECRET ?? "test-secret-32-chars-minimum-1234";
// The server's own database. Not read from SQLITE_FILE: in someone's shell that can be the shop's.
const DB_FILE = process.env.E2E_SQLITE_FILE ?? "data/diva.e2e.sqlite";
/** A dev server compiles each page and each API route the first time it is used. */
const expect = baseExpect.configure({ timeout: 120_000 });

type Row = Record<string, string | number | null>;

function inDb<T>(use: (db: DatabaseSync) => T): T {
  const db = new DatabaseSync(DB_FILE);
  try {
    db.exec("PRAGMA busy_timeout = 10000");
    return use(db);
  } finally {
    db.close();
  }
}
const one = (sql: string, ...values: string[]) => inDb((db) => db.prepare(sql).get(...values)) as Row;
const requestBy = (code: string) => one("SELECT * FROM partner_requests WHERE code = ?", code);

/** Everything a payment leaves behind, to see that repeating it leaves nothing else. */
function traces(orderId: string, phone: string): Row {
  return inDb((db) => {
    const count = (table: string, column: string, value: string) =>
      (db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${column} = ?`).get(value) as { n: number }).n;
    return {
      orders: count("orders", "id", orderId),
      payments: count("payments", "order_id", orderId),
      sheets: count("print_jobs", "order_id", orderId),
      commissions: count("order_referrals", "order_id", orderId),
      messages: count("messages", "order_id", orderId),
      stamps: count("loyalty_sync", "order_id", orderId),
      customers: count("customers", "phone", phone),
      bought: (db.prepare("SELECT order_count AS n FROM customers WHERE phone = ?").get(phone) as { n: number } | undefined)?.n ?? 0,
      allOrders: (db.prepare("SELECT COUNT(*) AS n FROM orders").get() as { n: number }).n,
    };
  });
}

/** The code went by text message, which nobody can read here, so a known one takes its place. */
async function signIn(page: Page, phone: string) {
  await page.goto("/en/partners");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("button", { name: "Text me a code" }).click();
  await expect(page.getByLabel("Six-digit code")).toBeVisible();
  // The code is saved after the answer is out: written before that, it would be overwritten.
  await expect.poll(() => one("SELECT 1 FROM partner_login_codes WHERE phone = ?", phone)).toBeTruthy();
  const key = createHmac("sha256", SECRET).update("diva-partner-code-v1").digest();
  const hash = createHmac("sha256", key).update(`${phone}:135790`).digest("hex");
  inDb((db) => db.prepare("UPDATE partner_login_codes SET code_hash = ? WHERE phone = ?").run(hash, phone));
  await page.getByLabel("Six-digit code").fill("135790");
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("a director's order: put together, paid by the family, and one order in the shop", async ({ page, browser, baseURL }) => {
  test.setTimeout(1_200_000);
  const stripe = await startFakeStripe();

  const unique = Date.now().toString(36);
  const last4 = String(Date.now() % 10_000).padStart(4, "0");
  const director = `516555${last4}`;
  const payer = `917555${last4}`;
  const slug = `e2e-order-${unique}`;
  const homeName = `E2E ${unique} Order Chapel`;
  const shopDay = (offset: number) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(Date.now() + offset * 86_400_000));
  const dueDate = shopDay(3);

  // The panel: a home with an agreement and one person with access.
  await page.goto("/en/admin/login?next=/en/admin/dashboard");
  await page.fill("input[type='password']", PASSWORD);
  await page.click("button[type='submit']");
  await page.waitForURL((url) => url.pathname === "/en/admin/dashboard");
  const address = { street1: "75 Mineola Ave", city: "Roslyn Heights", state: "NY", zip: "11577", country: "US" };
  const created = await page.request.post("/api/admin/funeral-homes", { data: { name: homeName, address } });
  expect(created.ok()).toBe(true);
  const { homes } = (await created.json()) as { homes: { id: string; name: string }[] };
  const { id: homeId } = homes.find((h) => h.name === homeName)!;
  const homeApi = `/api/admin/funeral-homes/${homeId}`;
  expect((await page.request.patch(homeApi, { data: { status: "active", slug, startedOn: shopDay(-40) } })).ok()).toBe(true);
  expect((await page.request.post(`${homeApi}/people`, { data: { name: "Dana Director", phone: director, locale: "en" } })).ok()).toBe(true);

  // A dev server reloads every open page when it compiles a new route: all of them first.
  const portalApi = `/api/partners/${slug}`;
  for (const route of [
    "/en/partners", `/en/partners/${slug}`, `/en/partners/${slug}/new`, `/en/partners/${slug}/orders`, "/p/none", "/p/none/pay",
    `${portalApi}/summary`, `${portalApi}/orders`, `${portalApi}/requests`, `${portalApi}/catalog`, `${portalApi}/requests/none/cancel`,
    "/api/partners/request-code", "/api/partners/verify", "/api/stripe/webhook", "/api/admin/orders/none/sheet",
    "/api/admin/orders/none/referral", "/api/admin/orders/none/fulfillment", "/api/admin/orders/queue",
  ]) await page.request.get(route, { timeout: 0 });

  const theirs = await browser.newContext({ locale: "en-US" });
  const portal = await theirs.newPage();
  await signIn(portal, director);
  await expect(portal).toHaveURL(new RegExp(`/en/partners/${slug}$`));

  /** From the flowers to the link, as a director does it. Gives back the code of the link. */
  async function putTogether(honored: string): Promise<string> {
    await portal.goto(`/en/partners/${slug}/new`);
    await portal.waitForLoadState("networkidle");
    await portal.getByRole("button", { name: /^Choose: / }).first().click();
    await expectNoOverflow(portal, "the flowers");
    await portal.getByRole("button", { name: "Continue" }).click();
    await portal.getByLabel(/^In memory of/).fill(honored);
    await portal.getByLabel(/^Day/).fill(dueDate);
    await portal.getByLabel(/^Time/).fill("14:00");
    await portal.getByLabel(/^Card message/).fill("With all our love, always");
    await portal.getByRole("button", { name: "Continue" }).click();
    await portal.getByLabel(/^Name of the person who pays/).fill("Zenobia Quillfeather");
    await portal.getByLabel(/^Their mobile/).fill(payer);
    await portal.getByRole("checkbox").check();
    await portal.getByRole("button", { name: "Review the order" }).click();
    await expect(portal.getByRole("table")).toContainText("Total");
    await expectNoOverflow(portal, "the review");
    // A double tap is one order.
    await portal.getByRole("button", { name: "Send link to the family" }).dblclick();
    await expect(portal.getByTestId("order-sent")).toBeVisible();
    const { requests } = (await (await portal.request.get(`${portalApi}/requests`)).json()) as {
      requests: { recipientName: string; payUrl: string }[];
    };
    const mine = requests.filter((r) => r.recipientName === honored);
    expect(mine).toHaveLength(1);
    // Never the shop's real address.
    expect(mine[0].payUrl.startsWith(`${baseURL}/p/`)).toBe(true);
    return mine[0].payUrl.split("/p/")[1];
  }
  const send = async (session: Session) => {
    const { data, headers } = signedEvent("checkout.session.completed", session);
    return (await page.request.post("/api/stripe/webhook", { data, headers })).status();
  };
  const sessionOf = (code: string) => stripe.sessions.find((s) => s.metadata.requestId === requestBy(code).id)!;

  const family = await (await browser.newContext({ locale: "en-US" })).newPage();
  const honored = `Rosa Alvarez ${unique}`;
  const code = await putTogether(honored);
  const request = requestBy(code);
  const orderId = String(request.order_id);
  const totals = JSON.parse(String(request.totals_json)) as { subtotalCents: number; totalCents: number };
  const money = (cents: number) => `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })}`;
  // Not an order yet: nothing to print, nothing in the queue.
  expect(traces(orderId, payer)).toMatchObject({ orders: 0, sheets: 0, payments: 0 });

  // The family. Looking at the page does not open a charge; two taps open one.
  const opened = await family.goto(`/p/${code}`);
  expect(opened!.headers()["cache-control"]).toContain("no-store");
  await expect(family.getByRole("heading", { level: 1 })).toContainText(homeName);
  await expect(family.getByText(honored)).toBeVisible();
  await expectNoOverflow(family, "the family's page");
  expect(stripe.sessions).toHaveLength(0);
  const taps = await Promise.all([1, 2].map(() => page.request.post(`/p/${code}/pay`, { maxRedirects: 0 })));
  expect(taps.map((r) => r.status())).toEqual([303, 303]);
  expect(taps[0].headers().location).toBe(taps[1].headers().location);
  await family.getByRole("button", { name: /^Pay / }).click();
  await expect(family.getByText(`$${(totals.totalCents / 100).toFixed(2)}`)).toBeVisible();
  expect(stripe.sessions).toHaveLength(1);
  await family.getByRole("button", { name: "Pay with card" }).click();
  await expect(family.getByRole("heading", { name: "Confirming your payment" })).toBeVisible();
  const session = sessionOf(code);
  expect(session).toMatchObject({ amount_total: totals.totalCents, payment_method_types: ["card"], locale: "en" });
  const forged = signedEvent("checkout.session.completed", session);
  expect((await page.request.post("/api/stripe/webhook", {
    data: forged.data, headers: { ...forged.headers, "stripe-signature": "t=1,v1=00" },
  })).status()).toBe(400);
  expect(await send(session)).toBe(200);
  await expect(family.getByRole("heading", { name: "Payment received" })).toBeVisible();
  const { order_number: number } = one("SELECT order_number FROM orders WHERE id = ?", orderId);
  await expect(family.getByText(`#${number}`)).toBeVisible();
  expect(await family.content()).not.toContain(orderId);

  // The shop: pending before anyone opens it.
  await page.reload();
  const card = page.getByRole("listitem").filter({ hasText: honored }).filter({ hasText: "New funeral home order" });
  await expect(card).toBeVisible();
  await expect(card.getByRole("button", { name: "Open detail" })).toBeVisible();

  // Stripe repeats itself: nothing doubles.
  const after = traces(orderId, payer);
  expect(after).toMatchObject({ orders: 1, payments: 1, sheets: 1, commissions: 1, stamps: 0, customers: 1, bought: 1 });
  expect(await send(session)).toBe(200);
  expect(traces(orderId, payer)).toEqual(after);

  // Its detail and its sheet.
  await card.getByRole("button", { name: "Open detail" }).click();
  await expect(page.getByText(`${homeName} put this order together in its portal and sent the link to the family. It earns commission.`)).toBeVisible();
  const sheet = await page.request.get(`/api/admin/orders/${orderId}/sheet`);
  expect(sheet.ok()).toBe(true);
  const sheetHtml = await sheet.text();
  for (const text of [honored, "With all our love, always", "75 Mineola Ave", `#${number}`]) expect(sheetHtml).toContain(text);

  // Changing whose commission it is asks first.
  const pick = page.getByLabel("Funeral home that referred it");
  await pick.selectOption("");
  const dialog = page.getByRole("dialog").filter({ hasText: "Change the referral" });
  await expect(dialog).toContainText(`${homeName} loses the commission on this order.`);
  await dialog.getByRole("button", { name: "Keep it" }).click();
  await expect(pick).toHaveValue(homeId);

  // The home: a commission of 20% on the flowers, and nothing about who paid but what it typed.
  const commission = money(Math.round(totals.subtotalCents * 0.2));
  await portal.goto(`/en/partners/${slug}/orders`);
  const row = portal.getByRole("listitem").filter({ hasText: honored });
  await expect(row).toContainText(`~${commission}`);
  await expect(row).toContainText(`#${number}`);
  await expectNoOverflow(portal, "the home's orders");
  const html = await portal.content();
  for (const secret of [orderId, "family@example.com", "Zenobia Quillfeather", payer]) expect(html).not.toContain(secret);
  const delivered = await page.request.patch(`/api/admin/orders/${orderId}/fulfillment`, { data: { status: "delivered" } });
  expect(delivered.ok()).toBe(true);
  await portal.reload();
  await expect(row).toContainText("Delivered");
  await expect(row).toContainText(commission);
  await expect(row).not.toContainText("~");

  // Canceled by the director with Stripe's page open: that page can no longer be paid.
  const canceledName = `Celia Canceled ${unique}`;
  const canceledCode = await putTogether(canceledName);
  await family.goto(`/p/${canceledCode}`);
  await family.getByRole("button", { name: /^Pay / }).click();
  await expect(family.getByRole("heading", { name: "Fake Stripe" })).toBeVisible();
  await portal.goto(`/en/partners/${slug}`);
  await portal.waitForLoadState("networkidle");
  await portal.getByRole("button", { name: `Cancel the order in memory of ${canceledName}` }).click();
  await portal.getByRole("button", { name: "Yes, cancel it" }).click();
  await expect(portal.getByText("The order was canceled.")).toBeVisible();
  const canceledSession = sessionOf(canceledCode);
  expect(canceledSession.status).toBe("expired");
  await family.goto(`/p/${canceledCode}`);
  await expect(family.getByRole("heading", { name: "This order was canceled" })).toBeVisible();
  await expect(family.getByRole("button", { name: /^Pay / })).toHaveCount(0);

  // Money that arrives anyway is never ignored.
  const canceledOrder = String(requestBy(canceledCode).order_id);
  expect(traces(canceledOrder, payer)).toMatchObject({ orders: 0 });
  Object.assign(canceledSession, { status: "complete", payment_status: "paid", payment_intent: `pi_late_${unique}` });
  expect(await send(canceledSession)).toBe(200);
  expect(await send(canceledSession)).toBe(200);
  expect(traces(canceledOrder, payer)).toMatchObject({ orders: 1, payments: 1, sheets: 1, commissions: 1, customers: 1, bought: 2 });

  // Past the delivery time without a payment.
  const expiredCode = await putTogether(`Elena Expired ${unique}`);
  const expired = requestBy(expiredCode);
  const fulfillment = JSON.parse(String(expired.fulfillment_json)) as { window: { date: string } };
  fulfillment.window.date = shopDay(-1);
  inDb((db) => db.prepare("UPDATE partner_requests SET fulfillment_json = ?, window_date = ? WHERE code = ?")
    .run(JSON.stringify(fulfillment), fulfillment.window.date, expiredCode));
  await family.goto(`/p/${expiredCode}`);
  await expect(family.getByRole("heading", { name: "This link can no longer be paid" })).toBeVisible();
  const sessionsBefore = stripe.sessions.length;
  expect((await page.request.post(`/p/${expiredCode}/pay`, { maxRedirects: 0 })).headers().location).toBe(`/p/${expiredCode}`);
  expect(stripe.sessions).toHaveLength(sessionsBefore);
  await portal.goto(`/en/partners/${slug}`);
  await portal.getByText("Canceled or expired (1)").click();
  await expect(portal.getByText("Expired: the delivery time passed without payment")).toBeVisible();

  await family.context().close();
  await theirs.close();
  await stripe.close();
});
