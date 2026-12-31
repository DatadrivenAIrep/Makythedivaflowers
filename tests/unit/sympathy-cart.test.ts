// @vitest-environment node
import { describe, expect, it } from "vitest";
import { PRODUCTS } from "@/data/products";
import { SMALLER_SYMPATHY_SLUGS } from "@/data/sympathy-pieces";
import { hasSympathyPiece } from "@/lib/sympathy-cart";

const bySlug = (slug: string) => PRODUCTS.find((p) => p.slug === slug)!;

describe("hasSympathyPiece", () => {
  it("una pieza de condolencias basta, sola o con otra cosa", () => {
    expect(hasSympathyPiece([bySlug("beloved-heart")])).toBe(true);
    expect(hasSympathyPiece([bySlug("a-thousand-heartbeats"), bySlug("beloved-heart")])).toBe(true);
  });
  it.each([...SMALLER_SYMPATHY_SLUGS])("cuenta el detalle pequeño %s", (slug) => {
    // Even if someone files it under another category later.
    expect(hasSympathyPiece([{ ...bySlug(slug), category: "arrangements", occasions: ["birthday"] }])).toBe(true);
  });
  it("un ramo de siempre, o nada, no", () => {
    expect(hasSympathyPiece([bySlug("a-thousand-heartbeats")])).toBe(false);
    expect(hasSympathyPiece([])).toBe(false);
  });
});
