import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";
import type { Product } from "@/types/product";
import { PRODUCTS } from "@/data/products";
import { CARD_COLUMNS, CUTOUTS, FILMS, LOOP, SHELVES, SYMPATHY_SLUGS, VALENTINE_SLUGS } from "@/data/vitrina-vertical";
import { LISTING_URL, LONG_MAX, LONG_REVIEWS, SHORT_MAX, SHORT_REVIEWS } from "@/data/vitrina-reviews";
import { buildVerticalShowcase, scenePhoto, scenePrice, valentineCountdown, type VerticalSlide } from "@/lib/vitrina-vertical";

const JAN = new Date("2027-01-15T17:00:00Z");
const MAY = new Date("2027-05-15T17:00:00Z");
const NONE = new Map<string, never>();

function build(over: Partial<Parameters<typeof buildVerticalShowcase>[1]> = {}, products: readonly Product[] = PRODUCTS) {
  return buildVerticalShowcase(products, { visibility: NONE, sales: NONE, now: JAN, ...over });
}
const bySlug = (slug: string) => PRODUCTS.find((p) => p.slug === slug)!;
const of = <K extends VerticalSlide["kind"]>(slides: VerticalSlide[], kind: K) =>
  slides.filter((s): s is Extract<VerticalSlide, { kind: K }> => s.kind === kind);

describe("the loop", () => {
  it("fills every entry with the real catalog in Valentine's season", () => {
    expect(build()).toHaveLength(LOOP.length);
  });

  it("gives every slide its own key", () => {
    const keys = build().map((s) => s.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("drops the Valentine's slides out of season and nothing else", () => {
    const keys = build({ now: MAY }).map((s) => s.key);
    expect(keys).not.toContain("valentine");
    expect(keys).not.toContain("shelf-valentine");
    expect(keys).not.toContain("film-rose");
    expect(keys).toHaveLength(LOOP.length - 3);
  });

  it("keeps the sympathy block together at the end, away from the celebrations", () => {
    expect(build().slice(-7).map((s) => s.key)).toEqual([
      "sympathy", "shelf-crosses", "shelf-hearts", "shelf-sprays", "shelf-color", "shelf-grand", "shelf-home",
    ]);
  });
});

describe("best sellers", () => {
  it("lead, in order of sales, and only they are called best sellers", () => {
    const sales = new Map([[bySlug("blue-lagoon").id, 9], [bySlug("aloha-aura").id, 4]]);
    const heroes = of(build({ sales }), "hero");
    expect(heroes.slice(0, 2).map((h) => h.piece.name.en)).toEqual(["Blue Lagoon", "Aloha Aura"]);
    expect(heroes[0].label).toMatch(/Best seller/);
    expect(heroes[2].label).not.toMatch(/Best seller/);
  });

  it("never include a sympathy piece or one Maky hid", () => {
    const aloha = bySlug("aloha-aura");
    const sales = new Map([[aloha.id, 9], [bySlug("cloud-cross").id, 8]]);
    const names = of(build({ sales, visibility: new Map([[aloha.id, false]]) }), "hero").map((h) => h.piece.name.en);
    expect(names).not.toContain("Aloha Aura");
    expect(names).not.toContain("Cloud Cross");
  });
});

describe("photos and prices", () => {
  it("uses the cutout of the catalog photo, and the whole photo when the cover changed", () => {
    const p = bySlug("aloha-aura");
    expect(scenePhoto(p)).toMatchObject({ src: "/vitrina/cut/aloha-aura.webp", cut: true });
    const other = { ...p, images: [{ ...p.images[0], src: "/products/sunflower-parade.jpg" }] };
    expect(scenePhoto(other)).toMatchObject({ src: "/products/sunflower-parade.jpg", cut: false });
  });

  it("shows today's price", () => {
    const products = PRODUCTS.map((p) =>
      p.slug === "ruby-garden" ? { ...p, variants: p.variants.map((v) => ({ ...v, priceCents: 7100 })) } : p);
    const shelf = of(build({ sales: new Map([[bySlug("ruby-garden").id, 9]]) }, products), "shelf").find((s) => s.key === "shelf-under100")!;
    expect(shelf.pieces[0]).toMatchObject({ name: { en: "Ruby Garden" }, price: { from: true, text: "$71" } });
  });

  it("does not put a price on a piece that is quoted", () => {
    expect(scenePrice({ ...bySlug("aloha-aura"), quoteOnly: true })).toEqual({ from: false, text: "Made to order" });
  });
});

describe("shelves", () => {
  it("hold four cutouts each", () => {
    for (const s of of(build(), "shelf")) {
      expect(s.pieces, s.key).toHaveLength(4);
      for (const p of s.pieces) expect(p.photo.cut, p.name.en).toBe(true);
    }
  });

  it("only promise 'under $100' for pieces that start under $100", () => {
    const shelf = of(build(), "shelf").find((s) => s.key === "shelf-under100")!;
    for (const p of shelf.pieces) expect(Number(p.price.text.slice(1)), p.name.en).toBeLessThan(100);
  });

  it("replace a hidden piece with the next candidate, and disappear when there are not enough", () => {
    const hide = (...slugs: string[]) => new Map(slugs.map((s) => [bySlug(s).id, false]));
    const orchids = of(build({ visibility: hide("orchid-fan") }), "shelf").find((s) => s.key === "shelf-orchids")!;
    expect(orchids.pieces.at(-1)!.name.en).toBe("Phalaenopsis Orchid");
    expect(build({ visibility: hide("chapel-white") }).map((s) => s.key)).not.toContain("shelf-sprays");
  });
});

describe("sympathy", () => {
  it("never repeats a piece across its shelves", () => {
    const names = of(build(), "shelf").filter((s) => s.sympathy).flatMap((s) => s.pieces.map((p) => p.name.en));
    expect(new Set(names).size).toBe(names.length);
  });
});

describe("reviews", () => {
  it("show whole reviews, different on every slide", () => {
    const reviews = of(build(), "reviews");
    expect(reviews.length).toBeGreaterThan(1);
    const authors = reviews.flatMap((r) => [r.long, r.short]).map((r) => r.author);
    expect(new Set(authors).size).toBe(authors.length);
    for (const r of LONG_REVIEWS) expect(r.text.length).toBeLessThanOrEqual(LONG_MAX);
    for (const r of SHORT_REVIEWS) expect(r.text.length, r.author).toBeLessThanOrEqual(SHORT_MAX);
  });
});

describe("the reviews QR", () => {
  it("opens the review link from Settings, or the Google listing", () => {
    expect(of(build(), "reviews")[0].url).toBe(LISTING_URL);
    const reviewUrl = "https://g.page/r/abc/review";
    expect(of(build({ reviewUrl }), "reviews")[0].url).toBe(reviewUrl);
  });
});

describe("a best seller whose photo is the logo", () => {
  it("plays Maky choosing flowers instead", () => {
    const [hero] = of(build({ sales: new Map([[bySlug("designers-choice").id, 9]]) }), "hero");
    expect(hero).toMatchObject({ film: "studio", piece: { name: { en: "Designer's Choice" } } });
    expect(of(build(), "hero").filter((h) => h.film).length).toBeLessThan(3);
  });
});

describe("valentineCountdown", () => {
  it("counts in the shop's time zone and moves to next year on the 15th", () => {
    expect(valentineCountdown(new Date("2026-12-31T21:00:00Z"))).toEqual({ days: 45, date: "2027-02-14" });
    // 11 pm of the 13th in New York is already the 14th in UTC.
    expect(valentineCountdown(new Date("2027-02-14T04:00:00Z")).days).toBe(1);
    expect(valentineCountdown(new Date("2027-02-14T15:00:00Z")).days).toBe(0);
    expect(valentineCountdown(new Date("2027-02-15T15:00:00Z"))).toEqual({ days: 364, date: "2028-02-14" });
  });

  it("is worded for the day itself", () => {
    const [v] = of(build({ now: new Date("2027-02-14T15:00:00Z") }), "valentine");
    expect(v.countdown).toEqual({ en: "today", es: "¡Es hoy!" });
  });
});

describe("configuration", () => {
  const inPublic = (path: string) => existsSync(join(process.cwd(), "public", path));

  it("names products that exist", () => {
    const listed = Object.values(SHELVES).flatMap((s) => ("slugs" in s ? s.slugs : []));
    for (const slug of [...listed, ...VALENTINE_SLUGS, ...SYMPATHY_SLUGS]) expect(bySlug(slug), slug).toBeDefined();
  });

  it("points at files that exist", () => {
    for (const [cover, [cut]] of Object.entries(CUTOUTS)) {
      expect(inPublic(cover), cover).toBe(true);
      expect(inPublic(cut), cut).toBe(true);
    }
    for (const f of Object.values(FILMS)) {
      expect(inPublic(`vitrina/film/${f.file}.mp4`), f.file).toBe(true);
      expect(inPublic(`vitrina/scene/${f.background}.webp`), f.background).toBe(true);
    }
    for (const f of CARD_COLUMNS.flat()) expect(inPublic(`vitrina/cards/${f}`), f).toBe(true);
  });
});
