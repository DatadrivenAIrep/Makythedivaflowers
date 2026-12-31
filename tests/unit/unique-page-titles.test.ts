// @vitest-environment node
import { describe, expect, it } from "vitest";
import { generateMetadata } from "@/app/[locale]/flower-delivery/[city]/page";
import { LOCAL_CITIES } from "@/data/local-seo";
import { SITE } from "@/data/site";
import { dayMonthLabel, nextMothersDay } from "@/lib/metrics/holidays";
import en from "@/messages/en.json";
import es from "@/messages/es.json";

describe("page titles do not compete with each other", () => {
  it.each(["en", "es"] as const)("town hubs and the homepage are all distinct (%s)", async (locale) => {
    const titles = await Promise.all(
      LOCAL_CITIES.map(async (c) =>
        (await generateMetadata({ params: Promise.resolve({ locale, city: c.slug }) })).title,
      ),
    );
    const all = [SITE.metadata.title[locale], ...titles];
    expect(new Set(all).size).toBe(all.length);
  });

  it("never hard-codes a Mother's Day date, and translates every string", () => {
    for (const [key, text] of Object.entries(en.mothers_day)) {
      expect(text, key).not.toMatch(/May \d|20[23]\d/);
      const spanish = es.mothers_day[key as keyof typeof es.mothers_day];
      expect(spanish, key).not.toMatch(/de mayo/);
      expect(spanish, key).not.toBe(text);
    }
  });

  it("names the coming Mother's Day", () => {
    expect(dayMonthLabel(nextMothersDay("2026-12-30"), "en")).toBe("May 9");
    expect(dayMonthLabel(nextMothersDay("2026-12-30"), "es")).toBe("9 de mayo");
    expect(dayMonthLabel(nextMothersDay("2027-05-10"), "en")).toBe("May 14");
  });

  it("gives Mother's Day a Spanish title and no fixed date in search results", () => {
    expect(es.mothers_day.page_title).not.toBe(en.mothers_day.page_title);
    expect(en.mothers_day.meta_description).not.toMatch(/May \d/);
    expect(es.mothers_day.meta_description).not.toMatch(/mayo|May \d/);
  });
});
