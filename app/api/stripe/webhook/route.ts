import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { stripe } from "@/lib/stripe-server";
import { getOrder, getOrderByPaymentIntent, noteChargeWithoutOrder, updateOrderStatusByPaymentIntent, updateOrderPaidByCheckoutSession } from "@/lib/order-storage";
import { dispatchPaymentConfirmed } from "@/lib/order-dispatch";
import { notifyOrderPaid } from "@/lib/order-notifications";
import { onWebOrderPaid } from "@/lib/on-web-order-paid";
import { enqueueOrderSync } from "@/lib/loyalty-sync";
import { redeem, issueGiftCardForPayment, getGiftCardByPaymentIntent } from "@/lib/gift-card-storage";
import { notifyGiftCardIssued } from "@/lib/gift-card-notifications";
import { notifyGiftCardSms } from "@/lib/gift-card-sms";
import { redeemPromo } from "@/lib/promo";
import { enqueuePrintJob } from "@/lib/print-queue";
import { sendPurchaseToGA4 } from "@/lib/analytics-server";
import { resolveCartLines } from "@/lib/cart-helpers";
import { resolvedLineToAnalyticsItem, centsToDollars } from "@/lib/analytics-types";
import { getPricedProducts } from "@/lib/product-prices";
import { formatMoneyCents } from "@/lib/format";
import { notifyOwner } from "@/lib/notify-owner";
import { settleRequest } from "@/lib/partner-request-paid";
import { recordStripeStatementPayment, recordPayment } from "@/lib/house-account-ledger";
import type { Order } from "@/types/order";

export const runtime = "nodejs";

function orderToPurchasePayload(order: Order) {
  const resolved = resolveCartLines(order.lines, getPricedProducts());
  return {
    clientId: order.id,
    transaction_id: order.id,
    value: centsToDollars(order.totals.totalCents),
    tax: centsToDollars(order.totals.taxCents),
    shipping: centsToDollars(order.totals.deliveryCents),
    items: resolved.map(resolvedLineToAnalyticsItem),
  };
}

/**
 * Queues the loyalty stamp from a fresh read, right after the paid write and
 * before anything that can throw. A Stripe retry skips the paid side effects, so
 * this is what keeps a stamp from being lost; the cron then works the row. Runs
 * on replays too, and can never fail the webhook.
 */
async function queueLoyaltyStamp(orderId: string): Promise<void> {
  try {
    const paid = await getOrder(orderId);
    if (paid) enqueueOrderSync(paid);
  } catch (e) {
    const { name, code, status } = (e ?? {}) as { name?: unknown; code?: unknown; status?: unknown };
    console.error("[loyalty] webhook enqueue failed", { name, code, status });
  }
}

const orderRef = (order: Order) => (order.orderNumber != null ? `#${order.orderNumber}` : order.id);
const usd = (cents: number) => formatMoneyCents(cents, "en");

export async function POST(req: Request) {
  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return new NextResponse("missing signature", { status: 400 });
  }

  const body = await req.text();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    console.error("[stripe] STRIPE_WEBHOOK_SECRET not set");
    return new NextResponse("server misconfigured", { status: 500 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, secret);
  } catch (e) {
    console.error("[stripe] invalid webhook signature", e);
    return new NextResponse("invalid signature", { status: 400 });
  }

  try {
    switch (event.type) {
      case "payment_intent.succeeded": {
        const pi = event.data.object as Stripe.PaymentIntent;

        // A house-account statement paid through /s/<code>/pay. The money is
        // recorded on checkout.session.completed below; there is no order here.
        if (pi.metadata?.kind === "house_statement") return NextResponse.json({ received: true });

        // What a funeral director put together. Its order is made on
        // checkout.session.completed below.
        if (pi.metadata?.kind === "partner_request") return NextResponse.json({ received: true });

        // A gift card the customer bought on the site. It has no order behind
        // it, so it is handled here and the order path below is skipped.
        if (pi.metadata?.kind === "gift_card") {
          try {
            // Checked before issuing so a replayed event does not mail twice.
            const alreadyIssued = getGiftCardByPaymentIntent(pi.id) !== null;
            const card = issueGiftCardForPayment({
              paymentIntentId: pi.id,
              initialCents: Number(pi.metadata.amountCents),
              recipientEmail: pi.metadata.recipientEmail,
              recipientName: pi.metadata.recipientName || undefined,
              recipientPhone: pi.metadata.recipientPhone || undefined,
              fromLabel: pi.metadata.fromLabel || undefined,
              personalMessage: pi.metadata.personalMessage || undefined,
              purchaserEmail: pi.metadata.purchaserEmail || undefined,
            });
            // issueGiftCardForPayment is idempotent, so a replayed event returns
            // the same card. Only mail on the delivery that created it.
            if (!alreadyIssued) {
              const locale = pi.metadata.locale === "es" ? "es" : "en";
              await Promise.all([
                notifyGiftCardIssued(card, locale),
                notifyGiftCardSms(card, locale),
              ]);
            }
          } catch (e) {
            console.error("[gift-card] issue on payment success failed", pi.id, e);
          }
          return NextResponse.json({ received: true });
        }

        const order = await getOrderByPaymentIntent(pi.id);
        // Back-compat: "paid" is an OrderStatus alias stored in status during Task 4.
        // Task 5 will move this to paymentStatus. For now, check both.
        const wasAlreadyPaid = (order?.status as string) === "paid" || order?.paymentStatus === "paid";
        await updateOrderStatusByPaymentIntent(pi.id, "paid");
        if (order) await queueLoyaltyStamp(order.id);
        if (order && !wasAlreadyPaid) {
          if (order.giftCardId && order.giftCardCents && order.giftCardCents > 0) {
            try {
              redeem(order.giftCardId, order.id, order.giftCardCents);
            } catch (e) {
              // Order is paid; balance is single-shop courtesy. Log + alert instead of failing the webhook.
              console.error("[gift-card] redeem on payment success failed for order", order.id, e);
            }
          }
          if (order.promoId && order.totals.discountCents > 0) {
            try {
              redeemPromo(order.promoId, order.id, order.totals.discountCents);
            } catch (e) {
              // The buyer already paid the discounted amount. If two checkouts
              // raced for the last use of a limited code, log it and let the
              // order stand rather than failing a webhook Stripe will retry.
              console.error("[promo] redeem on payment success failed for order", order.id, e);
            }
          }
          await notifyOrderPaid(order);
          void sendPurchaseToGA4(orderToPurchasePayload(order));
          try {
            await enqueuePrintJob(order);
          } catch (e) {
            console.error("[print] enqueue failed for order", order.id, e);
            // Do not propagate: payment is recorded; print can be re-issued manually.
          }
          // CRM + customer SMS. Reads the order back itself, so it sees the paid
          // row written by updateOrderStatusByPaymentIntent above. Never throws.
          await onWebOrderPaid(order.id);
        }
        break;
      }
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.metadata?.kind === "house_statement" && session.metadata.statementId) {
          // Idempotent by session id (UNIQUE stripe_session_id + INSERT OR IGNORE).
          recordStripeStatementPayment({
            statementId: session.metadata.statementId,
            sessionId: session.id,
            amountCents: session.amount_total ?? 0,
          });
          break;
        }
        if (session.metadata?.kind === "partner_request") {
          // Throws only when nothing was saved: the 500 makes Stripe try again.
          await settleRequest(session.metadata.requestId ?? "", session);
          break;
        }
        // Only the metadata says which order it is: on a Payment Link, whoever opens
        // it can write client_reference_id in the address.
        const orderId = session.metadata?.orderId;
        if (!(orderId ?? session.client_reference_id)) {
          console.log(JSON.stringify({ event: "checkout_session_completed_no_orderid", sessionId: session.id }));
          break;
        }
        const payment = await updateOrderPaidByCheckoutSession(session.id, session.amount_total ?? undefined, orderId);
        if (!payment) {
          if (!orderId) break;
          // Answered 200 all the same: repeating it would not make the order appear.
          const cents = session.amount_total ?? 0;
          console.error(JSON.stringify({ event: "checkout_session_order_not_found", sessionId: session.id, orderId }));
          if (noteChargeWithoutOrder(orderId, session.id, cents)) {
            const inStripe = typeof session.payment_intent === "string" ? session.payment_intent : session.id;
            await notifyOwner(`Entró un pago en línea de ${usd(cents)} y no hay ninguna orden para él. Búscalo en Stripe: ${inStripe} — Diva Flowers`);
          }
          break;
        }
        const { order: csOrder, outcome, receivedCents, dueCents } = payment;
        const canceled = csOrder.status === "canceled";
        let unexpected = outcome === "unexpected";
        // An account order paid through a stale order checkout link: the money
        // goes to the account ledger (allocated oldest-first like any payment),
        // never straight onto the order. Idempotent by session id. The order may
        // already be covered by the account: then it stays there as credit.
        if (outcome === "on_account") {
          const { entry } = recordPayment({
            accountId: csOrder.houseAccountId!,
            amountCents: session.amount_total ?? 0,
            method: "stripe",
            note: `Stripe · pedido ${csOrder.orderNumber ?? csOrder.id}`,
            actor: "stripe",
            stripeSessionId: session.id,
          });
          unexpected = entry !== null && (canceled || csOrder.paymentStatus === "paid");
        } else if (!canceled) {
          await queueLoyaltyStamp(csOrder.id);
        }

        if (unexpected) {
          await notifyOwner(
            canceled
              ? `Orden ${orderRef(csOrder)}: estaba cancelada y después entró un pago en línea de ${usd(receivedCents)}. Sigue cancelada; revisa en Stripe si hay que devolverlo. — Diva Flowers`
              : `Orden ${orderRef(csOrder)}: ya estaba pagada y entró otro cobro en línea de ${usd(receivedCents)}. Revísalo en Stripe por si hay que devolverlo. — Diva Flowers`,
          );
        } else if (outcome === "paid" && receivedCents !== dueCents) {
          await notifyOwner(`Orden ${orderRef(csOrder)}: se cobraron ${usd(receivedCents)} en línea y faltaban ${usd(dueCents)}. Quedó como pagada; revísala en el panel. — Diva Flowers`);
        }
        if (outcome !== "paid") break; // nothing else goes out: not for a repeated event, nor for a second payment
        // Payment-link orders (intake, and web resend) redeem the promo here —
        // the payment_intent.succeeded branch above never fires for them.
        if (csOrder.promoId && csOrder.totals.discountCents > 0) {
          try {
            redeemPromo(csOrder.promoId, csOrder.id, csOrder.totals.discountCents);
          } catch (e) {
            console.error("[promo] redeem on checkout session failed for order", csOrder.id, e);
          }
        }
        if (csOrder.source === "web") {
          // Web order paid via the admin payment-link/resend flow: route through
          // the consent-aware hook so messagingChannel reflects the checkout
          // consent box, not the default. (updateOrderPaidByCheckoutSession above
          // already marked it paid, so onWebOrderPaid re-reads a paid order.)
          await onWebOrderPaid(csOrder.id);
        } else {
          // Intake orders already have a CRM customer + chosen channel.
          await dispatchPaymentConfirmed(csOrder);
        }
        break;
      }
      case "payment_intent.payment_failed": {
        const pi = event.data.object as Stripe.PaymentIntent;
        await updateOrderStatusByPaymentIntent(pi.id, "failed");
        break;
      }
      case "payment_intent.canceled": {
        const pi = event.data.object as Stripe.PaymentIntent;
        await updateOrderStatusByPaymentIntent(pi.id, "canceled");
        break;
      }
      default:
        // Ignore other events; do not 5xx (Stripe would retry).
        break;
    }
    return NextResponse.json({ received: true });
  } catch (e) {
    console.error("[stripe] webhook handler failed", e);
    return new NextResponse("handler failed", { status: 500 });
  }
}
