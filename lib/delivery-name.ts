import type { OrderFulfillment } from "@/types/order";

// A funeral home may see who the flowers are for, never who bought them. An
// in-store sale saves the buyer as the recipient, and whoever picks an order up
// is a customer, not the service.

const sameName = (name: string) =>
  name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

/** null when there is no name to show: not a delivery, none given, or it is the buyer's. */
export function deliveryName(o: {
  method: OrderFulfillment["method"];
  recipientName: string;
  buyerName: string | null;
}): string | null {
  const name = sameName(o.recipientName);
  if (o.method !== "delivery" || !name || name === sameName(o.buyerName ?? "")) return null;
  return o.recipientName;
}
