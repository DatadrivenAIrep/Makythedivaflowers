import { test, expect, type Page } from "@playwright/test";

/**
 * A first visit from a phone, with the cookie notice never answered. The notice
 * used to float above everything: it sat on top of the bag's «Continue to
 * checkout» and of the product page's buy bar. Playwright only clicks what a
 * finger could reach, so these fail if the notice covers either again.
 */
test.use({ viewport: { width: 375, height: 667 } });

const LANGUAGES = [
  { locale: "en", notice: "Cookie notice", accept: "Got it", add: /add to bag/i, bag: /your bag/i, pay: /continue to checkout/i },
  { locale: "es", notice: "Aviso de cookies", accept: "OK", add: /agregar al carrito/i, bag: /tu bolsa/i, pay: /continuar al pago/i },
] as const;

for (const t of LANGUAGES) {
  test.describe(t.locale, () => {
    const notice = (page: Page) => page.getByRole("region", { name: t.notice });

    test("buys from the bar at the bottom without answering the notice", async ({ page }) => {
      await page.goto(`/${t.locale}/product/a-thousand-heartbeats`);
      await expect(notice(page)).toBeVisible();

      // Far enough from the page's own button for the bar to take over.
      await page.evaluate(() => window.scrollTo(0, 0));
      const bar = page.locator("[data-bottom-bar]").getByRole("button", { name: t.add });
      await expect(bar).toBeVisible();
      await bar.click({ timeout: 5_000 });

      const bag = page.getByRole("dialog", { name: t.bag });
      await bag.getByRole("link", { name: t.pay }).click({ timeout: 5_000 });
      await expect(page).toHaveURL(new RegExp(`/${t.locale}/checkout`), { timeout: 15_000 });
      await expect(notice(page)).toBeVisible();
    });

    test("speaks the page's language and stays away once accepted", async ({ page }) => {
      await page.goto(`/${t.locale}`);
      await notice(page).getByRole("button", { name: t.accept }).click();
      await expect(notice(page)).toBeHidden();
      await page.reload();
      await expect(page.getByRole("contentinfo")).toBeVisible();
      await expect(notice(page)).toBeHidden();
    });
  });
}
