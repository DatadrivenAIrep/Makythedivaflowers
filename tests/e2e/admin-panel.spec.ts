// tests/e2e/admin-panel.spec.ts
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const PASSWORD = process.env.INTAKE_PASSWORD ?? "test-pass";

/** Every panel page that carries the header. */
const ROUTES = [
  "dashboard", "dashboard/run-sheet", "dashboard/ledger", "messages", "customers", "metrics",
  "dashboard/cierre", "accounts", "gift-cards", "promos", "occasions", "pipeline", "events", "campaigns",
  "settings", "products",
];

async function login(page: Page, next: string) {
  await page.goto(`/${next.split("/")[1]}/admin/login?next=${next}`);
  await page.fill("input[type='password']", PASSWORD);
  await page.click("button[type='submit']");
  // The login URL itself contains the destination in its ?next=, so match on pathname.
  await page.waitForURL((url) => url.pathname === next);
}

async function seedOrder(page: Page, over: Record<string, unknown> = {}) {
  const res = await page.request.post("/api/admin/orders", {
    data: {
      source: "phone",
      customer: { phone: "5165550371", name: "Alejandra Montenegro de la Torre", messagingChannel: "none" },
      fulfillment: { method: "in-store" },
      lines: [{ kind: "custom", title: "Arreglo grande de rosas, peonías y hortensias para recepción", priceCents: 128500, qty: 1 }],
      payment: { status: "pending" },
      ...over,
    },
  });
  expect(res.status()).toBe(201);
}

async function expectNoSideScroll(page: Page) {
  const { content, screen } = await page.evaluate(() => ({
    content: document.documentElement.scrollWidth, screen: window.innerWidth,
  }));
  expect(content, `side scroll on ${page.url()}`).toBeLessThanOrEqual(screen);
}

test("sign-in page has no accessibility violations, contrast included", async ({ page }) => {
  await page.goto("/es/admin/login");
  await expect(page.getByRole("heading", { name: "Maky the Diva" })).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
});

test("panel header has no accessibility violations, contrast included", async ({ page }) => {
  await login(page, "/es/admin/dashboard/cierre");
  await page.getByRole("button", { name: /^Más/ }).click();
  await expect(page.getByRole("link", { name: "Eventos" })).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).include("header").analyze();
  // The language button is shared with the public site, which names it «Switch language to …»
  // while it reads «EN · ES». Renaming it would change the public site, so only that is set aside.
  const own = violations
    .map((v) => (v.id === "label-content-name-mismatch"
      ? { ...v, nodes: v.nodes.filter((n) => !n.html.includes("Switch language to")) }
      : v))
    .filter((v) => v.nodes.length > 0);
  expect(own).toEqual([]);
});

for (const locale of ["es", "en"]) {
  for (const width of [390, 820, 1280]) {
    test(`${locale} at ${width}px: every section fits and the header stays low`, async ({ page }) => {
      test.setTimeout(180_000);
      await page.setViewportSize({ width, height: 900 });
      await login(page, `/${locale}/admin/dashboard`);
      await seedOrder(page);
      for (const route of ROUTES) {
        await page.goto(`/${locale}/admin/${route}`);
        const header = page.locator("header").first();
        await expect(header.getByRole("navigation")).toBeVisible();
        // Let the section's own data arrive: that is what could overflow.
        await page.waitForLoadState("networkidle", { timeout: 4_000 }).catch(() => {});
        expect((await header.boundingBox())!.height, `header height on ${route}`).toBeLessThanOrEqual(112);
        await expectNoSideScroll(page);
      }
    });
  }
}

test("on a phone, «Más» is in sight and its list fits on the screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, "/es/admin/dashboard");
  const more = page.getByRole("button", { name: /^Más/ });
  await expect(more).toBeInViewport({ ratio: 1 });
  await more.click();
  for (const name of ["Cierre", "Campañas"]) {
    await expect(page.locator("header").getByRole("link", { name })).toBeInViewport({ ratio: 1 });
  }
  await expectNoSideScroll(page);
  // Only the seal is drawn at this width, but the link home keeps its name.
  await expect(page.getByRole("link", { name: /Maky the Diva/ })).toBeVisible();
});

test("«Más» works with the keyboard alone", async ({ page }) => {
  await login(page, "/es/admin/dashboard");
  const more = page.getByRole("button", { name: /^Más/ });
  await page.getByRole("link", { name: "Métricas" }).focus();
  await page.keyboard.press("Tab");
  await expect(more).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Cierre" })).toBeFocused();
  await page.keyboard.press("Enter");
  await page.waitForURL((url) => url.pathname === "/es/admin/dashboard/cierre");
  await expect(more).toHaveText("Más · Cierre");
});
