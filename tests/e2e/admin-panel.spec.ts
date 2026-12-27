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

/** Controls cut off by a card with hidden overflow never widen the page, so they need their own check. */
async function expectNoCutControls(page: Page) {
  const cut = await page.evaluate(() => {
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>("main :is(button, input, select, textarea, a)")) {
      const box = el.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      for (let up = el.parentElement; up && up.tagName !== "MAIN"; up = up.parentElement) {
        const overflow = getComputedStyle(up).overflowX;
        if (overflow === "auto" || overflow === "scroll") break; // can be scrolled to
        if (overflow === "visible") continue;
        const frame = up.getBoundingClientRect();
        const lost = Math.max(box.right - frame.right, frame.left - box.left);
        if (lost > 1) out.push(`${el.getAttribute("aria-label") ?? el.textContent?.trim() ?? el.tagName}: ${Math.round(lost)}px`);
        break;
      }
    }
    return out;
  });
  expect(cut, `controls cut off on ${page.url()}`).toEqual([]);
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
        await expectNoCutControls(page);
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

for (const width of [360, 390]) {
  test(`a price can be saved or cancelled at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await login(page, "/es/admin/products");
    const main = page.locator("main");
    for (let i = 0; i < 6; i++) {
      await main.getByRole("button", { name: "Editar precio" }).nth(i * 2).click();
      await expect(main.getByRole("button", { name: "Guardar" })).toBeVisible();
      await expectNoCutControls(page);
      await main.getByRole("button", { name: "Cancelar" }).click();
    }
  });

  test(`every setting can be saved at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await login(page, "/es/admin/settings");
    await expect(page.getByRole("button", { name: "Guardar número" })).toBeVisible();
    await expectNoCutControls(page);
  });
}

test("on a sideways phone, the materials bar doesn't cover «Más»", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await login(page, "/es/admin/events");
  const send = async (url: string, data: unknown) => {
    const res = await page.request.post(url, { data });
    expect(res.ok(), url).toBe(true);
    return res.json();
  };
  const unique = Date.now().toString(36);
  const { material } = await send("/api/admin/materials", { kind: "flower", name: `Rosa ${unique}`, unit: "stem" });
  const { event: { id } } = await send("/api/admin/events", { name: `Boda ${unique}`, type: "wedding" });
  const op = (data: unknown) => send(`/api/admin/events/${id}/ops`, data);
  const { event: withSection } = await op({ op: "section.add", name: "Ceremonia" });
  const { event: withItem } = await op({ op: "item.add", sectionId: withSection.sections.at(-1).id, name: "Arco" });
  const itemId = withItem.sections.at(-1).items[0].id;
  await op({ op: "recipe.set", itemId, lines: [{ materialId: material.id, qtyPerItem: 40, rented: false }] });
  await page.goto(`/es/admin/events/${id}`);
  await expect(page.getByText("40 tallos").last()).toBeVisible();
  await page.locator("header").getByRole("button", { name: /^Más/ }).click();
  await page.locator("header").getByRole("link", { name: "Campañas" }).click({ timeout: 5_000 });
  await page.waitForURL((url) => url.pathname === "/es/admin/campaigns");
});
