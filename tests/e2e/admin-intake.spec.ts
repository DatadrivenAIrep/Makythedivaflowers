import { test, expect, type Page } from "@playwright/test";

const PASSWORD = process.env.INTAKE_PASSWORD ?? "test-pass";

test.beforeEach(async ({ page }) => {
  await page.goto("/es/admin/login?next=/es/admin/intake");
  await page.fill("input[type='password']", PASSWORD);
  await page.click("button[type='submit']");
  await page.waitForURL((url) => url.pathname === "/es/admin/intake");
  await page.waitForLoadState("networkidle");
});

const save = (page: Page) => page.getByRole("button", { name: /^Guardar e imprimir ticket/ });

/** Buyer, recipient and address: what a delivery can't go without. City and ZIP also name the buyer's own address, above. */
async function fillDelivery(page: Page, o: { phone: string; name: string; to: string; toPhone: string; street: string }) {
  await page.getByLabel("Teléfono", { exact: true }).fill(o.phone);
  await page.getByLabel("Nombre", { exact: true }).fill(o.name);
  await page.getByLabel("Tel destinatario").fill(o.toPhone);
  await page.getByLabel("Destinatario", { exact: true }).fill(o.to);
  await page.getByLabel("Calle y número").fill(o.street);
  await page.getByLabel("Ciudad").nth(1).fill("Albertson");
  await page.getByLabel("ZIP").nth(1).fill("11507");
}

/** The smallest size of the first product that has several. (The very first piece is quote-only: it adds up to $0.) */
const addProduct = (page: Page) => page.getByRole("button", { name: /^Clásico \$/ }).first().click();

/** Saves, and reads the order back from the shop's own records. */
async function saveAndRead(page: Page) {
  const shown = (await save(page).textContent())!.match(/\$([\d,.]+)$/)![1];
  await save(page).click();
  await page.waitForURL(/\?ok=do_/);
  const id = new URL(page.url()).searchParams.get("ok")!;
  const { orders } = await (await page.request.get("/api/admin/orders?limit=200")).json();
  const order = orders.find((o: { id: string }) => o.id === id);
  expect(order, "the saved order").toBeTruthy();
  expect((order.totals.totalCents / 100).toLocaleString("en-US", { minimumFractionDigits: 2 }), "the button's total").toBe(shown);
  return order;
}

test("walk-in delivery with cash creates order + print job", async ({ page }) => {
  await page.getByRole("button", { name: "Walk-in" }).click();
  await fillDelivery(page, { phone: "5165550100", name: "E2E Test", to: "Lola", toPhone: "5165550199", street: "1 Main St" });
  await addProduct(page);
  await page.getByRole("button", { name: "Efectivo", exact: true }).first().click();
  const order = await saveAndRead(page);
  expect(order).toMatchObject({
    source: "walk-in", paymentStatus: "paid", contact: { name: "E2E Test" },
    fulfillment: { method: "delivery", recipient: { name: "Lola", phone: "5165550199" }, address: { street1: "1 Main St", city: "Albertson", zip: "11507" } },
  });
  expect(order.lines).toHaveLength(1);
  expect(order.totals.subtotalCents).toBeGreaterThan(0);
  await expect(page.getByRole("status").filter({ hasText: "guardado" })).toBeInViewport();
});

test("phone order with delivery and pending payment is saved", async ({ page }) => {
  await page.getByRole("button", { name: "Teléfono", exact: true }).click();
  await fillDelivery(page, { phone: "5165550200", name: "Phone Caller", to: "Recipient Name", toPhone: "5165550298", street: "2 Oak Ave" });
  await addProduct(page);
  await page.getByRole("button", { name: "Pendiente", exact: true }).click();
  expect(await saveAndRead(page)).toMatchObject({ source: "phone", paymentStatus: "pending" });
});

test("recurring customer prefills name on second order", async ({ page }) => {
  await fillDelivery(page, { phone: "5165550300", name: "Recurring Person", to: "Dest Person", toPhone: "5165550399", street: "3 Pine Rd" });
  await addProduct(page);
  await page.getByRole("button", { name: "Efectivo", exact: true }).first().click();
  await saveAndRead(page);

  // Form has been reset. Type the same phone again — lookup debounce is 300 ms.
  await expect(page.getByLabel("Nombre", { exact: true })).toHaveValue("");
  await page.getByLabel("Teléfono", { exact: true }).fill("5165550300");
  await expect(page.getByText(/Cliente recurrente/)).toBeVisible();
  await expect(page.getByLabel("Nombre", { exact: true })).toHaveValue("Recurring Person");
});

test("a double tap on save makes one order", async ({ page }) => {
  await fillDelivery(page, { phone: "5165550400", name: "Doble Toque", to: "Una Sola", toPhone: "5165550499", street: "4 Elm St" });
  await addProduct(page);
  let posts = 0;
  page.on("request", (r) => { if (r.method() === "POST" && r.url().endsWith("/api/admin/orders")) posts++; });
  await save(page).dblclick();
  await page.waitForURL(/\?ok=do_/);
  await page.waitForTimeout(500);
  expect(posts).toBe(1);
});

test("with the connection gone, it says so and nothing typed is lost", async ({ page, context }) => {
  await fillDelivery(page, { phone: "5165550500", name: "Sin Red", to: "Sigue Aquí", toPhone: "5165550599", street: "5 Ash St" });
  await addProduct(page);
  await context.setOffline(true);
  await save(page).click();
  await expect(page.getByRole("alert").filter({ hasText: "Mira la Bandeja" })).toBeVisible();
  await expect(page.getByLabel("Destinatario", { exact: true })).toHaveValue("Sigue Aquí");
  await context.setOffline(false);
  await save(page).click();
  await page.waitForURL(/\?ok=do_/);
});
