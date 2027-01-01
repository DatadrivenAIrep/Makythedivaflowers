import "server-only";
import type { Order, OrderFulfillment } from "@/types/order";

export type OrderRow = {
  id: string;
  locale: string;
  source: string;
  customer_id: string | null;
  recipient_name: string;
  recipient_phone: string;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string;
  fulfillment_method: string;
  address_json: string | null;
  window_date: string | null;
  window_slot: string | null;
  window_time: string | null;
  card_message: string | null;
  lines_json: string;
  subtotal_cents: number;
  delivery_cents: number;
  tax_cents: number;
  total_cents: number;
  amount_paid_cents: number;
  fulfillment_status: string;
  payment_status: string;
  payment_method: string | null;
  paid_at: string | null;
  stripe_payment_intent_id: string | null;
  taken_by: string | null;
  internal_notes: string | null;
  sms_consent: number;
  sms_marketing_consent: number;
  stripe_checkout_session_id: string | null;
  gift_card_id: string | null;
  gift_card_cents: number | null;
  promo_id: string | null;
  promo_code: string | null;
  loyalty_reward_id: string | null;
  loyalty_reward_label: string | null;
  loyalty_reward_percent: number | null;
  loyalty_join: number;
  house_account_id: string | null;
  funeral: number;
  tax_exempt: number;
  tax_exempt_cert: string | null;
  discount_cents: number | null;
  tip_cents: number | null;
  order_number: number | null;
  created_at: string;
  updated_at: string;
};

export function orderToRow(o: Order): OrderRow {
  const f = o.fulfillment;
  return {
    id: o.id,
    locale: o.locale,
    source: o.source,
    customer_id: o.customerId ?? null,
    recipient_name: f.recipient.name,
    recipient_phone: f.recipient.phone,
    contact_name: o.contact.name ?? null,
    contact_email: o.contact.email ?? null,
    contact_phone: o.contact.phone,
    fulfillment_method: f.method,
    address_json: f.method === "delivery" ? JSON.stringify(f.address) : null,
    window_date: f.method === "in-store" ? null : f.window.date,
    window_slot: f.method === "in-store" ? null : f.window.slot,
    window_time: f.method === "in-store" ? null : (f.window.time ?? null),
    card_message: f.cardMessage ?? null,
    lines_json: JSON.stringify(o.lines),
    subtotal_cents: o.totals.subtotalCents,
    delivery_cents: o.totals.deliveryCents,
    discount_cents: o.totals.discountCents,
    tip_cents: o.totals.tipCents,
    tax_cents: o.totals.taxCents,
    total_cents: o.totals.totalCents,
    amount_paid_cents: o.amountPaidCents ?? 0,
    fulfillment_status: o.status,
    payment_status: o.paymentStatus,
    payment_method: o.paymentMethod ?? null,
    paid_at: o.paidAt ?? null,
    stripe_payment_intent_id: o.stripePaymentIntentId ?? null,
    taken_by: o.takenBy ?? null,
    internal_notes: o.internalNotes ?? null,
    sms_consent: o.smsConsent ? 1 : 0,
    sms_marketing_consent: o.smsMarketingConsent ? 1 : 0,
    stripe_checkout_session_id: o.stripeCheckoutSessionId ?? null,
    gift_card_id: o.giftCardId ?? null,
    gift_card_cents: o.giftCardCents ?? null,
    promo_id: o.promoId ?? null,
    promo_code: o.promoCode ?? null,
    loyalty_reward_id: o.loyaltyRewardId ?? null,
    loyalty_reward_label: o.loyaltyRewardLabel ?? null,
    loyalty_reward_percent: o.loyaltyRewardPercent ?? null,
    loyalty_join: o.loyaltyJoin ? 1 : 0,
    house_account_id: o.houseAccountId ?? null,
    funeral: o.funeral ? 1 : 0,
    tax_exempt: o.taxExempt ? 1 : 0,
    tax_exempt_cert: o.taxExempt?.cert ?? null,
    order_number: o.orderNumber ?? null,
    created_at: o.createdAt,
    updated_at: o.updatedAt,
  };
}

/**
 * A declined card leaves the order "failed". Once it is paid, or on a house
 * account, that is over, so it reads as "pending" and can be worked. New payments
 * also save it that way; this covers the orders settled before they did.
 */
export function statusOncePaid(status: Order["status"]): Order["status"] {
  return status === "failed" ? "pending" : status;
}

export function rowToOrder(r: OrderRow): Order {
  const recipient = { name: r.recipient_name, phone: r.recipient_phone };
  const cardMessage = r.card_message ?? undefined;
  const slot = r.window_slot as "morning" | "midday" | "afternoon" | "evening";
  const window = {
    date: r.window_date as string,
    slot,
    ...(r.window_time ? { time: r.window_time } : {}),
  };
  let fulfillment: OrderFulfillment;
  if (r.fulfillment_method === "delivery") {
    fulfillment = {
      method: "delivery",
      recipient,
      address: JSON.parse(r.address_json as string),
      window,
      cardMessage,
    };
  } else if (r.fulfillment_method === "pickup") {
    fulfillment = {
      method: "pickup",
      recipient,
      window,
      cardMessage,
    };
  } else {
    fulfillment = { method: "in-store", recipient, cardMessage };
  }
  return {
    id: r.id,
    orderNumber: r.order_number ?? undefined,
    source: r.source as Order["source"],
    locale: r.locale as "en" | "es",
    customerId: r.customer_id ?? undefined,
    lines: JSON.parse(r.lines_json),
    fulfillment,
    contact: {
      name: r.contact_name ?? undefined,
      email: r.contact_email ?? undefined,
      phone: r.contact_phone,
    },
    totals: {
      subtotalCents: r.subtotal_cents,
      deliveryCents: r.delivery_cents,
      // Orders written before promo codes or tips existed have no column value.
      discountCents: r.discount_cents ?? 0,
      tipCents: r.tip_cents ?? 0,
      taxCents: r.tax_cents,
      totalCents: r.total_cents,
    },
    status: r.payment_status === "paid" || r.house_account_id
      ? statusOncePaid(r.fulfillment_status as Order["status"])
      : (r.fulfillment_status as Order["status"]),
    paymentStatus: r.payment_status as Order["paymentStatus"],
    paymentMethod: (r.payment_method as Order["paymentMethod"]) ?? undefined,
    paidAt: r.paid_at ?? undefined,
    amountPaidCents: r.amount_paid_cents ?? 0,
    stripePaymentIntentId: r.stripe_payment_intent_id ?? undefined,
    takenBy: r.taken_by ?? undefined,
    internalNotes: r.internal_notes ?? undefined,
    smsConsent: r.sms_consent === 1,
    smsMarketingConsent: r.sms_marketing_consent === 1,
    stripeCheckoutSessionId: r.stripe_checkout_session_id ?? undefined,
    ...(r.gift_card_id != null ? { giftCardId: r.gift_card_id } : {}),
    ...(r.gift_card_cents != null ? { giftCardCents: r.gift_card_cents } : {}),
    ...(r.promo_id != null ? { promoId: r.promo_id } : {}),
    ...(r.promo_code != null ? { promoCode: r.promo_code } : {}),
    ...(r.loyalty_reward_id != null ? { loyaltyRewardId: r.loyalty_reward_id } : {}),
    ...(r.loyalty_reward_label != null ? { loyaltyRewardLabel: r.loyalty_reward_label } : {}),
    ...(r.loyalty_reward_percent != null ? { loyaltyRewardPercent: r.loyalty_reward_percent } : {}),
    ...(r.loyalty_join === 1 ? { loyaltyJoin: true } : {}),
    ...(r.house_account_id != null ? { houseAccountId: r.house_account_id } : {}),
    ...(r.funeral === 1 ? { funeral: true } : {}),
    ...(r.tax_exempt === 1 ? { taxExempt: { cert: r.tax_exempt_cert ?? "" } } : {}),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}
