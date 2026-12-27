import type { Order } from "@/types/order";
import type { StatusTone } from "./status-tones";

export type PaymentFace = {
  state: "paid" | "refunded" | "account" | "deposit" | "pending";
  tone: StatusTone;
  /** What is left to collect from this customer; 0 when there is nothing to ask for. */
  dueCents: number;
};

/** What to say about an order's payment. An account order is paid on its statement, never at the door. */
export function paymentFace(
  o: Pick<Order, "paymentStatus" | "houseAccountId" | "amountPaidCents" | "totals">,
): PaymentFace {
  if (o.paymentStatus === "paid") return { state: "paid", tone: "good", dueCents: 0 };
  if (o.paymentStatus === "refunded") return { state: "refunded", tone: "neutral", dueCents: 0 };
  if (o.houseAccountId) return { state: "account", tone: "brand", dueCents: 0 };
  const paid = o.amountPaidCents ?? 0;
  return { state: paid > 0 ? "deposit" : "pending", tone: "attention", dueCents: o.totals.totalCents - paid };
}
