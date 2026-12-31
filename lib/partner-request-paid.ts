// The family paid what a funeral director put together: it becomes a paid order, once.
import "server-only";
import type Stripe from "stripe";
import { resolveCartLine } from "@/lib/cart-helpers";
import { getDb } from "@/lib/db";
import { notifyOwner } from "@/lib/notify-owner";
import { onWebOrderPaid } from "@/lib/on-web-order-paid";
import { notifyOrderPaid } from "@/lib/order-notifications";
import { getOrder, saveOrder } from "@/lib/order-storage";
import { getRequest, payCutoff, requestHomeName, type PartnerRequest } from "@/lib/partner-requests";
import { errorCode } from "@/lib/partner-sms";
import { enqueuePrintJob } from "@/lib/print-queue";
import { getPricedProducts } from "@/lib/product-prices";
import { attributeDirectorOrder } from "@/lib/referral-storage";
import { plainSms } from "@/lib/sms-plain";
import type { CartLine, Order } from "@/types/order";

export type PaidSession = Pick<
  Stripe.Checkout.Session, "id" | "payment_status" | "amount_total" | "payment_intent" | "customer_details"
>;
export type SettleResult = "created" | "already" | "second_payment" | "not_paid" | "not_found";

class AlreadyPaid extends Error {}

type Saved = { status: "waiting" | "paid" | "canceled"; stripe_session_id: string | null };

function readSaved(requestId: string): Saved {
  return getDb().prepare("SELECT status, stripe_session_id FROM partner_requests WHERE id = ?").get(requestId) as Saved;
}

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const numberOf = (order: Order | null, orderId: string) =>
  order?.orderNumber != null ? `#${order.orderNumber}` : orderId;
const tellOwner = (text: string) => notifyOwner(plainSms(text));

function logError(event: string, detail: Record<string, unknown>): void {
  console.error(JSON.stringify({ event, ...detail }));
}

/**
 * The sheet, the email, the invoice and an edit read each piece from today's
 * catalog. One taken off since it was sent would be missing, and one with a new
 * price would not add up to what was paid: they go in as written by the shop, in
 * Spanish like those, at the price the family saw.
 */
function linesToMake({ lines, titles }: PartnerRequest): CartLine[] {
  const products = getPricedProducts();
  return lines.map((line, i) => {
    const { es: title, cents } = titles[i];
    if (line.kind === "custom" || resolveCartLine(line, products)?.lineTotalCents === cents) return line;
    return { kind: "custom", title, priceCents: cents / line.qty, qty: line.qty };
  });
}

/** Stays with the order: the text to the owner can fail. */
const LATE_NOTE = {
  canceled: "Pagado después de cancelado el pedido. Revise si se entrega o se devuelve el dinero.",
  expired: "Pagado después de vencido el pedido. Revise si se entrega o se devuelve el dinero.",
};

function toOrder(request: PartnerRequest, session: PaidSession, collectedCents: number, at: string): Order {
  const intent = session.payment_intent;
  return {
    id: request.orderId,
    source: "funeral-home",
    funeral: true,
    locale: request.payer.locale,
    lines: linesToMake(request),
    fulfillment: request.fulfillment,
    contact: {
      name: request.payer.name,
      phone: request.payer.phone,
      email: session.customer_details?.email ?? undefined,
    },
    totals: request.totals,
    status: "pending",
    paymentStatus: "paid",
    paymentMethod: "stripe",
    paidAt: at,
    amountPaidCents: collectedCents,
    stripeCheckoutSessionId: session.id,
    stripePaymentIntentId: (typeof intent === "string" ? intent : intent?.id) ?? undefined,
    smsConsent: true,
    smsMarketingConsent: false,
    createdAt: at,
    updatedAt: at,
  };
}

/** The request was paid before: by this same session, or by another one that has to be given back. */
async function settledBefore(request: PartnerRequest, session: PaidSession, now: Date): Promise<SettleResult> {
  if (readSaved(request.id).stripe_session_id === session.id) {
    // In case it failed the first time; it never replaces a mark.
    attributeDirectorOrder(request.orderId, request.homeId, now);
    return "already";
  }
  const amountCents = session.amount_total ?? 0;
  logError("partner_request_second_payment", { requestId: request.id, sessionId: session.id, amountCents });
  const num = numberOf(await getOrder(request.orderId), request.orderId);
  await tellOwner(`Segundo pago del pedido ${num}, que ya estaba pagado: ${money(amountCents)}. Devuelvalo en Stripe.`);
  return "second_payment";
}

/** One failure must not stop the rest: the order is already saved, and a retry would skip them all. */
async function effect(name: string, orderId: string, run: () => Promise<unknown>): Promise<void> {
  try {
    await run();
  } catch (e) {
    logError("partner_request_effect_failed", { effect: name, orderId, error: errorCode(e) });
  }
}

/**
 * Money that arrives always makes an order, even for a canceled or expired
 * request. Throws only when nothing was saved, so that Stripe tries again.
 */
export async function settleRequest(
  requestId: string,
  session: PaidSession,
  now: Date = new Date(),
): Promise<SettleResult> {
  if (session.payment_status !== "paid") return "not_paid";
  const request = getRequest(requestId, now);
  if (!request) {
    const amountCents = session.amount_total ?? 0;
    logError("partner_request_paid_not_found", { requestId, sessionId: session.id, amountCents });
    await tellOwner(
      `Pago recibido de un pedido de funeraria que no aparece: ${money(amountCents)}. Reviselo en Stripe.`,
    );
    return "not_found";
  }
  if (request.state === "paid") return settledBefore(request, session, now);

  const at = now.toISOString();
  const collectedCents = session.amount_total ?? 0;
  const order = toOrder(request, session, collectedCents, at);
  let late: "canceled" | "expired" | null = null;
  try {
    await saveOrder(order, {
      payments: [{
        kind: "payment", method: "stripe", amountCents: collectedCents, orderId: order.id,
        source: "stripe_checkout", actor: "stripe", at,
      }],
      within: () => {
        // Read here, so a cancellation from a moment ago counts.
        late = readSaved(requestId).status === "canceled" ? "canceled" : now >= payCutoff(request) ? "expired" : null;
        if (late) order.internalNotes = LATE_NOTE[late];
        const { changes } = getDb()
          .prepare(
            `UPDATE partner_requests SET status = 'paid', paid_at = ?, stripe_session_id = ?, updated_at = ?
              WHERE id = ? AND status != 'paid'`,
          )
          .run(at, session.id, at, requestId);
        if (Number(changes) === 0) throw new AlreadyPaid();
      },
    });
  } catch (e) {
    if (e instanceof AlreadyPaid) return settledBefore(request, session, now);
    throw e;
  }

  if (late) logError("partner_request_paid_late", { orderId: order.id, reason: late });
  const attributed = attributeDirectorOrder(order.id, request.homeId, now);
  await effect("email", order.id, () => notifyOrderPaid(order));
  await effect("print", order.id, () => enqueuePrintJob(order));
  await effect("crm", order.id, () => onWebOrderPaid(order.id));

  const num = numberOf(order, order.id);
  if (!attributed) {
    await effect("commission_notice", order.id, () => tellOwner(
      `No se pudo anotar la comision de ${requestHomeName(order.id) ?? "la funeraria"} en el pedido ${num}. Marquela en el detalle del pedido.`,
    ));
  }
  if (late) {
    await tellOwner(
      `Pago recibido de un pedido cancelado o vencido: ${num} - ${money(collectedCents)}. Revise si se entrega o se devuelve.`,
    );
  }
  if (collectedCents !== order.totals.totalCents) {
    logError("partner_request_amount_mismatch", {
      orderId: order.id, collectedCents, totalCents: order.totals.totalCents,
    });
    await tellOwner(
      `Revise el cobro del pedido ${num}: Stripe cobro ${money(collectedCents)} y el pedido suma ${money(order.totals.totalCents)}.`,
    );
  }
  return "created";
}
