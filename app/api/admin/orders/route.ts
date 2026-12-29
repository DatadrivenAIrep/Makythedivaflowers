import { NextResponse } from "next/server";
import { intakeSchema, type IntakeInput } from "@/schemas/intake";
import { resolveOrderTotals, computeDeliveryCentsForAddress } from "@/lib/totals";
import { cartSubtotalCents } from "@/lib/cart-helpers";
import { getPricedProducts } from "@/lib/product-prices";
import { saveOrder, listOrders, type ListOrdersFilters } from "@/lib/order-storage";
import { toLogMethod, type PaymentRowInput } from "@/lib/payments-storage";
import { enqueuePrintJob } from "@/lib/print-queue";
import { getByPhoneUS, upsertOnOrder } from "@/lib/customer-storage";
import { rememberRecipientDate } from "@/lib/customer-dates-storage";
import { scanOrderByIdSafe } from "@/lib/card-dates-scan";
import { dispatchOrderReceived } from "@/lib/order-dispatch";
import { validateForRedemption, redeem } from "@/lib/gift-card-storage";
import { validatePromo, redeemPromo } from "@/lib/promo";
import { buyerHasPaidOrder } from "@/lib/buyer-history";
import { getAccount, linkContact } from "@/lib/house-account-storage";
import { recordCharge } from "@/lib/house-account-ledger";
import { resolveDefaultExemption, resolveOrderExemption } from "@/lib/tax-exempt";
import { shopDateStr } from "@/lib/tv-slots";
import { getPartner } from "@/lib/funeral-partners";
import { setReferral } from "@/lib/referral-storage";
import type { Order, OrderFulfillment, CartLine } from "@/types/order";

export const runtime = "nodejs";

function computeTotals(input: IntakeInput, discountCents = 0, taxExempt = false): Order["totals"] {
  return resolveOrderTotals({
    lines: input.lines as CartLine[],
    products: getPricedProducts(),
    fulfillmentMethod: input.fulfillment.method,
    address: input.fulfillment.method === "delivery" ? input.fulfillment.address : undefined,
    // The promo discount is authoritative from the server; a client-sent
    // discountCents in totalsOverride is stripped by intakeSchema and ignored.
    override: discountCents > 0 ? { ...input.totalsOverride, discountCents } : input.totalsOverride,
    taxExempt,
  });
}

/** Why this order cannot be referred, checked before anything is created. */
function referralRefusal(input: IntakeInput): "partner_not_found" | "event_order" | "house_account" | null {
  if (!input.referralHomeId) return null;
  if (getPartner(input.referralHomeId)?.status !== "active") return "partner_not_found";
  if (input.source === "event") return "event_order";
  return input.payment.status === "account" ? "house_account" : null;
}

function newId(): string {
  return `do_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const parsed = intakeSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ errors: parsed.error.flatten() }, { status: 400 });
  }
  const input = parsed.data;
  // House account: must exist and be active, and cannot be mixed with a gift card.
  const houseAccount = input.payment.status === "account" ? getAccount(input.payment.accountId) : null;
  if (input.payment.status === "account") {
    if (!houseAccount || houseAccount.status !== "active") {
      return NextResponse.json({ errors: { formErrors: ["account_invalid"] } }, { status: 422 });
    }
    if (input.giftCardCode) {
      return NextResponse.json({ errors: { formErrors: ["account_gift_card"] } }, { status: 422 });
    }
  }
  const refusal = referralRefusal(input);
  if (refusal) {
    return NextResponse.json({ errors: { formErrors: [refusal] } }, { status: 422 });
  }
  const now = new Date().toISOString();

  // Buyer info is optional for pickup — fall back to the recipient (who picks up)
  // so the order/customer record always has a name + phone. In-store ("Take it now")
  // has no recipient input, so recipient may be absent there and the buyer is used.
  const recipient = "recipient" in input.fulfillment ? input.fulfillment.recipient : undefined;
  const contactName =
    input.customer.name && input.customer.name.trim() ? input.customer.name : (recipient?.name ?? "");
  const contactPhone =
    input.customer.phone && input.customer.phone.length >= 10 ? input.customer.phone : (recipient?.phone ?? "");

  // Sales-tax exemption: the account's certificate when charged to one, else the
  // buyer's; staff may switch it off, or on with a certificate for a one-off.
  // Resolved before the upsert with the SAME fuzzy phone lookup as the intake
  // toggle (GET /api/admin/tax-exempt/default), and so a rejected request does
  // not bump the customer.
  const exemptCustomer = contactPhone ? getByPhoneUS(contactPhone) : null;
  const exemption = resolveOrderExemption({
    fallback: resolveDefaultExemption({
      account: houseAccount?.taxExemption,
      customer: exemptCustomer?.taxExemption,
      today: shopDateStr(new Date()),
    }),
    requested: input.taxExempt,
  });
  if (!exemption.ok) {
    return NextResponse.json({ errors: { formErrors: [exemption.error] } }, { status: 400 });
  }
  const taxExempt = exemption.exemption;

  const customer = upsertOnOrder({
    name: contactName,
    phone: contactPhone,
    email: input.customer.email && input.customer.email !== "" ? input.customer.email : undefined,
    address:
      input.fulfillment.method === "delivery" ? input.fulfillment.address : undefined,
    orderAt: now,
    messagingChannel: input.customer.messagingChannel,
    locale: input.customer.locale,
    buyerAddress: input.customer.buyerAddress,
  });

  // --- Promo code (optional) ---
  // Only the code arrives from the client; the discount is recomputed here from
  // the live promo, gated by the same rules as web checkout (window, minimum,
  // first-order, assigned phone, redemption cap). Mirrors /api/checkout/intent.
  let promoId: string | undefined;
  let promoCode: string | undefined;
  let promoDiscountCents = 0;
  if (input.promoCode) {
    const address =
      input.fulfillment.method === "delivery" ? input.fulfillment.address : undefined;
    const promoSubtotal =
      input.totalsOverride?.subtotalCents ?? cartSubtotalCents(input.lines as CartLine[], getPricedProducts());
    const promoDelivery =
      input.totalsOverride?.deliveryCents ??
      (address ? computeDeliveryCentsForAddress(address) ?? 0 : 0);
    const check = validatePromo(input.promoCode, {
      subtotalCents: promoSubtotal,
      deliveryCents: promoDelivery,
      buyerHasOrdered: buyerHasPaidOrder({ phone: contactPhone, email: input.customer.email }),
      buyerPhone: contactPhone,
    });
    if (!check.ok) {
      return NextResponse.json(
        { errors: { formErrors: ["promo_invalid"], promoReason: check.reason } },
        { status: 400 },
      );
    }
    promoId = check.promo.id;
    promoCode = check.promo.code;
    promoDiscountCents = check.discountCents;
  }

  // For in-store ("Take it now") the buyer takes the order, so the buyer is the
  // recipient. Populate it from the resolved contact (buyer is required for in-store).
  const fulfillment: OrderFulfillment =
    input.fulfillment.method === "in-store"
      ? { ...input.fulfillment, recipient: { name: contactName, phone: contactPhone } }
      : input.fulfillment;
  const order: Order = {
    id: newId(),
    source: input.source,
    // Same language as the customer's messages: the card's QR caption, the payment
    // pages and the printed sheet follow it, like a web order's.
    locale: input.customer.locale ?? "en",
    customerId: customer.id,
    lines: input.lines as CartLine[],
    fulfillment,
    contact: {
      name: contactName,
      email: input.customer.email && input.customer.email !== "" ? input.customer.email : undefined,
      phone: contactPhone,
    },
    promoId,
    promoCode,
    totals: computeTotals(input, promoDiscountCents, taxExempt !== null),
    status: "pending",
    paymentStatus: input.payment.status === "paid" ? "paid" : "pending",
    paymentMethod: input.payment.status === "paid" ? input.payment.method : input.payment.status === "account" ? "house-account" : undefined,
    paidAt: input.payment.status === "paid" ? now : undefined,
    houseAccountId: houseAccount?.id,
    ...(input.funeral ? { funeral: true } : {}),
    ...(taxExempt ? { taxExempt } : {}),
    takenBy: "maky",
    internalNotes: input.internalNotes,
    createdAt: now,
    updatedAt: now,
  };

  let giftCardId: string | undefined;
  let giftCardCents = 0;
  if (input.giftCardCode) {
    const check = validateForRedemption(input.giftCardCode, order.totals.totalCents);
    if (!check.ok) {
      return NextResponse.json({ errors: { formErrors: ["gift_card_invalid"] } }, { status: 400 });
    }
    giftCardId = check.card.id;
    giftCardCents = check.applicableCents;
    order.giftCardId = giftCardId;
    order.giftCardCents = giftCardCents || undefined;
    // Full coverage → mark paid by gift card regardless of the chosen method.
    if (order.totals.totalCents - giftCardCents <= 0) {
      order.paymentStatus = "paid";
      order.paymentMethod = "gift-card";
      order.paidAt = now;
    }
  }

  // Freeze how much was collected at creation, so a later edit can surface a balance.
  if (order.paymentStatus === "paid") {
    order.amountPaidCents = order.totals.totalCents;
  }

  // A down payment on a pending order: record it as collected so the balance
  // due is total − deposit. A deposit covering the whole total is a full
  // payment and should be taken as "paid" instead.
  const deposit = input.payment.status === "pending" ? input.payment.deposit : undefined;
  if (deposit && order.paymentStatus === "pending") {
    if (deposit.amountCents >= order.totals.totalCents) {
      return NextResponse.json({ errors: { formErrors: ["deposit_exceeds_total"] } }, { status: 400 });
    }
    order.amountPaidCents = deposit.amountCents;
    order.paymentMethod = deposit.method;
    const noteLine = `[${now}] [deposit $${(deposit.amountCents / 100).toFixed(2)} via ${deposit.method}]`;
    order.internalNotes = order.internalNotes ? `${order.internalNotes}\n${noteLine}` : noteLine;
  }

  // Money that actually changed hands at intake, for the day's cash-up. House
  // accounts and unpaid orders take in nothing.
  const actor = order.takenBy ?? "maky";
  const payments: PaymentRowInput[] = [];
  if (order.paymentStatus === "paid") {
    if (giftCardCents > 0) {
      payments.push({ kind: "payment", method: "gift-card", amountCents: giftCardCents, orderId: order.id, giftCardId, source: "intake", actor });
    }
    const rest = order.totals.totalCents - giftCardCents;
    if (rest > 0) {
      payments.push({ kind: "payment", method: toLogMethod(order.paymentMethod), amountCents: rest, orderId: order.id, source: "intake", actor });
    }
  } else if (deposit && order.paymentStatus === "pending") {
    payments.push({ kind: "deposit", method: deposit.method, amountCents: deposit.amountCents, orderId: order.id, source: "intake", actor });
  }

  await saveOrder(order, { payments });

  {
    const { recordOrderChange } = await import("@/lib/order-history");
    await recordOrderChange({
      orderId: order.id, actor: order.takenBy ?? "maky", kind: "created",
      summary: `Orden creada · ${order.source}`,
    });
    if (deposit && order.paymentStatus === "pending") {
      await recordOrderChange({
        orderId: order.id, actor: order.takenBy ?? "maky", kind: "payment",
        summary: `Depósito $${(deposit.amountCents / 100).toFixed(2)} · ${deposit.method} · saldo $${((order.totals.totalCents - deposit.amountCents) / 100).toFixed(2)}`,
      });
    }
  }

  let referralFailed = false;
  if (input.referralHomeId) {
    try {
      await setReferral({ orderId: order.id, homeId: input.referralHomeId, via: "phone", actor });
    } catch (e) {
      referralFailed = true;
      console.error(JSON.stringify({ event: "intake_referral_failed", orderId: order.id, error: String(e) }));
    }
  }

  if (houseAccount) {
    recordCharge({ accountId: houseAccount.id, orderId: order.id, amountCents: order.totals.totalCents, actor: order.takenBy ?? "maky" });
    // A person who orders on the account is one of its contacts from now on;
    // "contact_taken" (already on another account) is not an error here.
    try { linkContact(houseAccount.id, customer.id); } catch { /* keep the order */ }
  }

  if (giftCardId && order.paymentStatus === "paid") {
    try {
      redeem(giftCardId, order.id, giftCardCents);
    } catch (e) {
      console.error("[gift-card] intake redeem failed for order", order.id, e);
    }
  }

  // Burn the promo only once the order is actually paid, mirroring web checkout.
  // Pending orders redeem later — via the Stripe webhook (payment link) or the
  // manual "mark paid" mutation. redeemPromo is idempotent per order.
  if (promoId && (order.paymentStatus === "paid" || houseAccount) && order.totals.discountCents > 0) {
    try {
      redeemPromo(promoId, order.id, order.totals.discountCents);
    } catch (e) {
      console.error("[promo] intake redeem failed for order", order.id, e);
    }
  }

  // "Recordar esta fecha": the delivery day becomes a yearly date on the buyer's
  // profile, which the reminder cron texts them about a week ahead. Best-effort —
  // the order is already saved. A gift to oneself is not a date to remember.
  if (input.rememberDate && recipient && "window" in input.fulfillment && recipient.phone !== customer.phone) {
    try {
      rememberRecipientDate(customer.id, {
        kind: input.rememberDate,
        recipientName: recipient.name,
        recipientPhone: recipient.phone,
        ymd: input.fulfillment.window.date,
      });
    } catch (e) {
      console.error(JSON.stringify({ event: "remember_date_failed", orderId: order.id, error: String(e) }));
    }
  }

  // Read the card message for a birthday or anniversary. After the "remember this
  // date" block so a ticked date already exists and the card's is a duplicate.
  // Never throws, and the order is saved, so no transaction is open here.
  scanOrderByIdSafe(order.id);

  const job = await enqueuePrintJob(order);

  // Pending-payment orders are NOT auto-sent a Stripe payment link: many walk-in
  // customers pay at pickup with the in-store terminal. The owner sends the pay
  // link on demand from the order panel (the resend / payment-link routes, which
  // create a Checkout Session and pass it to dispatchOrderReceived). So intake
  // only ever sends the plain order_received confirmation — dispatchOrderReceived
  // falls back to it when no link is passed — so the customer still knows their
  // order was registered without being pushed to pay online.
  await dispatchOrderReceived(order);

  // Fire-and-forget email when the order is paid AND there's an email on file.
  // Phase 1 reuses `notifyOrderPaid` from the existing web pipeline.
  // Pending-payment orders do not send email here.
  if (order.paymentStatus === "paid" && order.contact.email) {
    import("@/lib/order-notifications")
      .then(({ notifyOrderPaid }) => notifyOrderPaid(order))
      .catch((e) => console.error(JSON.stringify({ event: "intake_email_failed", error: String(e) })));
  }

  return NextResponse.json({ orderId: order.id, printJobId: job.id, ...(referralFailed ? { referralFailed } : {}) }, { status: 201 });
}

function parseList(sp: URLSearchParams, key: string): string[] | undefined {
  const values = sp.getAll(key);
  if (values.length === 0) return undefined;
  // Support both ?key=a&key=b and ?key=a,b
  return values.flatMap((v) => v.split(",")).map((s) => s.trim()).filter(Boolean);
}

export async function GET(req: Request): Promise<Response> {
  const sp = new URL(req.url).searchParams;
  const filters: ListOrdersFilters = {
    q: sp.get("q") ?? undefined,
    from: sp.get("from") ?? undefined,
    to: sp.get("to") ?? undefined,
    paymentStatus: parseList(sp, "paymentStatus"),
    fulfillmentStatus: parseList(sp, "fulfillmentStatus"),
    source: parseList(sp, "source"),
    fulfillmentMethod: parseList(sp, "fulfillmentMethod"),
    limit: sp.get("limit") ? Number(sp.get("limit")) : undefined,
    cursor: sp.get("cursor") ?? undefined,
    hideInactive: sp.get("hideInactive") === "1",
  };
  const result = await listOrders(filters);
  return NextResponse.json(result);
}
