// tests/e2e/funeral-partners.spec.ts
// It creates a funeral home, takes an order and prints a ticket. Never run it
// against a dev server with real keys (card, SMS, email): playwright.config.ts
// reuses whatever already answers on its port, with that server's keys and data.
import { test, expect, type Page } from "@playwright/test";

const PASSWORD = process.env.INTAKE_PASSWORD ?? "test-pass";
const WIDTHS = [390, 1280];

/**
 * Nothing may stick out past the right edge, or past the edge of a box that
 * cuts it off. The page's own scroll width is not enough, since a clipping
 * parent hides the overflow (every checkout step sits in one), so every box is
 * measured. Left out: what a sideways scroller holds, pictures and
 * aria-hidden decoration a frame crops, and screen-reader-only text.
 */
async function expectNoOverflow(page: Page, where: string) {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(() => page.evaluate(() => {
        const edge = document.documentElement.clientWidth;
        // A picture, or a wrapper with nothing in it but pictures.
        const isPicture = (el: Element) =>
          el.matches("img, video, picture") ||
          (!!el.querySelector("img, video") && !el.textContent?.trim() && !el.querySelector("input, select, textarea, button"));
        const sticksOut = (el: Element) => {
          let limit = edge;
          for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
            const { overflowX } = getComputedStyle(p);
            if (overflowX === "visible") continue;
            const { right, width: w, height: h } = p.getBoundingClientRect();
            // Screen-reader-only text: a 1px box that nobody sees.
            if (w <= 1 && h <= 1) return false;
            if ((overflowX === "auto" || overflowX === "scroll") && right <= edge + 1) return false;
            if (isPicture(el) && p.querySelector("img, video")) return false;
            // Decoration (glows, petals) is meant to be cropped by its frame.
            if (el.closest('[aria-hidden="true"]')) return false;
            limit = Math.min(limit, right);
          }
          return el.getBoundingClientRect().right > limit + 1;
        };
        const out = [...document.body.querySelectorAll("*")]
          .filter((el) => el.getBoundingClientRect().width > 0 && sticksOut(el))
          .map((el) => `${el.tagName}#${el.id}.${el.getAttribute("class")?.slice(0, 60)}`);
        if (document.documentElement.scrollWidth > edge) out.unshift(`page scrolls: ${document.documentElement.scrollWidth}`);
        return out.slice(0, 5);
      }), { message: `${where} at ${width}px` })
      .toEqual([]);
  }
  await page.setViewportSize({ width: 1280, height: 900 });
}

test("funeral home partner: from its link to a confirmed commission", async ({ page, browser }) => {
  // A first visit to each route compiles it.
  test.setTimeout(420_000);

  const unique = Date.now().toString(36);
  // A long name, as real ones are, so the overflow checks have something to measure.
  const home = `E2E ${unique} Funeral Home and Cremation Chapel of Roslyn Heights`;
  // The panel suggests the link name from it, cut at 60 characters.
  const slug = home.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 60).replace(/-$/, "");
  const street = `${Date.now() % 100_000} Mineola Ave`;
  const honored = "Rosa Alvarez";

  await page.goto("/en/admin/login?next=/en/admin/funeral-homes");
  await page.fill("input[type='password']", PASSWORD);
  await page.click("button[type='submit']");
  await page.waitForURL((url) => url.pathname === "/en/admin/funeral-homes");
  await page.waitForLoadState("networkidle");

  // Create and activate, on the default terms: 20% base, no higher step.
  await page.getByRole("button", { name: "New funeral home" }).click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Name", { exact: true }).fill(home);
  await form.getByLabel("Phone", { exact: true }).fill("5165550142");
  await form.getByLabel("Address", { exact: true }).fill(street);
  await form.getByLabel("City", { exact: true }).fill("Roslyn Heights");
  await form.getByLabel("ZIP code").fill("11577");
  await expect(form.getByLabel("Link name")).toHaveValue(slug);
  await form.getByRole("button", { name: "Save and activate" }).click();
  await page.waitForURL(/\/admin\/funeral-homes\/[^/]+$/);
  await expect(page.getByRole("heading", { name: home })).toBeVisible();
  const partnerUrl = new URL(page.url()).pathname;
  await expect(page.getByLabel("Link", { exact: true })).toHaveValue(new RegExp(`/f/${slug}$`));

  await page.goto("/en/admin/funeral-homes");
  await expect(page.getByRole("link", { name: home })).toBeVisible();
  await expectNoOverflow(page, "the Funeral homes list");

  // A dev server reloads every open page when it compiles a new route, which
  // would undo the family's first press: compile theirs before they arrive.
  for (const route of ["/en/product/a-thousand-heartbeats", "/en/checkout", "/api/referral"]) await page.request.get(route);

  // The family: its own browser, with no panel session.
  const family = await browser.newContext({ locale: "en-US" });
  // The welcome popup opens on a timer, over whatever page a slow first load is on.
  await family.addInitScript(() => window.localStorage.setItem("diva_welcome_offer_seen", String(Date.now())));
  const shop = await family.newPage();
  await shop.goto(`/f/${slug}`);
  await expect(shop).toHaveURL(new RegExp(`/en/funeral-homes/${slug}$`));
  await expect(shop.getByRole("heading", { level: 1 })).toHaveText(`Flowers for the families of ${home}`);
  await expect(shop.getByText(`We deliver directly to ${street}, Roslyn Heights`)).toBeVisible();
  await expectNoOverflow(shop, "the funeral home's page");

  await shop.locator("main a[href*='/product/']").first().click();
  await shop.getByRole("button", { name: /add to bag/i }).click();
  const bag = shop.getByRole("dialog", { name: /your bag/i });
  await bag.getByRole("link", { name: /continue to checkout/i }).click();
  await expect(shop.getByRole("heading", { name: /checkout/i })).toBeVisible();
  await shop.getByRole("textbox", { name: "Your name" }).fill("E2E Family");
  await shop.getByRole("textbox", { name: "Email", exact: true }).fill("family@example.com");
  await shop.getByLabel(/phone/i).first().fill("5165550100");
  await shop.getByRole("button", { name: /continue/i }).first().click();

  // Waits on /api/referral, which a dev server compiles on this first call.
  await expect(shop.getByRole("textbox", { name: "In memory of" })).toBeVisible({ timeout: 120_000 });
  await expect(shop.getByRole("textbox", { name: "Place", exact: true })).toHaveValue(home);
  await expect(shop.getByRole("textbox", { name: /street address/i })).toHaveValue(street);
  await expect(shop.getByRole("textbox", { name: "City", exact: true })).toHaveValue("Roslyn Heights");
  await expect(shop.getByRole("textbox", { name: /zip code/i })).toHaveValue("11577");
  await expect(shop.getByRole("textbox", { name: /recipient phone/i })).toHaveValue(/516.*555.*0142/);
  await shop.getByRole("textbox", { name: "In memory of" }).fill(honored);
  await expectNoOverflow(shop, "checkout");
  // It stops here: the next step asks Stripe for a card payment.
  await family.close();

  // The home's phone was wrong: it is corrected on its own page.
  await page.goto(partnerUrl);
  await page.waitForLoadState("networkidle");
  const details = page.getByRole("region", { name: "Funeral home details" });
  await details.getByRole("button", { name: "Change details" }).click();
  await details.getByLabel("Phone", { exact: true }).fill("5165550143");
  await expectNoOverflow(page, "the funeral home's details form");
  await details.getByRole("button", { name: "Save details" }).click();
  await expect(details.getByText("Details saved.")).toBeVisible();
  await expect(details.getByText("(516) 555-0143")).toBeVisible();

  // Someone else in the family was sent the page's own address, not the link.
  const cousin = await browser.newContext({ locale: "en-US" });
  await cousin.addInitScript(() => window.localStorage.setItem("diva_welcome_offer_seen", String(Date.now())));
  const other = await cousin.newPage();
  await other.goto(`/en/funeral-homes/${slug}`);
  await expect.poll(async () => (await cousin.cookies()).find((c) => c.name === "diva_ref")?.value, { timeout: 120_000 })
    .toMatch(new RegExp(`^${slug}\\.web\\.`));

  // Their order is a birthday bouquet: nothing is filled in, but the home is one press away.
  await other.goto("/en/product/a-thousand-heartbeats");
  await other.getByRole("button", { name: /add to bag/i }).click();
  await other.getByRole("dialog", { name: /your bag/i }).getByRole("link", { name: /continue to checkout/i }).click();
  await other.getByRole("textbox", { name: "Your name" }).fill("E2E Cousin");
  await other.getByRole("textbox", { name: "Email", exact: true }).fill("cousin@example.com");
  await other.getByLabel(/phone/i).first().fill("5165550101");
  await other.getByRole("button", { name: /continue/i }).first().click();
  const deliverThere = other.getByRole("button", { name: `Deliver to ${home}` });
  await expect(deliverThere).toBeVisible({ timeout: 120_000 });
  await expect(other.getByRole("textbox", { name: "In memory of" })).toHaveCount(0);
  await expect(other.getByRole("textbox", { name: /street address/i })).toHaveValue("");
  await expect(other.getByRole("textbox", { name: /recipient phone/i })).toHaveValue("");
  await expectNoOverflow(other, "checkout with an ordinary piece");
  await deliverThere.click();
  await expect(other.getByRole("textbox", { name: /street address/i })).toHaveValue(street);
  await expect(other.getByRole("textbox", { name: "Place", exact: true })).toHaveValue(home);
  await expect(other.getByRole("textbox", { name: /recipient phone/i })).toHaveValue(/516.*555.*0143/);
  await cousin.close();

  // The shop takes a referred order by phone: $200.00 of flowers, not paid yet.
  await page.goto("/en/admin/intake");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Phone", exact: true }).click();
  await page.getByLabel("Phone", { exact: true }).fill("5165550177");
  await page.getByLabel("Name", { exact: true }).fill("E2E Buyer");
  await page.getByLabel("Recipient phone").fill("5165550178");
  await page.getByLabel("Recipient", { exact: true }).fill(honored);
  await page.getByLabel("For a funeral").check();
  await page.getByRole("button", { name: new RegExp(`^${home}`) }).click();
  await expect(page.getByLabel("Place (optional)")).toHaveValue(home);
  await expect(page.getByLabel("Street and number")).toHaveValue(street);
  await page.getByRole("button", { name: `Referred by ${home}?` }).click();
  await expect(page.getByRole("combobox", { name: "Referred by" }).locator("option:checked")).toHaveText(home);
  await page.getByRole("button", { name: "Custom" }).click();
  await page.getByLabel("Arrangement name").fill("Standing spray");
  await page.getByLabel("Price ($)").fill("200");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("button", { name: "Pending", exact: true }).click();
  await page.getByRole("button", { name: /^Save and print ticket/ }).click();
  await page.waitForURL(/\?ok=do_/);

  // Referred, not yet earned. Base = the flowers only (no tax, tip or delivery):
  // $200.00 × 20% = $40.00.
  await page.goto(partnerUrl);
  const month = page.getByRole("region", { name: /^Current month:/ });
  await expect(month.getByText("~$40.00")).toBeVisible();

  // Charged and delivered from the order's own panel.
  await month.getByRole("button", { name: new RegExp(honored) }).click();
  const order = page.getByRole("dialog").first();
  await order.getByRole("button", { name: "Cash", exact: true }).click();
  await expect(order.getByText(/Payment:.*cash/i)).toBeVisible();
  await order.getByRole("button", { name: "Delivered", exact: true }).click();
  await page.getByRole("button", { name: "Deliver without photo" }).click();
  await expect(page.getByRole("button", { name: "Deliver without photo" })).toHaveCount(0);
  await expect(order.locator("ol > li").filter({ hasText: "Delivered" })).toHaveAttribute("aria-current", "step");
  await order.getByRole("button", { name: "Close" }).click();

  // The confirmed line, then the month's own figures.
  const line = month.getByRole("listitem").filter({ hasText: honored });
  await expect(line).toContainText("Sales $200.00");
  await expect(line.getByText("Commission $40.00", { exact: true })).toBeVisible();
  const figure = (name: string) => month.locator("dl > div").filter({ hasText: name }).locator("dd");
  await expect(figure("Sales")).toHaveText("$200.00");
  await expect(figure("Commission")).toHaveText("$40.00");
  await expect(month.getByText("~$40.00")).toHaveCount(0);
  await expectNoOverflow(page, "the partner page");
});
