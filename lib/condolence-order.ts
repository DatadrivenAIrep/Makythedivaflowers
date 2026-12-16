import "server-only";
import type { Order } from "@/types/order";
import { sameAddress } from "@/lib/address-key";
import { readCard } from "@/lib/card-dates";
import { listFuneralHomes } from "@/lib/funeral-homes";
import { isSympathyProduct } from "@/lib/product-add-ons";
import { getPricedProducts } from "@/lib/product-prices";

function folded(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/**
 * A web order never carries the shop's funeral flag, so the product tags alone
 * would decide. Two more signs of a funeral: the delivery goes to a funeral home
 * the shop has saved, or the recipient is one ("Funeraria San José", "Smith Funeral Home").
 */
export function looksLikeFuneral(order: Order): boolean {
  const recipient = folded(order.fulfillment.recipient.name);
  if (recipient.includes("funeral") || recipient.includes("funeraria")) return true;
  if (order.fulfillment.method !== "delivery") return false;
  const address = order.fulfillment.address;
  if (!address?.street1?.trim()) return false;
  return listFuneralHomes().some((h) => sameAddress(h.address, address));
}

/** Funeral orders and orders carrying a sympathy product. Retired products don't count. */
export function isSympathyOrder(order: Order): boolean {
  if (order.funeral) return true;
  const catalogIds = order.lines.flatMap((l) => (l.kind === "catalog" ? [l.productId] : []));
  if (catalogIds.length === 0) return false;
  const products = new Map(getPricedProducts().map((p) => [p.id, p]));
  return catalogIds.some((id) => {
    const product = products.get(id);
    return product !== undefined && isSympathyProduct(product);
  });
}

/** Any sign that the flowers go to someone in mourning, the card message included. */
export function isCondolenceOrder(order: Order): boolean {
  return (
    isSympathyOrder(order) ||
    looksLikeFuneral(order) ||
    readCard(order.fulfillment.cardMessage ?? "").result === "memorial"
  );
}
