import type { FulfillmentStatus, PaymentStatus } from "@/types/order";
import type { PendingReason } from "@/lib/order-queue";
import type { Segment } from "@/lib/customer-metrics";
import type { GiftCardDisplayStatus } from "@/types/gift-card";
import type { CampaignStatus } from "@/lib/campaign-storage";
import type { AccountStatus, ScheduledSend, StatementStatus } from "@/types/house-account";

/** What a status means at a glance. Color never says it alone: the words always go with it. */
export type StatusTone = "urgent" | "attention" | "brand" | "good" | "neutral";

export const PAYMENT_TONE: Record<PaymentStatus, StatusTone> = {
  paid: "good", pending: "attention", refunded: "neutral",
};

export const FULFILLMENT_TONE: Record<FulfillmentStatus, StatusTone> = {
  pending: "neutral", preparing: "neutral", "out-for-delivery": "brand",
  delivered: "good", failed: "urgent", canceled: "urgent",
};

export const PENDING_REASON_TONE: Record<PendingReason, StatusTone> = {
  delivery_today_unpaid: "urgent", pickup_today_unpaid: "urgent",
  delivery_today_undispatched: "attention", intake_unpaid_stale: "attention",
  web_unacknowledged: "brand",
};

export const SEGMENT_TONE: Record<Segment, StatusTone> = {
  new: "neutral", recurring: "good", vip: "brand", at_risk: "attention", lapsed: "neutral",
};

export const GIFT_CARD_TONE: Record<GiftCardDisplayStatus, StatusTone> = {
  active: "good", partial: "attention", empty: "neutral", expired: "attention", void: "neutral",
};

export const ACCOUNT_TONE: Record<AccountStatus, StatusTone> = { active: "good", paused: "neutral", closed: "neutral" };

export const STATEMENT_TONE: Record<StatementStatus, StatusTone> = { open: "attention", paid: "good", void: "neutral" };

export const SEND_TONE: Record<ScheduledSend["status"], StatusTone> = {
  scheduled: "neutral", sending: "brand", sent: "good", skipped: "neutral", failed: "urgent", canceled: "neutral",
};

export const CAMPAIGN_TONE: Record<CampaignStatus, StatusTone> = { draft: "neutral", sending: "brand", sent: "good" };

/** Text on white. */
export const TONE_TEXT: Record<StatusTone, string> = {
  urgent: "text-admin-urgent-ink", attention: "text-admin-attention-ink", brand: "text-admin-brand-ink",
  good: "text-admin-good-ink", neutral: "text-admin-neutral-ink",
};

/** Text on its own tint. */
export const TONE_FILL: Record<StatusTone, string> = {
  urgent: "bg-admin-urgent text-admin-urgent-ink", attention: "bg-admin-attention text-admin-attention-ink",
  brand: "bg-admin-brand text-admin-brand-ink", good: "bg-admin-good text-admin-good-ink",
  neutral: "bg-admin-neutral text-admin-neutral-ink",
};

/** Counted minus expected cash: short is the one that can't wait. */
export function differenceTone(cents: number): StatusTone {
  return cents === 0 ? "good" : cents < 0 ? "urgent" : "attention";
}
