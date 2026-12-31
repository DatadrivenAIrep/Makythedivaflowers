import { z } from "zod";
import { CARD_MESSAGE_MAX } from "@/lib/card-message-fit";
import { taxExemptRequest } from "@/schemas/tax-exempt";
import { withPlaceName } from "@/schemas/place-name";

const phone = z
  .string()
  .transform((s) => s.replace(/\D/g, ""))
  .pipe(z.string().min(10, "phone_too_short").max(15));

const zip = z.string().regex(/^\d{5}(-\d{4})?$/, "zip_invalid");

const address = z.object({
  street1: z.string().min(3).max(120),
  street2: z.string().max(120).optional().or(z.literal("")),
  city: z.string().min(2).max(80),
  state: z.string().length(2),
  zip,
  country: z.literal("US"),
});

const window = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date_invalid"),
  slot: z.enum(["morning", "midday", "afternoon", "evening"]),
  // Optional exact requested time, "HH:MM" (24h). Absent = flexible slot.
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "time_invalid").optional(),
});

const recipient = z.object({ name: z.string().min(2).max(80), phone });

const deliveryF = z.object({
  method: z.literal("delivery"),
  recipient,
  address: withPlaceName(address),
  window,
  cardMessage: z.string().max(CARD_MESSAGE_MAX).optional(),
});
const pickupF = z.object({
  method: z.literal("pickup"),
  recipient,
  window,
  cardMessage: z.string().max(CARD_MESSAGE_MAX).optional(),
});
const inStoreF = z.object({
  method: z.literal("in-store"),
  // No recipient input for "Take it now": the buyer takes the order, so the buyer IS the
  // recipient (populated server-side from the customer). Any recipient the client sends
  // is ignored/stripped here — buyer name + phone are still required via the superRefine.
  cardMessage: z.string().max(CARD_MESSAGE_MAX).optional(),
});

const catalogLine = z.object({
  kind: z.literal("catalog"),
  productId: z.string().min(1),
  variantId: z.string().min(1),
  addOnIds: z.array(z.string()),
  qty: z.number().int().min(1).max(99),
});
const customLine = z.object({
  kind: z.literal("custom"),
  title: z.string().min(2).max(120),
  priceCents: z.number().int().min(0).max(1_000_000),
  designerNotes: z.string().max(400).optional(),
  qty: z.number().int().min(1).max(99),
});

const payment = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("paid"),
    method: z.enum(["cash", "zelle", "card-terminal", "ach", "stripe"]),
  }),
  z.object({
    status: z.literal("pending"),
    // Optional down payment collected when the order is taken.
    deposit: z.object({
      amountCents: z.number().int().positive(),
      method: z.enum(["cash", "zelle", "card-terminal", "ach"]),
    }).optional(),
  }),
  z.object({
    status: z.literal("account"),
    // Charged to a house account; the server validates the account is active.
    accountId: z.string().min(1),
  }),
]);

export const intakeSchema = z.object({
  source: z.enum(["walk-in", "phone", "whatsapp", "event"]),
  customer: z.object({
    // Optional here; required for every method except pickup via the superRefine below.
    phone: z.string().transform((s) => s.replace(/\D/g, "")).optional(),
    name: z.string().max(80).optional(),
    email: z.string().email().optional().or(z.literal("")),
    messagingChannel: z.enum(["sms", "whatsapp", "email", "none"]).optional(),
    locale: z.enum(["en", "es"]).optional(),
    buyerAddress: address.optional(),
  }),
  fulfillment: z.discriminatedUnion("method", [deliveryF, pickupF, inStoreF]),
  lines: z.array(z.discriminatedUnion("kind", [catalogLine, customLine])).min(1),
  totalsOverride: z
    .object({
      subtotalCents: z.number().int().min(0).optional(),
      deliveryCents: z.number().int().min(0).optional(),
      taxCents: z.number().int().min(0).optional(),
      totalCents: z.number().int().min(0).optional(),
    })
    .optional(),
  internalNotes: z.string().max(400).optional(),
  // The order is for a funeral: the message card prints in the sympathy design.
  funeral: z.boolean().optional(),
  // Save the delivery day as this recipient's birthday/anniversary on the buyer's profile.
  rememberDate: z.enum(["birthday", "anniversary"]).optional(),
  giftCardCode: z.string().min(1).max(50).optional(),
  // Only the code travels from the client. The discount is always recomputed on
  // the server from the live promo, so a tampered request cannot set its price.
  promoCode: z.string().min(1).max(50).optional(),
  // Staff's per-order choice. Absent = the customer's/account's certificate on
  // file decides; the server always resolves the final exemption itself.
  taxExempt: taxExemptRequest.optional(),
  // The partner funeral home that referred the order.
  referralHomeId: z.string().min(1).optional(),
  payment,
})
  .superRefine((data, ctx) => {
    // Buyer (customer) info is optional for pickup — the recipient identifies the
    // order. For every other method, name + phone are required.
    if (data.fulfillment.method !== "pickup") {
      if ((data.customer.phone ?? "").length < 10) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["customer", "phone"], message: "phone_too_short" });
      }
      if ((data.customer.name ?? "").trim().length < 2) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["customer", "name"], message: "name_too_short" });
      }
    }
  });

export type IntakeInput = z.infer<typeof intakeSchema>;
