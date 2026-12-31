import type { Product } from "@/types/product";
import { SMALLER_SYMPATHY_SLUGS } from "@/data/sympathy-pieces";
import { isSympathyProduct } from "@/lib/product-add-ons";

/** Whether any of these products is a sympathy piece, the three smaller gifts included. */
export function hasSympathyPiece(products: readonly Product[]): boolean {
  return products.some((p) => isSympathyProduct(p) || SMALLER_SYMPATHY_SLUGS.includes(p.slug));
}
