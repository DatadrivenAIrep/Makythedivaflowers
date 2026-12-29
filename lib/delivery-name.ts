import type { OrderFulfillment } from "@/types/order";
import { usPhone10 } from "@/lib/format";

// A funeral home may see who the flowers are for, never who bought them. An
// in-store sale and a self pickup save the buyer as the recipient.

const sameName = (name: string) =>
  name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

/** null when there is no name to show: none given, or it is the buyer's. */
export function deliveryName(o: {
  method: OrderFulfillment["method"];
  recipientName: string;
  recipientPhone: string;
  buyerName: string | null;
  buyerPhone: string;
}): string | null {
  const name = sameName(o.recipientName);
  if (o.method === "in-store" || !name || name === sameName(o.buyerName ?? "")) return null;
  if (o.method === "pickup") {
    const phone = usPhone10(o.recipientPhone);
    if (phone !== null && phone === usPhone10(o.buyerPhone)) return null;
  }
  return o.recipientName;
}
