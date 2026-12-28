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
      await main.getByRole("button", { name: /^Editar precio/ }).nth(i * 2).click();
      await expect(main.getByRole("button", { name: /^Guardar precio/ })).toBeVisible();
      await expectNoCutControls(page);
      await main.getByRole("button", { name: /^Cancelar/ }).click();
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

// ─── Bandeja and order detail ────────────────────────────────────────────────

const LONG_NAME = "Alejandra Guadalupe Montenegro de la Torre y Villavicencio H";
const LONG_TITLE = "Centro monumental de rosas, peonías y hortensias para salones";

/** Four deliveries for today: one unpaid with its photo, one made to measure without a phone, one paid, one on an account. */
let queueSeeded: Promise<void> | undefined;
function seedQueue(page: Page) {
  queueSeeded ??= (async () => {
    const today = await page.evaluate(() => new Date().toLocaleDateString("en-CA"));
    const delivery = (name: string) => ({
      method: "delivery", recipient: { name, phone: "5165550142" }, window: { date: today, slot: "afternoon" },
      address: { street1: "12 Main Street", city: "Roslyn", state: "NY", zip: "11576", country: "US" },
      cardMessage: "Feliz cumpleaños, con todo nuestro cariño.",
    });
    const photo = [{ kind: "catalog", productId: "p-arr-m01", variantId: "standard", addOnIds: [], qty: 1 }];
    await seedOrder(page, { fulfillment: delivery("Carolina Méndez"), lines: photo });
    await seedOrder(page, { fulfillment: delivery("Daniela Ortiz"), lines: photo, payment: { status: "paid", method: "zelle" } });
    await seedOrder(page, { fulfillment: delivery(LONG_NAME), lines: [{ kind: "custom", title: LONG_TITLE, priceCents: 119315, qty: 1 }] });
    const { account } = await (await page.request.post("/api/admin/accounts", {
      data: { type: "hotel", name: `Hotel ${Date.now().toString(36)}`, billingPhone: "5165550100" },
    })).json();
    await seedOrder(page, { fulfillment: delivery("Recepción del hotel"), lines: photo, payment: { status: "account", accountId: account.id } });
    const { items } = await (await page.request.get(`/api/admin/orders/queue?date=${today}`)).json();
    const long = items.find((i: { order: { fulfillment: { recipient: { name: string } } } }) => i.order.fulfillment.recipient.name === LONG_NAME);
    const res = await page.request.patch(`/api/admin/orders/${long.orderId}`, { data: { recipient: { name: LONG_NAME, phone: "" } } });
    expect(res.ok()).toBe(true);
  })();
  return queueSeeded;
}

/** Buttons a finger could miss, inside `scope`. */
async function expectTouchSize(page: Page, scope: string) {
  const small = await page.evaluate((sel) =>
    [...document.querySelectorAll<HTMLElement>(["button", "a[data-variant]", "select", "label:has(input[type=checkbox])"].map((x) => `${sel} ${x}`).join())]
      .map((el) => ({ name: el.getAttribute("aria-label") ?? el.textContent, h: el.getBoundingClientRect().height }))
      .filter((b) => b.h > 0 && b.h < 43.5), scope);
  expect(small, `small buttons in ${scope}`).toEqual([]);
}

for (const locale of ["es", "en"]) {
  for (const width of [390, 820, 1280]) {
    test(`${locale} at ${width}px: Bandeja and the open order read well and fit`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setViewportSize({ width, height: 844 });
      await login(page, `/${locale}/admin/dashboard`);
      await seedQueue(page);
      await page.reload();
      const name = page.getByRole("button", { name: LONG_NAME, exact: true }).first();
      await expect(name).toBeVisible();
      await expect(page.getByTestId("stat-receivables")).not.toHaveText("—");
      await expect(page.getByTestId("no-photo").first()).toBeVisible();
      await expectNoSideScroll(page);
      await expectNoCutControls(page);
      await expectTouchSize(page, "main");
      expect((await new AxeBuilder({ page }).include("main").analyze()).violations).toEqual([]);

      await name.click();
      const panel = page.getByRole("dialog");
      await expect(panel.getByTestId("order-amount")).toBeVisible();
      await expectNoSideScroll(page);
      const wide = await panel.evaluate((el) => [...el.children].filter((c) => c.scrollWidth > c.clientWidth + 1).length);
      expect(wide, "side scroll inside the panel").toBe(0);
      await expectTouchSize(page, "[role=dialog]");
      if (width < 640) expect((await panel.locator("footer").boundingBox())!.height).toBeLessThanOrEqual(844 * 0.4 + 1);
      expect((await new AxeBuilder({ page }).include("[role=dialog]").analyze()).violations).toEqual([]);
    });
  }
}

test("an order opens, is walked through and closes with the keyboard alone", async ({ page }) => {
  await login(page, "/es/admin/dashboard");
  await seedQueue(page);
  await page.reload();
  const name = page.getByRole("button", { name: LONG_NAME, exact: true }).first();
  await name.focus();
  await page.keyboard.press("Enter");
  const panel = page.getByRole("dialog");
  await expect(panel.getByTestId("order-amount")).toBeVisible();
  for (let i = 0; i < 45; i++) {
    await page.keyboard.press("Tab");
    expect(await panel.evaluate((el) => el.contains(document.activeElement)), `Tab ${i + 1} left the panel`).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(name).toBeFocused();
});

for (const [width, height] of [[844, 390], [1180, 820], [1366, 650]]) {
  test(`at ${width}×${height} every action of the order can be reached, with a form open too`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await login(page, "/es/admin/dashboard");
    await seedQueue(page);
    await page.reload();
    await page.getByRole("button", { name: LONG_NAME, exact: true }).first().click();
    const panel = page.getByRole("dialog");
    await expect(panel.getByTestId("order-amount")).toBeVisible();
    for (const open of [null, "Registrar depósito", "Cancelar orden"]) {
      if (open) await panel.getByRole("button", { name: open }).click({ timeout: 5_000 });
      for (const el of await panel.locator("button:enabled, a[data-variant]").all()) await el.click({ trial: true, timeout: 5_000 });
    }
    // The order itself keeps some room, or the whole panel scrolls as one.
    const room = await panel.evaluate((el) => (getComputedStyle(el).overflowY === "auto" ? Infinity : el.children[1].clientHeight));
    expect(room).toBeGreaterThanOrEqual(140);
  });
}

// ─── Deliveries, daily close and order book ──────────────────────────────────

for (const locale of ["es", "en"]) {
  for (const width of [390, 820, 1280]) {
    test(`${locale} at ${width}px: deliveries, daily close and order book read well and fit`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setViewportSize({ width, height: 844 });
      await login(page, `/${locale}/admin/dashboard`);
      await seedQueue(page);
      const ready: Record<string, () => ReturnType<Page["locator"]>> = {
        "dashboard/run-sheet": () => page.getByTestId("deliveries-progress"),
        "dashboard/cierre": () => page.getByTestId("difference-row"),
        "dashboard/ledger": () => page.getByRole("button", { name: LONG_NAME, exact: true }).first(),
      };
      for (const [route, shown] of Object.entries(ready)) {
        await page.goto(`/${locale}/admin/${route}`);
        await expect(shown()).toBeVisible();
        if (route === "dashboard/ledger") await page.locator("main li input[type=checkbox]").first().check();
        await expectNoSideScroll(page);
        await expectNoCutControls(page);
        await expectTouchSize(page, "main");
        const { violations } = await new AxeBuilder({ page }).include("main").analyze();
        expect(violations, route).toEqual([]);
      }
    });
  }
}

for (const width of [390, 820, 1280]) {
  test(`at ${width}px each filter of the order book opens inside the screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await login(page, "/es/admin/dashboard");
    // The longest names, so the last buttons sit as far right as they can.
    await page.goto("/es/admin/dashboard/ledger?paymentStatus=refunded&fulfillmentStatus=out-for-delivery&source=whatsapp&fulfillmentMethod=delivery");
    for (const name of ["Pago", "Cumplimiento", "Fuente", "Entrega"]) {
      await page.locator("main").getByRole("button", { name: new RegExp(`^${name}: `) }).click();
      const list = page.getByRole("group", { name, exact: true });
      await expect(list).toBeInViewport({ ratio: 1 });
      await expectNoSideScroll(page);
      await page.keyboard.press("Escape");
      await expect(list).toHaveCount(0);
    }
  });
}

for (const [width, height] of [[390, 844], [844, 390]]) {
  test(`at ${width}×${height} the black bar covers nothing at the end of the order book`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height });
    await login(page, "/es/admin/dashboard");
    await seedQueue(page);
    const { approxTotal } = await (await page.request.get("/api/admin/orders?hideInactive=1&limit=1")).json();
    for (let i = approxTotal; i <= 51; i++) await seedOrder(page);
    await page.goto("/es/admin/dashboard/ledger");
    const box = page.locator("main li input[type=checkbox]").first();
    await box.check();
    const bar = page.getByRole("region", { name: "Acciones con las órdenes seleccionadas" });
    await expect(bar).toBeInViewport({ ratio: 1 }); // in sight without scrolling
    expect((await bar.boundingBox())!.height).toBeLessThanOrEqual(130);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.locator("main li").last().click({ trial: true, position: { x: 200, y: 20 }, timeout: 5_000 });
    await page.getByRole("button", { name: "Cargar 50 más" }).click({ trial: true, timeout: 5_000 });
    for (const el of await bar.locator("button, select").all()) await el.click({ trial: true, timeout: 5_000 });
  });
}

test("the order book is filtered and opened with the keyboard alone", async ({ page }) => {
  await login(page, "/es/admin/dashboard");
  await seedQueue(page);
  await page.goto("/es/admin/dashboard/ledger");
  await expect(page.getByRole("button", { name: LONG_NAME, exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Pago", exact: true }).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab"); // Pendiente
  await page.keyboard.press("Tab"); // Pagado
  await page.keyboard.press("Space");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Pago: Pagado" })).toBeFocused();
  await expect(page.getByRole("button", { name: LONG_NAME, exact: true })).toHaveCount(0);
  await page.waitForURL((url) => url.searchParams.get("paymentStatus") === "paid");
  const name = page.getByRole("button", { name: "Daniela Ortiz", exact: true }).first();
  await name.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog").getByTestId("order-amount")).toBeVisible();
});

test("on a phone, the delivery buttons take the whole card", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, "/es/admin/dashboard");
  await seedQueue(page);
  await page.goto("/es/admin/dashboard/run-sheet");
  for (const name of ["En camino", "Entregada"]) {
    const button = page.getByRole("button", { name, exact: true }).first();
    const [own, row] = [(await button.boundingBox())!, (await button.locator("..").boundingBox())!];
    expect(own.width).toBeGreaterThan(row.width - 2);
  }
});

test("without a connection the panel stays, and says it could not load", async ({ page, context }) => {
  await login(page, "/es/admin/dashboard");
  await seedQueue(page);
  const tries: [string, () => Promise<void>, string][] = [
    ["dashboard/ledger", () => page.getByRole("button", { name: "30d" }).click(), "No se pudieron cargar las órdenes."],
    ["dashboard/cierre", () => page.getByRole("button", { name: "Día anterior" }).click(), "No se pudo cargar el cierre."],
    ["dashboard/run-sheet", () => page.getByRole("button", { name: "Día siguiente" }).click(), "No se pudieron cargar las entregas."],
  ];
  for (const [route, act, message] of tries) {
    await page.goto(`/es/admin/${route}`);
    await page.waitForLoadState("networkidle");
    await context.setOffline(true);
    await act();
    await expect(page.getByRole("alert").filter({ hasText: message })).toBeVisible();
    await page.waitForTimeout(800); // time for a full-page jump, if there were one
    await expect(page.locator("header").getByRole("navigation")).toBeVisible();
    await context.setOffline(false);
  }
});

test("filters and days stay in the address: reloading keeps them, the tab starts over", async ({ page }) => {
  await login(page, "/es/admin/dashboard");
  await seedQueue(page);
  await page.goto("/es/admin/dashboard/ledger");
  await page.getByRole("button", { name: "30d" }).click();
  await page.getByRole("button", { name: "Pago", exact: true }).click();
  await page.getByRole("checkbox", { name: "Pagado" }).check();
  await page.getByRole("checkbox", { name: "Pendiente" }).check();
  await expect(page.getByRole("button", { name: "Pago: 2" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Pago: 2" })).toBeVisible();
  await expect(page.getByRole("button", { name: "30d" })).toHaveAttribute("aria-pressed", "true");
  await page.locator("header").getByRole("link", { name: "Libro de órdenes" }).click();
  await expect(page.getByRole("button", { name: "Pago", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "30d" })).toHaveAttribute("aria-pressed", "false");
});

// ─── New order ───────────────────────────────────────────────────────────────

/** The longest order staff can take: a known customer, a funeral, a deposit and a delivery nobody has priced. */
async function fillLongOrder(page: Page, en: boolean) {
  page.setDefaultTimeout(8_000); // say which field is missing instead of using up the whole test
  const label = (es: string, enText: string) => page.getByLabel(en ? enText : es, { exact: true });
  await label("Teléfono", "Phone").fill("5165550371");
  await expect(page.getByText(en ? /Returning customer/ : /Cliente recurrente/)).toBeVisible();
  await label("Tel destinatario", "Recipient phone").fill("5165550142");
  await label("Destinatario", "Recipient").fill(LONG_NAME);
  await label("Calle y número", "Street and number").fill("1200 Northern Boulevard West");
  await label("Ciudad", "City").nth(1).fill("Nowhereville");
  await label("ZIP", "ZIP").nth(1).fill("99999");
  await label("Mensaje en tarjeta", "Card message").fill("Con todo nuestro cariño en este momento tan difícil. ".repeat(6));
  await label("Es para funeral", "For a funeral").check();
  await page.getByRole("button", { name: en ? "Custom" : "A medida" }).click();
  await label("Nombre del arreglo", "Arrangement name").fill(LONG_TITLE);
  await label("Precio ($)", "Price ($)").fill("1193.15");
  await page.getByRole("button", { name: en ? "Add" : "Agregar", exact: true }).click();
  await page.getByRole("button", { name: en ? /^Standard \$/ : /^Clásico \$/ }).first().click();
  // This customer has a house account, so the order starts out charged to it.
  await page.getByRole("button", { name: en ? "Pending" : "Pendiente", exact: true }).click();
  await label("Depósito / abono (opcional)", "Deposit / down payment (optional)").fill("200");
}

for (const locale of ["es", "en"]) {
  for (const width of [390, 820, 1280]) {
    test(`${locale} at ${width}px: New order reads well and fits, empty and full, drafts too`, async ({ page }) => {
      test.setTimeout(90_000);
      const en = locale === "en";
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setViewportSize({ width, height: 844 });
      await login(page, `/${locale}/admin/dashboard`);
      await seedQueue(page);
      await page.goto(`/${locale}/admin/intake`);
      await page.waitForLoadState("networkidle");
      const check = async () => {
        await expectNoSideScroll(page);
        await expectNoCutControls(page);
        await expectTouchSize(page, "main");
        expect((await new AxeBuilder({ page }).include("main").analyze()).violations).toEqual([]);
      };
      // The site's cookie notice sits over the bar until it is closed, once per device.
      await page.getByRole("region", { name: /^(Cookie notice|Aviso de cookies)$/ }).getByRole("button").click();
      await check();
      await fillLongOrder(page, en);
      await expect(page.getByRole("button", { name: /^(Guardar e imprimir ticket|Save and print ticket) · \$[\d,.]+ \+ / })).toBeEnabled();
      await check();
      const bar = (await page.getByTestId("save-bar").boundingBox())!;
      expect(bar.y + bar.height, "the bar sits at the bottom").toBeCloseTo(844, 0);
      expect(bar.height).toBeLessThanOrEqual(width < 640 ? 130 : 80);

      await page.getByRole("button", { name: en ? "Save draft" : "Guardar borrador" }).click();
      await expect(page.getByText(en ? "Draft saved" : "Borrador guardado")).toBeVisible();
      expect((await page.getByTestId("save-bar").boundingBox())!.height, "the draft notice doesn't add a row").toBe(bar.height);
      await page.getByRole("button", { name: en ? "Drafts" : "Borradores", exact: true }).click();
      const panel = page.getByRole("dialog");
      await expect(panel.getByRole("button", { name: en ? "Resume" : "Retomar" }).first()).toBeVisible();
      await expectNoSideScroll(page);
      await expectTouchSize(page, "[role=dialog]");
      expect((await new AxeBuilder({ page }).include("[role=dialog]").analyze()).violations).toEqual([]);
      await page.keyboard.press("Escape");
      await expect(panel).toHaveCount(0);
    });
  }
}

for (const width of [390, 1280]) {
  test(`at ${width}px the suggested addresses are seen whole, also when editing an order`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height: 844 });
    await login(page, "/es/admin/dashboard");
    await seedQueue(page);
    // Neighbours of their own (the others change address while this runs), enough to fill the list.
    for (let i = 0; i < 5; i++) {
      await seedOrder(page, {
        customer: { phone: `51655506${width === 390 ? 1 : 2}${i}`, name: `Vive Aquí ${i}`, messagingChannel: "none" },
        fulfillment: {
          method: "delivery", recipient: { name: "Vive Aquí", phone: "5165550612" },
          address: { street1: `77 Suggested Lane ${i}`, city: "Roslyn", state: "NY", zip: "11576", country: "US" }, window: { date: "2099-05-10", slot: "midday" },
        },
      });
    }
    /** Each row is the top thing at its own middle: neither cut by its card nor under the bar. */
    const seenWhole = async (field: ReturnType<Page["getByLabel"]>) => {
      await field.scrollIntoViewIfNeeded();
      await field.fill("77 Sugg");
      const rows = field.locator("xpath=ancestor::div[contains(@class,'relative')][last()]").locator("ul button").or(page.locator("ul.absolute button"));
      await expect(rows.first()).toBeVisible();
      await rows.last().scrollIntoViewIfNeeded();
      const hidden = await rows.evaluateAll((els) => els.filter((el) => {
        const b = el.getBoundingClientRect();
        return !el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
      }).length);
      expect(hidden).toBe(0);
      await field.fill("");
      await expect(rows).toHaveCount(0);
    };
    await page.goto("/es/admin/intake");
    await page.waitForLoadState("networkidle");
    // Safari before 18 gives size containers a layer of their own; what a list rises above stays inside it.
    await page.addStyleTag({ content: "[class~='@container'] { contain: layout }" });
    await seenWhole(page.getByLabel("Dirección del comprador (opcional)"));
    await seenWhole(page.getByLabel("Calle y número"));

    await page.goto("/es/admin/dashboard");
    await page.getByRole("button", { name: "Carolina Méndez", exact: true }).first().click();
    const panel = page.getByRole("dialog");
    await panel.getByRole("button", { name: "Editar" }).click();
    await expect(panel.getByLabel("Calle y número")).toBeVisible();
    await expectNoSideScroll(page);
    await expectTouchSize(page, "[role=dialog]");
    expect((await new AxeBuilder({ page }).include("[role=dialog]").analyze()).violations).toEqual([]);
    await seenWhole(panel.getByLabel("Calle y número"));
  });
}

for (const withError of [false, true]) {
  test(`on a phone, no field reached with the keyboard hides behind the save bar${withError ? ", even with an error in it" : ""}`, async ({ page, context }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 390, height: 844 });
    await login(page, "/es/admin/dashboard");
    await seedQueue(page);
    await page.goto("/es/admin/intake");
    await page.waitForLoadState("networkidle");
    if (withError) {
      await page.getByRole("region", { name: /^(Cookie notice|Aviso de cookies)$/ }).getByRole("button").click();
      await fillLongOrder(page, false);
      await context.setOffline(true);
      await page.getByRole("button", { name: /^Guardar e imprimir/ }).click();
      await expect(page.getByTestId("save-bar").getByRole("alert")).toBeVisible();
      await context.setOffline(false);
    }
    // One product is enough to walk past; the catalog alone is over a hundred stops.
    await page.getByRole("searchbox").fill("zzz");
    await page.getByRole("link", { name: "Bandeja" }).focus();
    const covered: string[] = [];
    let stops = 0;
    for (; stops < 90; stops++) {
      await page.keyboard.press("Tab");
      const at = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const bar = document.querySelector("[data-testid=save-bar]")!;
        if (bar.contains(el)) return "bar";
        const b = el.getBoundingClientRect();
        const under = Math.round(b.bottom - bar.getBoundingClientRect().top);
        return under > 0 ? `${el.textContent || (el as HTMLInputElement).labels?.[0]?.textContent || el.id}: ${under}px` : "";
      });
      if (at === "bar") break;
      if (at) covered.push(at);
    }
    expect(stops, "reached the bar").toBeLessThan(90);
    expect(covered).toEqual([]);
  });
}

test("on a sideways phone, the save bar goes at the end instead of covering the form", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await login(page, "/es/admin/intake");
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("save-bar")).not.toBeInViewport();
  const save = page.getByRole("button", { name: /^Guardar e imprimir/ });
  await save.scrollIntoViewIfNeeded();
  await expect(save).toBeInViewport();
});

const FULL_CUSTOMER = "María Fernanda Etcheverry-Villanueva de los Santos";
let customersSeeded: Promise<{ full: string; empty: string }> | undefined;
/** One customer with everything on the profile, and one with nothing but an order. */
function seedCustomers(page: Page) {
  customersSeeded ??= (async () => {
    const full = { phone: "5165550611", name: FULL_CUSTOMER, email: "maria.fernanda.etcheverry@example.com", messagingChannel: "none" };
    for (let i = 0; i < 12; i++) {
      await seedOrder(page, {
        customer: full,
        fulfillment: {
          method: "delivery", recipient: { name: `Destinataria número ${i % 6} de apellido largo`, phone: `516555072${i % 6}` },
          window: { date: await page.evaluate(() => new Date().toLocaleDateString("en-CA")), slot: "afternoon" },
          address: { street1: "1250 Northern Boulevard, Suite 400", city: "Roslyn", state: "NY", zip: "11576", country: "US" },
        },
        payment: i % 2 ? { status: "paid", method: "zelle" } : { status: "pending" },
      });
    }
    await seedOrder(page, { customer: { phone: "5165550622", name: "Zoe", messagingChannel: "none" } });
    const idOf = async (q: string) => (await (await page.request.get(`/api/admin/customers?q=${q}`)).json()).customers[0].id as string;
    const id = await idOf(full.phone);
    const post = async (path: string, data: unknown) => expect((await page.request.post(path, { data })).ok(), path).toBe(true);
    for (const tag of ["boda", "vecina", "hotel", "iglesia", "corporativo", "prefiere llamadas", "paga en efectivo", "no tocar el timbre"])
      await post(`/api/admin/customers/${id}/tags`, { tag });
    const inDays = (n: number) => page.evaluate((d) => {
      const at = new Date(); at.setDate(at.getDate() + d);
      return { month: at.getMonth() + 1, day: at.getDate() };
    }, n);
    await post(`/api/admin/customers/${id}/dates`, { kind: "birthday", label: "su esposa Guadalupe Montenegro", ...(await inDays(0)) });
    await post(`/api/admin/customers/${id}/dates`, { kind: "anniversary", year: 2010, ...(await inDays(5)) });
    await post(`/api/admin/customers/${id}/dates`, { kind: "custom", label: "apertura del local", ...(await inDays(20)) });
    await post(`/api/admin/customers/${id}/preferences`, { kind: "favorite_flower", value: "peonías" });
    await post(`/api/admin/customers/${id}/preferences`, { kind: "dislike", value: "lirios" });
    await post("/api/admin/accounts", { name: "Hotel Etcheverry", billingPhone: full.phone });
    return { full: id, empty: await idOf("5165550622") };
  })();
  return customersSeeded;
}

/** Conversations as the server would send them: long, with a photo and with a link that has no spaces. */
async function fakeMessages(page: Page) {
  const at = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
  const talk = (key: string, name: string, phone: string, unread: number) =>
    ({ key, name, phone, lastAt: at(5), lastPreview: "¿Pueden entregar antes de las 3?", lastDirection: "in", count: 30, unread });
  const people = [talk("largo", FULL_CUSTOMER, "5165550611", 2), talk("luis", "Luis Ortega", "5165550199", 0)];
  const lines = Array.from({ length: 24 }, (_, i) => ({
    id: `m${i}`, direction: i % 2 ? "out" : "in", kind: i % 2 ? "transactional" : "inbound", at: at(200 - i),
    text: `Mensaje ${i}: quisiera confirmar la entrega de las flores para la recepción de mañana por la tarde.`,
    ...(i % 2 ? { template: "order_received", status: i === 5 ? "failed" : "sent" } : {}),
  }));
  const thread = [
    ...lines,
    { id: "foto", direction: "out", kind: "transactional", template: "delivered", status: "sent", text: "Entregado", mediaUrl: "/foto-de-prueba.svg", at: at(8) },
    { id: "enlace", direction: "out", kind: "campaign", text: `https://example.com/${"rosas-y-peonias-".repeat(12)}`, at: at(7) },
    { id: "fin", direction: "in", kind: "inbound", text: "Este es el último mensaje.", at: at(5) },
  ];
  await page.route("**/foto-de-prueba.svg", (r) => r.fulfill({
    contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="#c9a"/></svg>',
  }));
  await page.route("**/api/admin/messages", (r) => r.fulfill({ json: { conversations: people } }));
  await page.route("**/api/admin/messages/*/read", (r) => r.fulfill({ json: { ok: true } }));
  for (const c of people)
    await page.route(`**/api/admin/messages/${c.key}`, (r) => r.fulfill({ json: { conversation: c, thread } }));
}

/** Text wider than its own button runs into the next one without ever widening the page. */
async function expectTextInsideButtons(page: Page) {
  const spilled = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("main button")]
    .filter((b) => b.clientWidth > 0 && b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent));
  expect(spilled, `text outside its button on ${page.url()}`).toEqual([]);
}

/** A figure wider than its cell loses its last digits behind the next one. */
async function expectWholeFigures(page: Page) {
  const cut = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("main dl dd")]
    .filter((d) => d.scrollWidth > d.clientWidth + 1).map((d) => d.textContent));
  expect(cut, `figures cut on ${page.url()}`).toEqual([]);
}

async function expectWell(page: Page) {
  await expectWholeFigures(page);
  await expectTextInsideButtons(page);
  await expectNoSideScroll(page);
  await expectNoCutControls(page);
  await expectTouchSize(page, "main");
  expect((await new AxeBuilder({ page }).include("main").analyze()).violations).toEqual([]);
}

for (const locale of ["es", "en"]) {
  for (const width of [390, 820, 1280]) {
    test(`${locale} at ${width}px: messages, customers and occasions read well and fit`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setViewportSize({ width, height: 844 });
      await login(page, `/${locale}/admin/customers`);
      const { full, empty } = await seedCustomers(page);
      for (const route of ["customers", `customers/${full}`, `customers/${empty}`, "occasions"]) {
        await page.goto(`/${locale}/admin/${route}`);
        await page.waitForLoadState("networkidle", { timeout: 4_000 }).catch(() => {});
        await expectWell(page);
        if (width === 820) {
          for (const narrow of [640, 744]) { // small tablets
            await page.setViewportSize({ width: narrow, height: 1000 });
            await expectWholeFigures(page);
          }
          await page.setViewportSize({ width, height: 844 });
        }
      }
      await fakeMessages(page);
      await page.goto(`/${locale}/admin/messages`);
      const talk = page.getByRole("button", { name: FULL_CUSTOMER });
      await expect(talk).toBeVisible();
      await expectWell(page);
      await talk.click();
      await expect(page.getByText("Este es el último mensaje.")).toBeInViewport({ ratio: 1 });
      await expectWell(page);
    });
  }
}

test("on a phone, one conversation is left and another one opened", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, "/es/admin/customers");
  await fakeMessages(page);
  await page.goto("/es/admin/messages");
  for (const name of [FULL_CUSTOMER, "Luis Ortega"]) {
    await page.getByRole("button", { name }).click();
    const heading = page.getByRole("heading", { name });
    await expect(heading).toBeVisible();
    expect((await heading.boundingBox())!.width, "room for the name").toBeGreaterThan(140);
    await expect(page.getByText("Este es el último mensaje.")).toBeInViewport({ ratio: 1 });
    const back = page.getByRole("button", { name: "Volver a las conversaciones" });
    await expect(back).toBeInViewport({ ratio: 1 });
    await back.click();
    await expect(page.getByRole("searchbox")).toBeVisible();
  }
});

test("without a connection, messages, customers and notes say so and recover", async ({ page, context }) => {
  await login(page, "/es/admin/customers");
  const { empty } = await seedCustomers(page);
  const alert = page.locator("main").getByRole("alert");

  await fakeMessages(page);
  await page.goto("/es/admin/messages");
  await expect(page.getByRole("button", { name: "Luis Ortega" })).toBeVisible();
  await page.unrouteAll({ behavior: "wait" });
  await context.setOffline(true);
  await page.getByRole("button", { name: "Luis Ortega" }).click();
  await expect(alert).toContainText("No se pudo cargar esta conversación.");
  await context.setOffline(false);
  await fakeMessages(page);
  await alert.getByRole("button", { name: "Reintentar" }).click();
  await expect(page.getByText("Este es el último mensaje.")).toBeVisible();

  await page.goto("/es/admin/customers");
  await page.waitForLoadState("networkidle");
  await context.setOffline(true);
  await page.getByRole("searchbox").fill("Zoe");
  await expect(alert).toBeVisible();
  await context.setOffline(false);
  await alert.getByRole("button", { name: "Reintentar" }).click();
  await expect(alert).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Zoe", exact: true })).toBeVisible();

  await page.goto(`/es/admin/customers/${empty}`);
  await page.waitForLoadState("networkidle");
  const notes = page.getByRole("region", { name: "Notas" });
  await notes.getByRole("textbox").fill("Timbre roto");
  await context.setOffline(true);
  await notes.getByRole("button", { name: "Guardar notas" }).click();
  await expect(notes.getByRole("alert")).toBeVisible();
  await expect(notes.getByRole("textbox")).toHaveValue("Timbre roto");
  await context.setOffline(false);
  await notes.getByRole("button", { name: "Guardar notas" }).click();
  await expect(notes.getByText("Guardado")).toBeVisible();
  await expect(notes.getByRole("alert")).toHaveCount(0);
});

test("what is saved on a profile is still there after reloading", async ({ page }) => {
  await login(page, "/es/admin/customers");
  await seedOrder(page, { customer: { phone: "5165550633", name: "Nora", messagingChannel: "none" } });
  await page.goto("/es/admin/customers");
  await page.getByRole("searchbox").fill("5165550633");
  await page.getByRole("link", { name: "Nora", exact: true }).click();
  await page.getByRole("button", { name: "Editar nombre" }).click();
  await page.getByRole("textbox", { name: "Nombre" }).fill("Nora Salcedo");
  await page.getByRole("button", { name: "Guardar nombre" }).click();
  await expect(page.getByRole("heading", { name: "Nora Salcedo" })).toBeVisible();
  await page.getByRole("radio", { name: "Español" }).click();
  await expect(page.getByRole("radio", { name: "Español" })).toBeChecked();
  const add = async (field: string, value: string) => {
    await page.getByRole("textbox", { name: field }).or(page.getByRole("combobox", { name: field })).fill(value);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: `Quitar ${value}` })).toBeVisible();
  };
  await add("Etiquetas", "vecina");
  await add("Flores favoritas", "dalias");
  const notes = page.getByRole("region", { name: "Notas" });
  await notes.getByRole("textbox").fill("Llamar por la tarde");
  await notes.getByRole("button", { name: "Guardar notas" }).click();
  await expect(notes.getByText("Guardado")).toBeVisible();
  await page.getByLabel("Para quién").fill("su mamá");
  await page.getByRole("button", { name: "Añadir fecha" }).click();
  await expect(page.getByText("· su mamá")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { name: "Nora Salcedo" })).toBeVisible();
  await expect(page.getByRole("radio", { name: "Español" })).toBeChecked();
  for (const value of ["vecina", "dalias"]) await expect(page.getByRole("button", { name: `Quitar ${value}` })).toBeVisible();
  await expect(notes.getByRole("textbox")).toHaveValue("Llamar por la tarde");
  await expect(page.getByText("· su mamá")).toBeVisible();
});

// ─── Metrics, accounts, gift cards and promos ────────────────────────────────

const FULL_ACCOUNT = "Hotel Etcheverry-Villavicencio Grand Ballroom de Long Island";

async function created(page: Page, url: string, data: unknown = {}) {
  const res = await page.request.post(url, { data });
  expect(res.ok(), `${url} → ${res.status()}`).toBe(true);
  return res.json();
}

/** One account with over $10,000, an open statement and twelve movements; one with nothing. Gift cards and promos of each kind. */
let moneySeeded: Promise<{ full: string; empty: string }> | undefined;
function seedMoney(page: Page) {
  moneySeeded ??= (async () => {
    await seedCustomers(page);
    const { account: full } = await created(page, "/api/admin/accounts", {
      name: FULL_ACCOUNT, billingName: "Guadalupe Montenegro de la Torre", billingPhone: "5165550701", billingEmail: "cuentas-por-pagar@hotel-etcheverry.example.com",
      statementChannel: "sms", termsDays: 3, reminderPlan: [{ offsetDays: -1, channel: "sms" }, { offsetDays: 7, channel: "both" }],
    });
    const { account: empty } = await created(page, "/api/admin/accounts", { name: "Cafetería Luz" });
    const entry = (i: number) => created(page, `/api/admin/accounts/${full.id}/entries`, { kind: i % 4 ? "adjustment" : "credit", amountCents: 128550, note: `Arreglos del salón principal, semana ${i}` });
    for (let i = 1; i <= 9; i++) await entry(i);
    await created(page, `/api/admin/accounts/${full.id}/statements`);
    await created(page, `/api/admin/accounts/${full.id}/payments`, { amountCents: 50000, method: "card-terminal", note: "primer abono" });
    for (let i = 10; i <= 14; i++) await entry(i === 12 ? 11 : i);
    const card = (recipientName: string, amountCents: number, over = {}) => created(page, "/api/admin/gift-cards",
      { amountCents, recipientName, recipientEmail: "alejandra.montenegro.de.la.torre@example.com", reason: "loyalty", ...over });
    await card(LONG_NAME, 100000, { recipientPhone: "5165550702" });
    const { card: gone } = await card("Anulada", 15000);
    await created(page, `/api/admin/gift-cards/${gone.id}/void`);
    await created(page, "/api/admin/promos", { code: "TODASLASREGLAS2027DELPANEL", kind: "fixed", value: 150050, minSubtotalCents: 1000000, maxRedemptions: 500, firstOrderOnly: true, note: "Para clientes del Hotel Etcheverry que vienen por primera vez" });
    const { promo } = await created(page, "/api/admin/promos", { code: "APAGADO10", kind: "percent", value: 10 });
    expect((await page.request.patch(`/api/admin/promos/${promo.id}`, { data: { active: false } })).ok()).toBe(true);
    return { full: full.id as string, empty: empty.id as string };
  })();
  return moneySeeded;
}

/** The numbers of a chart, as big as they end up on screen. */
async function expectChartTextReadable(page: Page) {
  const small = await page.evaluate(() => [...document.querySelectorAll<SVGTextElement>("main svg text")].flatMap((x) => {
    const size = parseFloat(getComputedStyle(x).fontSize) * (x.getScreenCTM()?.a ?? 1);
    return size < 12.9 ? [`${x.textContent}: ${size.toFixed(1)}px`] : [];
  }));
  expect(small, "chart text too small to read").toEqual([]);
}

async function expectDialogWell(page: Page) {
  await expect(page.getByRole("dialog")).toBeVisible();
  await expectTouchSize(page, "[role=dialog]");
  const spill = await page.getByRole("dialog").evaluate((d) => d.scrollWidth - d.clientWidth);
  expect(spill, "side scroll inside the dialog").toBeLessThanOrEqual(1);
  expect((await new AxeBuilder({ page }).include("[role=dialog]").analyze()).violations).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

for (const locale of ["es", "en"]) {
  for (const width of [390, 820, 1280]) {
    const say = (es: string, en: string) => (locale === "es" ? es : en);
    test(`${locale} at ${width}px: metrics, gift cards and promos read well and fit`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setViewportSize({ width, height: 844 });
      await login(page, `/${locale}/admin/promos`);
      await seedMoney(page);
      await page.reload();
      await expectWell(page);

      await page.goto(`/${locale}/admin/metrics`);
      for (const tab of await page.getByRole("tab").all()) {
        await tab.click();
        await expectWell(page);
        await expectChartTextReadable(page);
      }

      await page.goto(`/${locale}/admin/gift-cards`);
      await expectWell(page);
      await page.getByRole("button", { name: say("Emitir gift card", "Issue gift card") }).click();
      await expectDialogWell(page);
      await page.getByRole("row").filter({ hasText: LONG_NAME }).getByRole("button").click();
      await expect(page.getByRole("dialog").getByText("5165550702")).toBeVisible();
      await expectDialogWell(page);
    });

    test(`${locale} at ${width}px: accounts and an account read well and fit`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setViewportSize({ width, height: 844 });
      await login(page, `/${locale}/admin/accounts`);
      const { full, empty } = await seedMoney(page);
      await page.reload();
      await expectWell(page);
      await page.getByRole("button", { name: say("Nueva cuenta", "New account") }).click();
      await expectDialogWell(page);
      for (const id of [empty, full]) {
        await page.goto(`/${locale}/admin/accounts/${id}`);
        await expectWell(page);
      }
      for (const name of [say("Registrar pago", "Record payment"), say("Crédito / ajuste", "Credit / adjustment")]) {
        await page.getByRole("button", { name }).click();
        await expectDialogWell(page);
      }
      await page.getByRole("button", { name: say("Editar", "Edit"), exact: true }).click();
      await page.getByRole("button", { name: say("Reprogramar", "Reschedule") }).first().click();
      await page.getByRole("button", { name: say("Agregar contacto", "Add contact") }).click();
      await page.getByRole("searchbox").fill("5165550611");
      await expect(page.getByRole("button", { name: FULL_CUSTOMER })).toBeVisible();
      await expectWell(page);
    });
  }
}

test("without a connection, metrics, promos, accounts and gift cards say so and recover", async ({ page, context }) => {
  await login(page, "/es/admin/promos");
  const { empty } = await seedMoney(page);
  await page.reload();
  const alert = page.locator("main, [role=dialog]").getByRole("alert");

  const code = page.getByRole("switch", { name: "TODASLASREGLAS2027DELPANEL" });
  await context.setOffline(true);
  await code.click();
  await expect(alert).toContainText("Sigue activo");
  await expect(code).toBeChecked();
  await context.setOffline(false);
  await code.click();
  await expect(code).not.toBeChecked();
  await expect(alert).toHaveCount(0);
  await code.click();
  await expect(code).toBeChecked();

  await page.goto("/es/admin/metrics");
  const period = page.getByRole("button", { name: "7 días", exact: true });
  await context.setOffline(true);
  await period.click();
  await expect(alert).toContainText("No se pudo actualizar");
  await expect(period).toHaveAttribute("aria-pressed", "false");
  await context.setOffline(false);
  await alert.getByRole("button", { name: "Reintentar" }).click();
  await expect(period).toHaveAttribute("aria-pressed", "true");
  await expect(alert).toHaveCount(0);

  await page.goto(`/es/admin/accounts/${empty}`);
  await page.getByRole("button", { name: "Registrar pago" }).click();
  await page.getByLabel("Monto").fill("3.25");
  await context.setOffline(true);
  await page.getByRole("button", { name: "Registrar $3.25" }).click();
  await expect(alert).toContainText("Revisa los movimientos antes de repetirlo");
  await expect(page.getByLabel("Monto")).toHaveValue("3.25");
  await context.setOffline(false);
  await page.getByRole("button", { name: "Registrar $3.25" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Movimientos" }).getByText("-$3.25").first()).toBeVisible();

  await page.goto("/es/admin/gift-cards");
  await page.getByRole("row").filter({ hasText: LONG_NAME }).getByRole("button").click();
  await expect(page.getByRole("dialog").getByText("5165550702")).toBeVisible();
  await context.setOffline(true);
  await page.getByRole("button", { name: "Reenviar email y SMS" }).click();
  await expect(alert).toContainText("No se pudo confirmar el envío");
  await context.setOffline(false);
});

test("a payment typed with a comma, the terms, a code and a voided card are still there after reloading", async ({ page }) => {
  await login(page, "/es/admin/accounts");
  const name = `Florería ${Date.now().toString(36)}`;
  await page.getByRole("button", { name: "Nueva cuenta" }).click();
  await page.keyboard.type(name); // the window opens ready for it
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name })).toBeVisible();

  await page.getByRole("button", { name: "Registrar pago" }).click();
  await page.keyboard.type("12,50");
  await expect(page.getByRole("button", { name: "Registrar $12.50" })).toBeEnabled();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Editar", exact: true }).click();
  await page.getByLabel(/Plazo/).fill("21");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("status")).toHaveText("Guardado");
  await page.reload();
  await expect(page.getByText(/21 días de plazo/)).toBeVisible();
  const ledger = page.getByRole("region", { name: "Movimientos" });
  await expect(ledger.locator("tbody tr")).toHaveCount(1); // Enter twice, one payment
  await expect(ledger).toContainText("-$12.50");

  const unique = `HOY${Date.now().toString(36)}`.toUpperCase();
  await page.goto("/es/admin/promos");
  await page.getByLabel("Código", { exact: true }).fill(unique);
  await page.getByRole("button", { name: "Crear código" }).click();
  const code = page.getByRole("switch", { name: unique });
  await code.focus();
  await page.keyboard.press("Space");
  await expect(code).not.toBeChecked();
  await page.reload();
  await expect(code).not.toBeChecked();

  await created(page, "/api/admin/gift-cards", { amountCents: 5000, recipientName: unique, recipientEmail: "ana@example.com", reason: "loyalty" });
  await page.goto("/es/admin/gift-cards");
  const row = page.getByRole("row").filter({ hasText: unique });
  await row.getByRole("button").focus();
  await page.keyboard.press("Enter");
  page.once("dialog", (d) => void d.accept());
  await page.getByRole("dialog").getByRole("button", { name: "Anular" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await expect(row).toContainText("Anulada");

  await page.goto("/es/admin/metrics");
  await page.getByRole("tab", { name: "Ventas" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Operación" })).toBeFocused();
  await expect(page.getByRole("tabpanel", { name: "Operación" })).toBeVisible();
});

// ─── Pipeline, campaigns, events, settings and catalog prices ────────────────

const LONG_LEAD = "Alejandra Guadalupe Montenegro de la Torre y Villavicencio";
const LONG_EVENT = "Boda de Alejandra Guadalupe Montenegro y Juan Sebastián Villavicencio en el jardín";

const patched = async (page: Page, url: string, data: unknown) =>
  expect((await page.request.patch(url, { data })).ok(), url).toBe(true);

const ymd = (page: Page, days: number) => page.evaluate((d) => {
  const at = new Date(); at.setDate(at.getDate() + d);
  return at.toLocaleDateString("en-CA");
}, days);

/** A lead on every stage, one of them late; two drafts and someone to send them to; three events, one with bases still out. */
let studioSeeded: Promise<{ event: string }> | undefined;
function seedStudio(page: Page) {
  studioSeeded ??= (async () => {
    const lead = async (name: string, stage: string | null, over = {}) => {
      const { inquiry } = await created(page, "/api/admin/inquiries", {
        type: "wedding", contact: { name, email: "alejandra.montenegro.de.la.torre@example.com", phone: "5165550801" }, budgetBand: "25k+", ...over,
      });
      if (stage) await patched(page, `/api/admin/inquiries/${inquiry.id}`, { stage });
      return inquiry.id as string;
    };
    const late = await lead(LONG_LEAD, "contactado", { eventDate: await ymd(page, 200), venue: "The Swan Club on the Harbor, Roslyn", guests: 240, notes: "Prefiere peonías" });
    await patched(page, `/api/admin/inquiries/${late}`, { followUpDate: await ymd(page, -3) });
    await lead("Nora Salcedo", null, { type: "event", company: "Fundación Bryant", frequency: "monthly" });
    await lead("Laura Pineda", "propuesta", { budgetBand: "10-25k" });
    await lead("Marisol Vega", "reservado", { budgetBand: "5-10k" });
    await lead("Susan Klein", "completado", { budgetBand: "open" });

    await created(page, "/api/admin/orders", {
      source: "phone", customer: { phone: "5165550802", name: "Ana Restrepo", messagingChannel: "sms" }, fulfillment: { method: "in-store" },
      lines: [{ kind: "custom", title: "Ramo", priceCents: 7500, qty: 1 }], payment: { status: "pending" },
    });
    const { customers } = await (await page.request.get("/api/admin/customers?q=5165550802")).json();
    await created(page, `/api/admin/customers/${customers[0].id}/tags`, { tag: "sms-marketing" });
    await created(page, "/api/admin/campaigns", { bodyEs: "Hola {nombre}, esta semana los centros de mesa de otoño vienen con 10% de descuento. Escríbenos y te apartamos el tuyo.", bodyEn: "" });
    await created(page, "/api/admin/campaigns", { bodyEs: "Borrador para abrir, {nombre}", bodyEn: "Draft to open, {nombre}" });

    const { material: base } = await created(page, "/api/admin/materials", { kind: "base", name: "Base dorada alta con candelabro" });
    const { material: rose } = await created(page, "/api/admin/materials", { kind: "flower", name: "Rosa Quicksand", unit: "stem" });
    const event = async (name: string, days: number, over = {}) => {
      const { event: { id } } = await created(page, "/api/admin/events", { name, type: "wedding", eventDate: await ymd(page, days), venue: "The Swan Club", ...over });
      return id as string;
    };
    const fill = async (id: string) => {
      const op = (data: unknown) => created(page, `/api/admin/events/${id}/ops`, data);
      const section = (await op({ op: "section.add", name: "Recepción" })).event.sections.at(-1).id;
      const item = (await op({ op: "item.add", sectionId: section, name: "Centros de mesa altos" })).event.sections.at(-1).items[0].id;
      await op({ op: "recipe.set", itemId: item, lines: [{ materialId: rose.id, qtyPerItem: 40, rented: false }, { materialId: base.id, qtyPerItem: 1, rented: true }] });
    };
    const next = await event(LONG_EVENT, 21);
    await fill(next);
    await fill(await event("Boda pasada", -20));
    await event("Gala Bryant", 60, { type: "event" });
    return { event: next };
  })();
  return studioSeeded;
}

for (const locale of ["es", "en"]) {
  for (const width of [390, 820, 1280]) {
    const say = (es: string, en: string) => (locale === "es" ? es : en);
    test(`${locale} at ${width}px: pipeline and campaigns read well and fit`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setViewportSize({ width, height: 844 });
      await login(page, `/${locale}/admin/pipeline`);
      await seedStudio(page);
      await page.reload();
      await expectWell(page);
      await page.getByRole("button", { name: say("Nuevo lead", "New lead") }).click();
      await expectDialogWell(page);
      await page.getByRole("button", { name: LONG_LEAD }).first().click();
      await page.getByRole("dialog").getByRole("button", { name: say("Marcar perdido", "Mark lost") }).click();
      await expect(page.getByRole("dialog")).toHaveCount(1); // the panel behind is out of reach
      await expectTouchSize(page, "[role=dialog]");
      await page.keyboard.press("Escape");
      await expectDialogWell(page);

      await page.goto(`/${locale}/admin/campaigns`);
      await expect(page.getByRole("button", { name: say("Abrir", "Open") }).first()).toBeVisible();
      await expectWell(page);
      await page.getByRole("button", { name: say("Abrir", "Open") }).first().click();
      const send = page.getByRole("button", { name: say("Enviar a", "Send to") });
      await expect(send).toBeEnabled();
      await expectWell(page);
      await page.getByRole("textbox").first().press("End");
      await page.keyboard.type(" hoy");
      await expect(send).toBeDisabled();
      await expectWell(page);
    });

    test(`${locale} at ${width}px: events, their sheet and materials read well and fit`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setViewportSize({ width, height: 844 });
      await login(page, `/${locale}/admin/events`);
      const { event } = await seedStudio(page);
      await page.reload();
      await expect(page.getByText(LONG_EVENT).first()).toBeVisible();
      await expectWell(page);
      await page.getByRole("button", { name: say("Nuevo evento", "New event") }).click();
      await expectDialogWell(page);
      for (const route of [`events/${event}`, "events/materials"]) {
        await page.goto(`/${locale}/admin/${route}`);
        await expectWell(page);
      }
    });

    test(`${locale} at ${width}px: settings and catalog prices read well and fit`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setViewportSize({ width, height: 844 });
      await login(page, `/${locale}/admin/settings`);
      await expect(page.getByRole("switch")).toHaveCount(2);
      await expectWell(page);
      await page.goto(`/${locale}/admin/products`);
      await page.getByRole("searchbox").fill("rose");
      await page.getByRole("button", { name: say("Editar precio", "Edit price") }).first().click();
      await page.keyboard.type("x");
      await page.keyboard.press("Enter");
      await expect(page.getByRole("main").getByText(say("Escribe un precio", "Type a price"))).toBeVisible();
      await expectWell(page);
    });
  }
}

test("without a connection, pipeline, campaigns, events, settings and prices say so and recover", async ({ page, context }) => {
  test.setTimeout(120_000);
  await login(page, "/es/admin/pipeline");
  await seedStudio(page);
  await page.reload();
  const alert = page.locator("main, [role=dialog]").getByRole("alert");

  await page.getByRole("button", { name: "Laura Pineda" }).first().click();
  const stage = page.getByLabel("Etapa");
  await expect(stage).toBeEnabled();
  await context.setOffline(true);
  await stage.selectOption("contactado");
  await expect(alert).toContainText("No se guardó");
  await expect(stage).toHaveValue("propuesta");
  await context.setOffline(false);
  await stage.selectOption("contactado");
  await expect(stage).toHaveValue("contactado");
  await expect(alert).toHaveCount(0);
  await stage.selectOption("propuesta");
  await expect(stage).toBeEnabled();

  await page.goto("/es/admin/campaigns");
  await page.getByRole("textbox").first().fill("Hola {nombre}, sin conexión");
  await context.setOffline(true);
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect(alert).toContainText("No se pudo guardar");
  await context.setOffline(false);
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect(page.getByText("Hola Ana, sin conexión")).toBeVisible();

  await page.goto("/es/admin/events");
  await page.getByRole("button", { name: "Nuevo evento" }).click();
  await page.keyboard.type("Sin conexión");
  await context.setOffline(true);
  await page.keyboard.press("Enter");
  await expect(alert).toContainText("Revisa la lista de eventos");
  await context.setOffline(false);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.goto("/es/admin/settings");
  const live = page.getByRole("switch", { name: "SMS en vivo" });
  const was = await live.getAttribute("aria-checked");
  await context.setOffline(true);
  await live.click();
  await expect(alert).toContainText("No se pudo guardar");
  await expect(live).toHaveAttribute("aria-checked", was!);
  await context.setOffline(false);

  await page.goto("/es/admin/products");
  await page.getByRole("button", { name: /^Editar precio/ }).first().click();
  await context.setOffline(true);
  await page.keyboard.press("Enter");
  await expect(alert).toContainText("El precio no se guardó");
  await context.setOffline(false);
});

test("settings that don't load are never shown as empty, and come back", async ({ page }) => {
  await login(page, "/es/admin/promos");
  await page.route("**/api/admin/settings", (r) => r.abort());
  await page.goto("/es/admin/settings");
  await expect(page.locator("main").getByRole("alert")).toHaveCount(2);
  await expect(page.getByText("Sin configurar")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Guardar link" })).toBeDisabled();
  await expectNoSideScroll(page);
  await page.unroute("**/api/admin/settings");
  const again = page.getByRole("button", { name: "Reintentar" });
  for (const left of [1, 0]) {
    await again.first().click();
    await expect(again).toHaveCount(left);
  }
  await expect(page.getByRole("switch")).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Guardar link" })).toBeEnabled();
});

test("with the keyboard alone: a lead is noted and lost, a campaign goes out in simulation, a price and the review link stay", async ({ page }) => {
  test.setTimeout(120_000);
  await login(page, "/es/admin/pipeline");
  await seedStudio(page);
  const name = `Lead ${Date.now().toString(36)}`;
  await page.getByRole("button", { name: "Nuevo lead" }).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.type(name);
  await page.keyboard.press("Tab");
  await page.keyboard.type("ana@example.com");
  await page.keyboard.press("Tab");
  await page.keyboard.type("5165550803");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const card = page.getByRole("button", { name });
  await card.focus();
  await page.keyboard.press("Enter");
  await page.getByLabel("Notas").focus();
  await page.keyboard.type("Llamar el lunes");
  await page.getByRole("dialog").getByRole("button", { name: "Guardar" }).press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Guardado" })).toBeVisible();
  await page.reload();
  await card.press("Enter");
  await expect(page.getByLabel("Notas")).toHaveValue("Llamar el lunes");
  await page.getByRole("button", { name: "Marcar perdido" }).press("Enter");
  await page.keyboard.type("Eligió otra florería");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: /^Marcar perdido/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(card).toHaveCount(0);

  await page.goto("/es/admin/campaigns");
  await page.getByRole("textbox").first().fill(`Hola {nombre}, ${name}`);
  await page.getByRole("button", { name: "Guardar borrador" }).press("Enter");
  await expect(page.getByText(`Hola Ana, ${name}`)).toBeVisible();
  page.once("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: /^Enviar a \d+ clientes/ }).press("Enter");
  await expect(page.getByRole("heading", { name: "Campaña enviada" })).toBeVisible();
  await expect(page.getByTestId("stat-failed")).toHaveText("0");
  await page.reload();
  await expect(page.getByRole("listitem").filter({ hasText: name })).toContainText("Enviada");

  await page.goto("/es/admin/products");
  const edit = page.getByRole("button", { name: /^Editar precio/ }).first();
  const label = (await edit.getAttribute("aria-label"))!;
  await edit.press("Enter");
  await page.keyboard.type("85,50"); // replaces what was there
  await page.keyboard.press("Enter");
  await expect(page.getByText("Guardado")).toBeVisible();
  await expect(edit).toBeFocused();
  await page.reload();
  await expect(page.getByText("$85.50").first()).toBeVisible();
  await page.getByRole("button", { name: label.replace("Editar precio", "Restaurar precio base"), exact: true }).press("Enter");
  await expect(page.getByText("Guardado")).toBeVisible();

  await page.goto("/es/admin/settings");
  const link = page.getByLabel("Dirección del link");
  const save = page.getByRole("button", { name: "Guardar link" });
  await expect(save).toBeEnabled();
  const before = await link.inputValue();
  await link.fill("https://g.page/r/prueba/review");
  await save.press("Enter");
  await expect(page.getByRole("status")).toBeVisible();
  await page.reload();
  await expect(link).toHaveValue("https://g.page/r/prueba/review");
  await link.fill(before);
  await save.press("Enter");
  await expect(page.getByRole("status")).toBeVisible();
});
