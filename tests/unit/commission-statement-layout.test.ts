// @vitest-environment node
// Measured in a real browser: whether a column is too narrow for a word is
// something only layout knows. Skipped where there is no Chrome.
import fs from "node:fs";
import puppeteer, { type Browser, type Page } from "puppeteer-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildCommissionStatementHtml } from "@/lib/commission-statement-html";
import type { CommissionStatement } from "@/lib/commission-statements";
import type { Partner } from "@/types/funeral-partner";

const CHROME = process.env.PUPPETEER_EXECUTABLE_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
/** Letter less the 0.6in margins of @page. */
const PRINT_WIDTH = 701;
const LONG_WORD = "Wolfeschlegelsteinhausenbergerdorffwelchevoralternware";

const SHORT = { title: "Corona", name: "Ana Ruiz", home: "Roslyn", reason: "Acuerdo", reference: "#204" };
const LONG = {
  title: "Extraordinarily Beautiful Standing Spray of Chrysanthemums and Alstroemerias with Personalized Ribbon",
  name: `Maximiliana Montgomery-Featherstonehaugh ${LONG_WORD}`,
  home: `Featherstonehaugh ${LONG_WORD} Funeral Home and Cremation Chapel of Roslyn Heights`,
  reason: `Compensation for the arrangement ${LONG_WORD}`,
  reference: `Transferencia-${"9".repeat(60)}`,
};

function statement(t: typeof SHORT): CommissionStatement {
  const line = (n: number, via: string, recipientName: string | null) => ({
    orderId: `o${n}`, orderNumber: 1200 + n, confirmedAt: "2026-12-10T17:00:00.000Z", title: { en: t.title, es: t.title },
    recipientName, method: "in-store", via, baseCents: 1_234_567, commissionCents: 370_370,
  });
  return {
    id: "s", number: "FC-1001", homeId: "h", month: "2026-12",
    terms: { basePct: 20, topPct: 30, thresholdCents: 500_000, payDays: 15 },
    lines: [line(1, "confirmed", t.name), line(2, "web", null), line(3, "director", t.name)],
    adjustments: [{ id: "a", kind: "manual", reason: t.reason, amountCents: -200_000, createdAt: "2026-12-12T17:00:00.000Z" }],
    salesCents: 3_703_701, commissionCents: 1_111_110, adjustmentsCents: -200_000, totalCents: 911_110,
    dueDate: "2027-01-15", status: "paid", paidOn: "2027-01-10", paidMethod: "check", paidReference: t.reference,
    createdAt: "2027-01-01T17:00:00.000Z",
  } as unknown as CommissionStatement;
}
const home = (t: typeof SHORT) => ({
  id: "h", name: t.home, address: { street1: "75 Mineola Ave", city: "Roslyn Heights", state: "NY", zip: "11577", country: "US" },
}) as Partner;

describe.skipIf(!fs.existsSync(CHROME))("el reporte, medido en Chrome", () => {
  let browser: Browser;
  let page: Page;
  beforeAll(async () => {
    browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-first-run", "--disable-extensions"] });
    page = await browser.newPage();
  }, 60_000);
  afterAll(() => browser?.close());

  async function open(t: typeof SHORT, locale: "en" | "es", width: number, media: "screen" | "print") {
    await page.setViewport({ width, height: 900 });
    await page.emulateMediaType(media);
    await page.setContent(await buildCommissionStatementHtml(statement(t), home(t), locale), { waitUntil: "load" });
    return page.evaluate(() => {
      const split: string[] = [];
      const walker = document.createTreeWalker(document.querySelector("main")!, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        // A hyphen is a fair place to break; past 20 letters, so is any other.
        for (const { 0: word, index } of node.nodeValue!.matchAll(/[^\s-]+/g)) {
          if (word.length > 20) continue;
          const range = document.createRange();
          range.setStart(node, index!);
          range.setEnd(node, index! + word.length);
          if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) split.push(word);
        }
      }
      const edge = document.documentElement.clientWidth;
      const outside = [...document.querySelectorAll("main *")]
        .filter((el) => el.getBoundingClientRect().right > edge + 1).map((el) => `${el.tagName}: ${el.textContent}`);
      const scrolls = [...document.querySelectorAll("*")].filter((el) => el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0
        && getComputedStyle(el).display !== "inline").map((el) => el.tagName + el.className);
      const row = document.querySelector("tbody tr")!;
      return {
        split, outside, scrolls,
        asTable: getComputedStyle(row).display === "table-row"
          && new Set([...row.children].map((c) => Math.round(c.getBoundingClientRect().top))).size === 1
          && document.querySelector("thead")!.getBoundingClientRect().height > 10,
        commission: (row.lastElementChild as HTMLElement).innerText,
      };
    });
  }

  const cases = (["en", "es"] as const).flatMap((locale) =>
    ([["cortos", SHORT], ["muy largos", LONG]] as const).flatMap(([label, texts]) =>
      ([[360, "screen"], [390, "screen"], [701, "screen"], [820, "screen"], [PRINT_WIDTH, "print"]] as const)
        .map(([width, media]) => [locale, label, width, media, texts] as const)));

  it.each(cases)("%s, textos %s, a %i px (%s): ninguna palabra partida ni nada fuera", async (locale, _label, width, media, texts) => {
    const seen = await open(texts, locale, width, media);
    expect(seen.split).toEqual([]);
    expect(seen.outside).toEqual([]);
    expect(seen.scrolls).toEqual([]);
    expect(seen.commission).toContain("$3,703.70");
    // The columns of the letter page, which a phone gives up.
    expect(seen.asTable).toBe(width > 700);
  }, 30_000);
});
