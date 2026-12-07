import "server-only";
import { PRODUCTS } from "@/data/products";
import { isAvailableNow } from "@/data/product-helpers";
import { applyImageOverrides, getAllImageOverrides } from "@/lib/product-images";
import { applyPriceOverrides, getAllPriceOverrides } from "@/lib/product-prices";
import type { Product } from "@/types/product";

/**
 * The catalog as the shop sells it today (admin prices and photos applied),
 * by slug — what an article's product rows and cover photo are drawn from.
 * Pieces that are inactive or out of season simply drop out of the article.
 */
export function blogCatalog(): Map<string, Product> {
  let catalog: Product[] = PRODUCTS;
  try {
    catalog = applyImageOverrides(applyPriceOverrides(PRODUCTS, getAllPriceOverrides()), getAllImageOverrides());
  } catch (err) {
    // An article must still render if the overrides table is unreachable.
    console.error("[blog] catalog overrides unavailable, using base catalog", err);
  }
  return new Map(catalog.filter((p) => p.active && isAvailableNow(p)).map((p) => [p.slug, p]));
}
