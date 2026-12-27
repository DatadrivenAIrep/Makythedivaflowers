import { it, expect } from "vitest";
import { PAYMENT_TONE, FULFILLMENT_TONE, PENDING_REASON_TONE } from "@/components/admin/ui/status-tones";

it("gives every payment, fulfillment and pending reason its tone", () => {
  expect(PAYMENT_TONE).toEqual({ paid: "good", pending: "attention", refunded: "neutral" });
  expect(FULFILLMENT_TONE).toEqual({
    pending: "neutral", preparing: "neutral", "out-for-delivery": "brand", delivered: "good", failed: "urgent", canceled: "urgent",
  });
  expect(PENDING_REASON_TONE).toEqual({
    delivery_today_unpaid: "urgent", pickup_today_unpaid: "urgent",
    delivery_today_undispatched: "attention", intake_unpaid_stale: "attention", web_unacknowledged: "brand",
  });
});
