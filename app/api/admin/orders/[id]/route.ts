import { NextResponse } from "next/server";
import { z } from "zod";
import { taxExemptRequest } from "@/schemas/tax-exempt";
import { CARD_MESSAGE_MAX } from "@/lib/card-message-fit";
import { getOrder } from "@/lib/order-storage";
import { getDb } from "@/lib/db";
import { recentMessagesForOrder } from "@/lib/message-storage";
import { listOrderHistory } from "@/lib/order-history";
import { orderBalanceCents } from "@/lib/order-balance";
import { scanOrderByIdSafe } from "@/lib/card-dates-scan";
import { editOrder, type OrderEditPatch } from "@/lib/order-edit";
import { requireAdmin } from "@/lib/admin-auth";
import { getAccount } from "@/lib/house-account-storage";
import { entriesForOrder } from "@/lib/house-account-ledger";
import { digitalCardView, getByOrder as getDigitalCard } from "@/lib/digital-cards";
import { preferencesForRecipient } from "@/lib/date-preferences-storage";
import { dateRewardsEnabled } from "@/lib/date-rewards-flags";
import { getDeliveryPhoto, deliveryPhotoPath } from "@/lib/delivery-photos";
import { withPlaceName } from "@/schemas/place-name";
import { referralState, referralView } from "@/lib/referral-storage";
import type { Order } from "@/types/order";

export const runtime = "nodejs";

/** The commission is a side matter: failing to read it must not hide the order. */
function safeReferral(order: Order) {
  try {
    return { referral: referralView(order), referralState: referralState(order.id) };
  } catch (e) {
    console.error(JSON.stringify({ event: "referral_read_failed", orderId: order.id, error: String(e) }));
    return { referral: null, referralState: null };
  }
}

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await ctx.params;
  const order = await getOrder(id);
  if (!order) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const customer = order.customerId
    ? getDb().prepare("SELECT * FROM customers WHERE id = ?").get(order.customerId)
    : null;
  const messages = recentMessagesForOrder(id, 50);
  const history = await listOrderHistory(id);
  const card = getDigitalCard(id);
  const acct = order.houseAccountId ? getAccount(order.houseAccountId) : null;
  const houseAccount = acct
    ? { id: acct.id, name: acct.name, billed: entriesForOrder(id).some((e) => e.kind === "charge" && !!e.statementId) }
    : null;
  const photo = getDeliveryPhoto(id);
  const recipient = order.fulfillment.recipient;
  const recipientAvoid =
    dateRewardsEnabled() && order.customerId && recipient.name
      ? (preferencesForRecipient(order.customerId, { name: recipient.name, phone: recipient.phone })?.avoid ?? [])
      : [];
  return NextResponse.json({
    order, customer, messages, history, houseAccount, recipientAvoid,
    balanceCents: orderBalanceCents(order),
    ...safeReferral(order),
    digitalCard: card ? digitalCardView(card) : null,
    deliveryPhoto: photo ? { url: deliveryPhotoPath(photo.token), createdAt: photo.createdAt } : null,
  });
}

const addressSchema = z.object({
  street1: z.string(), street2: z.string().optional(),
  city: z.string(), state: z.string(), zip: z.string(), country: z.literal("US"),
});
const recipientSchema = z.object({ name: z.string().optional(), phone: z.string().optional() });
const windowSchema = z.object({
  date: z.string(), slot: z.enum(["morning", "midday", "afternoon", "evening"]),
  // Without this the exact hour the form sends is dropped on every edit.
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "time_invalid").optional(),
});
const lineSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("catalog"), productId: z.string(), variantId: z.string(), addOnIds: z.array(z.string()), qty: z.number().int().positive() }),
  z.object({ kind: z.literal("custom"), title: z.string(), priceCents: z.number().int().nonnegative(), designerNotes: z.string().optional(), qty: z.number().int().positive() }),
]);
const totalsOverrideSchema = z.object({
  subtotalCents: z.number().int().nonnegative().optional(),
  deliveryCents: z.number().int().nonnegative().optional(),
  taxCents: z.number().int().nonnegative().optional(),
  totalCents: z.number().int().nonnegative().optional(),
});
const patchSchema = z.object({
  contact: z.object({ name: z.string().optional(), email: z.string().optional(), phone: z.string().optional() }).optional(),
  recipient: recipientSchema.optional(),
  fulfillmentMethod: z.enum(["in-store", "delivery", "pickup"]).optional(),
  address: withPlaceName(addressSchema).optional(),
  window: windowSchema.optional(),
  cardMessage: z.string().max(CARD_MESSAGE_MAX).optional(),
  funeral: z.boolean().optional(),
  lines: z.array(lineSchema).optional(),
  totalsOverride: totalsOverrideSchema.optional(),
  taxExempt: taxExemptRequest.optional(),
});

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
): Promise<Response> {
  if (!requireAdmin(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const json = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body", details: parsed.error.flatten() }, { status: 400 });
  }
  try {
    const { order, change } = await editOrder(id, parsed.data as OrderEditPatch, "maky");
    scanOrderByIdSafe(id); // editOrder has returned: its transaction is closed.
    return NextResponse.json({ order, change });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/order not found/.test(msg)) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
