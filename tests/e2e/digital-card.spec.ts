import { test, expect } from "@playwright/test";

const PASSWORD = process.env.INTAKE_PASSWORD ?? "test-pass";
const CARD_URL = "https://tarjetas.makythedivaflowers.com/i/e2e-demo";

test("an order's digital card link prepares, then redirects", async ({ page }) => {
  await page.goto("/en/admin/login?next=/en/admin/intake");
  await page.fill("input[type='password']", PASSWORD);
  await page.click("button[type='submit']");
  await page.waitForURL(/\/admin\/intake/);

  // Same walk-in delivery flow as admin-intake.spec.ts, to get a real order id.
  await page.click("button:has-text('Walk-in')");
  await page.getByLabel("Phone", { exact: true }).fill("5165550371");
  await page.getByLabel("Name", { exact: true }).fill("E2E Digital Card");
  await page.click("button:has-text('Delivery')");
  await page.getByLabel("Recipient", { exact: true }).fill("Raymond");
  await page.getByLabel("Recipient phone").fill("5165550399");
  await page.getByLabel("Street and number").fill("1 Main St, Albertson NY 11507");
  // No Google Places API key in the test env, so the address autocomplete
  // dropdown never appears (see app/api/admin/places/autocomplete/route.ts);
  // city/zip must be filled directly. "City"/"ZIP" also appear in the buyer
  // address block above, so scope to the second (recipient) occurrence.
  await page.getByLabel("City").nth(1).fill("Albertson");
  await page.getByLabel("ZIP").nth(1).fill("11507");
  await page.locator("main button:has(img)").first().click();
  await page.click("button:has-text('Cash')");
  await page.click("button:has-text('Save and print ticket')");
  await page.waitForURL(/\?ok=do_/);
  const orderId = new URL(page.url()).searchParams.get("ok")!;

  const activated = await page.request.post(`/api/admin/orders/${orderId}/digital-card`);
  expect(activated.ok()).toBe(true);
  const { code } = (await activated.json()) as { code: string };

  const preparing = await page.request.get(`/c/${code}`, { maxRedirects: 0 });
  expect(preparing.status()).toBe(200);
  expect(await preparing.text()).toContain('<meta name="robots" content="noindex">');

  const patched = await page.request.patch(`/api/admin/orders/${orderId}/digital-card`, {
    data: { targetUrl: CARD_URL },
  });
  expect(patched.ok()).toBe(true);

  const redirect = await page.request.get(`/c/${code}`, { maxRedirects: 0 });
  expect(redirect.status()).toBe(302);
  expect(redirect.headers()["location"]).toBe(CARD_URL);

  const unknown = await page.request.get("/c/Nope1234", { maxRedirects: 0 });
  expect(unknown.status()).toBe(404);
});
