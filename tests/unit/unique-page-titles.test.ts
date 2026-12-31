// @vitest-environment node
import { describe, expect, it } from "vitest";
import { generateMetadata } from "@/app/[locale]/flower-delivery/[city]/page";
import { LOCAL_CITIES } from "@/data/local-seo";
import { SITE } from "@/data/site";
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

  it("gives Mother's Day a Spanish title and no fixed date in search results", () => {
    expect(es.mothers_day.page_title).not.toBe(en.mothers_day.page_title);
    expect(en.mothers_day.meta_description).not.toMatch(/May \d/);
    expect(es.mothers_day.meta_description).not.toMatch(/mayo|May \d/);
  });
});
