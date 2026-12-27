import { it, expect } from "vitest";
import { paymentFace } from "@/components/admin/ui/payment-face";

const totals = { subtotalCents: 5000, deliveryCents: 1000, discountCents: 0, tipCents: 0, taxCents: 0, totalCents: 6000 };

it.each([
  [{ paymentStatus: "paid" as const }, "paid", "good", 0],
  [{ paymentStatus: "paid" as const, houseAccountId: "ha_1" }, "paid", "good", 0],
  [{ paymentStatus: "refunded" as const }, "refunded", "neutral", 0],
  [{ paymentStatus: "pending" as const, houseAccountId: "ha_1" }, "account", "brand", 0],
  [{ paymentStatus: "pending" as const, amountPaidCents: 2000 }, "deposit", "attention", 4000],
  [{ paymentStatus: "pending" as const }, "pending", "attention", 6000],
])("%j reads as %s", (over, state, tone, dueCents) => {
  expect(paymentFace({ totals, ...over })).toEqual({ state, tone, dueCents });
});
