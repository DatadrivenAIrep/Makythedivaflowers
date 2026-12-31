// tests/e2e/partner-portal.spec.ts
// It creates funeral homes, people and orders, and writes to the test database.
// Never run it against a dev server with real keys (card, SMS, email):
// playwright.config.ts reuses whatever already answers on its port.
import { createHmac } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { test, expect as baseExpect, type Page } from "@playwright/test";
import { expectNoOverflow } from "./overflow";

const PASSWORD = process.env.INTAKE_PASSWORD ?? "test-pass";
const SECRET = process.env.INTAKE_SESSION_SECRET ?? "test-secret-32-chars-minimum-1234";
// The server's own database (SQLITE_FILE in playwright.config.ts). Not read from
// SQLITE_FILE here: in someone's shell that can be the shop's.
const DB_FILE = process.env.E2E_SQLITE_FILE ?? "data/diva.e2e.sqlite";
/** A dev server compiles each page and each API route the first time it is used. */
const expect = baseExpect.configure({ timeout: 120_000 });

const inDb = <T>(use: (db: DatabaseSync) => T): T => {
  const db = new DatabaseSync(DB_FILE);
  try {
    db.exec("PRAGMA busy_timeout = 10000");
    return use(db);
  } finally {
    db.close();
  }
};

/** Nobody can read the SMS, so once the server has saved its code this one takes its place. */
async function replaceCode(phone: string, code: string) {
  // The code is saved after the answer is out: written before that, it would be overwritten.
  await expect
    .poll(() => inDb((db) => db.prepare("SELECT 1 FROM partner_login_codes WHERE phone = ?").get(phone)))
    .toBeTruthy();
  const key = createHmac("sha256", SECRET).update("diva-partner-code-v1").digest();
  const hash = createHmac("sha256", key).update(`${phone}:${code}`).digest("hex");
  inDb((db) => db.prepare("UPDATE partner_login_codes SET code_hash = ? WHERE phone = ?").run(hash, phone));
}

/** The chosen option of each filter fits: a cut one ends in «…» and widens nothing. */
async function expectFiltersReadable(page: Page) {
  const size = page.viewportSize()!;
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const cut = await page.locator("select").evaluateAll((selects) => selects.map((el) => {
      const select = el as HTMLSelectElement;
      const style = getComputedStyle(select);
      const pen = document.createElement("canvas").getContext("2d")!;
      pen.font = style.font;
      const room = select.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      return { text: select.selectedOptions[0].text, fits: pen.measureText(select.selectedOptions[0].text).width <= room, tall: select.offsetHeight >= 44 };
    }));
    expect(cut).toHaveLength(2);
    expect(cut.filter((c) => !c.fits || !c.tall), `filters at ${width}px`).toEqual([]);
  }
  await page.setViewportSize(size);
}

async function signIn(page: Page, phone: string) {
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("button", { name: "Text me a code" }).click();
  await expect(page.getByLabel("Six-digit code")).toBeVisible();
  await replaceCode(phone, "246810");
  await page.getByLabel("Six-digit code").fill("246810");
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("partner portal: from the code to losing access", async ({ page, browser }) => {
  // About a minute and a half once compiled; the rest is for a dev server on a busy machine.
  test.setTimeout(1_200_000);

  const unique = Date.now().toString(36);
  const last4 = String(Date.now() % 10_000).padStart(4, "0");
  const phoneA = `516555${last4}`;
  const homeA = `E2E ${unique} Funeral Home and Cremation Chapel of Roslyn Heights`;
  const homeB = `E2E ${unique} Second Chapel`;
  const honored = "Rosa Alvarez";
  const buyer = { name: "Zenobia Quillfeather", phone: "9175550911", email: "zenobia@example.com" };

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
  const [year, monthNumber] = today.split("-").map(Number);
  // Noon on the 15th: the same day in New York and in UTC.
  const lastMonth = new Date(Date.UTC(year, monthNumber - 2, 15, 17));
  const monthIn = (locale: string) => lastMonth.toLocaleDateString(locale, { month: "long", year: "numeric", timeZone: "UTC" });

  // The panel. Creating a home and taking an order by hand have their own test (funeral-partners.spec.ts).
  await page.goto("/en/admin/login?next=/en/admin/funeral-homes");
  await page.fill("input[type='password']", PASSWORD);
  await page.click("button[type='submit']");
  await page.waitForURL((url) => url.pathname === "/en/admin/funeral-homes");
  await page.waitForLoadState("networkidle");

  async function createHome(name: string, slug: string): Promise<string> {
    const address = { street1: "75 Mineola Ave", city: "Roslyn Heights", state: "NY", zip: "11577", country: "US" };
    const created = await page.request.post("/api/admin/funeral-homes", { data: { name, address } });
    expect(created.ok()).toBe(true);
    const { homes } = (await created.json()) as { homes: { id: string; name: string }[] };
    const { id } = homes.find((h) => h.name === name)!;
    const startedOn = `${lastMonth.toISOString().slice(0, 8)}01`;
    const active = await page.request.patch(`/api/admin/funeral-homes/${id}`, { data: { status: "active", slug, startedOn } });
    expect(active.ok()).toBe(true);
    return id;
  }
  const slugA = `e2e-${unique}-a`;
  const slugB = `e2e-${unique}-b`;
  const idA = await createHome(homeA, slugA);
  await createHome(homeB, slugB);

  // A dev server reloads every open page when it compiles a new route, and the
  // message a test waits for goes with it: all of them are compiled first. The
  // answers do not matter (most of these are a 405, a 404 or the sign-in).
  const panelApi = `/api/admin/funeral-homes/${idA}`;
  const portalApi = `/api/partners/${slugA}`;
  for (const route of [
    `/en/admin/funeral-homes/${idA}`, `${panelApi}/people`, `${panelApi}/people/none`, `${panelApi}/months`,
    "/en/partners", `/en/partners/${slugA}`, `/en/partners/${slugA}/orders`, `/en/partners/${slugA}/reports`, `/en/partners/${slugA}/link`,
    "/api/partners/request-code", "/api/partners/verify",
    `${portalApi}/summary`, `${portalApi}/orders`, `${portalApi}/statements`, `${portalApi}/statements/none/document`,
  ]) await page.request.get(route, { timeout: 0 });

  // $200.00 of flowers, paid and delivered.
  const taken = await page.request.post("/api/admin/orders", {
    data: {
      source: "phone",
      customer: { ...buyer, locale: "en", messagingChannel: "none" },
      fulfillment: {
        method: "delivery",
        recipient: { name: honored, phone: "5165550178" },
        address: { street1: "75 Mineola Ave", city: "Roslyn Heights", state: "NY", zip: "11577", country: "US" },
        window: { date: today, slot: "morning" },
        cardMessage: "With all our love, always",
      },
      lines: [{ kind: "custom", title: "Standing spray", priceCents: 20_000, qty: 1 }],
      payment: { status: "paid", method: "cash" },
      referralHomeId: idA,
    },
  });
  expect(taken.status()).toBe(201);
  const { orderId } = (await taken.json()) as { orderId: string };
  const delivered = await page.request.patch(`/api/admin/orders/${orderId}/fulfillment`, { data: { status: "delivered" } });
  expect(delivered.ok()).toBe(true);
  // Only a month that is over can be closed, so the sale moves to the last one.
  inDb((db) => db.prepare("UPDATE orders SET paid_at = ?, delivered_at = ? WHERE id = ?")
    .run(lastMonth.toISOString(), lastMonth.toISOString(), orderId));

  // Access is given in the panel.
  await page.goto(`/en/admin/funeral-homes/${idA}`);
  await page.waitForLoadState("networkidle");
  const people = page.getByRole("region", { name: "People with portal access" });
  await people.getByLabel("Person's name").fill("Dana Director");
  await people.getByLabel("Cell phone").fill(phoneA);
  await people.getByRole("button", { name: "Add person" }).click();
  await expect(people.getByText("Dana Director can now sign in to the portal.")).toBeVisible();
  await expectNoOverflow(page, "the partner page with people");

  // The funeral home: its own browser, with no panel session.
  const theirs = await browser.newContext({ locale: "en-US" });
  const portal = await theirs.newPage();
  await portal.goto("/en/partners");
  await portal.waitForLoadState("networkidle");
  await expectNoOverflow(portal, "the sign-in");
  await signIn(portal, phoneA);
  await expect(portal).toHaveURL(new RegExp(`/en/partners/${slugA}$`));
  await expect(portal.getByText(homeA)).toBeVisible();

  // $200.00 × 20% = $40.00, in a month that Maky has not closed.
  const row = portal.getByRole("listitem").filter({ hasText: honored });
  await expect(row).toContainText("Standing spray");
  await expect(row).toContainText("Delivered");
  await expect(row).toContainText("$40.00");
  await expect(row).toContainText("on $200.00");
  await expect(row).not.toContainText("~");
  const owed = portal.locator("dl > div").filter({ hasText: "Owed to you" });
  await expect(portal.getByText(`${monthIn("en-US")} is in review: $40.00.`)).toBeVisible();
  await expect(owed).toContainText("$0.00");
  await expectNoOverflow(portal, "the portal's home");
  // Neither the buyer nor the order's id, whose page shows the buyer to whoever has it.
  const html = await (await portal.request.get(`/en/partners/${slugA}`)).text();
  expect(html).toContain(honored);
  for (const secret of [buyer.name, buyer.phone, buyer.email, "With all our love", orderId, orderId.slice(-6)]) {
    expect(html).not.toContain(secret);
  }

  // Closed in the panel: the open portal finds out when it comes back into view.
  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: `Close ${monthIn("en-US")}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: `Close ${monthIn("en-US")}` }).click();
  await expect(page.getByText(`${monthIn("en-US")} was closed. Total: $40.00.`)).toBeVisible();
  await portal.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(owed).toContainText("$40.00");

  // The report.
  const sections = portal.getByRole("navigation", { name: "Portal sections" });
  await sections.getByRole("link", { name: "Orders" }).click();
  await expect(portal.getByRole("heading", { level: 1, name: "Orders" })).toBeVisible();
  await expect(portal.getByRole("listitem").filter({ hasText: honored })).toContainText(/Report FC-\d+/);
  await expectNoOverflow(portal, "the portal's orders");
  await expectFiltersReadable(portal);
  await sections.getByRole("link", { name: "Reports" }).click();
  await expect(portal.getByText(/^To be paid by /)).toBeVisible();
  await expectNoOverflow(portal, "the portal's reports");
  const [report] = await Promise.all([
    portal.waitForEvent("popup"),
    portal.getByRole("link", { name: /View or save PDF/ }).click(),
  ]);
  await expect(report.getByRole("heading", { name: "Commission report" })).toBeVisible();
  await expect(report.getByRole("button", { name: "Print or save as PDF" })).toBeVisible();
  await expect(report.getByRole("cell", { name: honored })).toBeVisible();
  await expectNoOverflow(report, "the report");
  await report.close();
  await sections.getByRole("link", { name: "My link" }).click();
  await expect(portal.getByLabel("Your link")).toHaveValue(new RegExp(`/f/${slugA}$`));
  await expectNoOverflow(portal, "the portal's link");

  // Another home's address answers like one that does not exist.
  const stranger = await theirs.newPage();
  for (const slug of [slugB, "no-such-home"]) {
    await stranger.goto(`/en/partners/${slug}`);
    await expect(stranger.getByRole("heading", { name: "We could not find this page" })).toBeVisible();
    await expect(stranger.getByText(homeB)).toHaveCount(0);
    const data = await stranger.request.get(`/api/partners/${slug}/summary`);
    expect(data.status()).toBe(404);
    expect(await data.json()).toEqual({ error: "not_found" });
  }
  await stranger.close();

  // In Spanish, on the same page.
  await sections.getByRole("link", { name: "Reports" }).click();
  await expect(portal.getByRole("heading", { level: 1, name: "Reports" })).toBeVisible();
  await portal.getByRole("link", { name: "Español" }).click();
  await expect(portal).toHaveURL(new RegExp(`/es/partners/${slugA}/reports$`));
  await expect(portal.getByRole("heading", { level: 1, name: "Reportes" })).toBeVisible();
  await expect(portal.getByText(/^Por pagar, a más tardar el /)).toBeVisible();
  await expectNoOverflow(portal, "the portal's reports in Spanish");
  await portal.goto(`/es/partners/${slugA}/orders`);
  await expect(portal.getByRole("heading", { level: 1, name: "Pedidos" })).toBeVisible();
  await expectFiltersReadable(portal);

  // Removed in the panel: their next tap takes them out.
  await people.getByRole("button", { name: "Remove Dana Director" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove access" }).click();
  await expect(people.getByText("Dana Director no longer has access.")).toBeVisible();
  await portal.getByRole("navigation", { name: "Secciones del portal" }).getByRole("link", { name: "Reportes" }).click();
  await expect(portal).toHaveURL(/\/es\/partners\?next=/);
  await expect(portal.getByLabel("Número de celular")).toBeVisible();
  await expect(portal.getByText(honored)).toHaveCount(0);
  expect((await portal.request.get(`/api/partners/${slugA}/orders`)).status()).toBe(401);
  await theirs.close();
});
