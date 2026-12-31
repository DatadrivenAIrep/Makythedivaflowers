// schemas/checkout.ts
import { z } from "zod";
import { CARD_MESSAGE_MAX } from "@/lib/card-message-fit";
import { withPlaceName } from "@/schemas/place-name";

const phone = z
  .string()
  .transform((s) => s.replace(/\D/g, ""))
  .pipe(z.string().min(10, "phone_too_short").max(15));

export const zip = z.string().regex(/^\d{5}(-\d{4})?$/, "zip_invalid");

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "date_invalid")
  .refine((s) => {
    const d = new Date(s + "T00:00:00");
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return d.getTime() >= today.getTime();
  }, "date_in_past");

const recipient = z.object({
  name: z.string().min(2, "name_too_short").max(80),
  phone,
});

const address = z.object({
  street1: z.string().min(3, "street_required").max(120),
  street2: z.string().max(120).optional().or(z.literal("")),
  city: z.string().min(2, "city_required").max(80),
  state: z.string().length(2, "state_invalid"),
  zip,
  country: z.literal("US"),
});

export const deliveryAddressSchema = withPlaceName(address);

const window = z.object({
  date,
  slot: z.enum(["morning", "midday", "afternoon", "evening"]),
});

const cardMessage = z.string().max(CARD_MESSAGE_MAX, "card_too_long").optional().or(z.literal(""));

const deliveryFulfillment = z.object({
  method: z.literal("delivery"),
  recipient,
  address: deliveryAddressSchema,
  window,
  cardMessage,
});

const pickupFulfillment = z.object({
  method: z.literal("pickup"),
  recipient,
  window,
  cardMessage,
});

export const checkoutSchema = z.object({
  contact: z.object({
    // Who is PAYING — not who receives the flowers. Required: every buyer-facing
    // SMS greets this name and it is what names the CRM record behind this phone,
    // so without it the shop ends up addressing the buyer as the recipient.
    name: z.string().min(2, "name_too_short").max(80),
    email: z.string().email("email_invalid"),
    phone,
  }),
  delivery: z.discriminatedUnion("method", [deliveryFulfillment, pickupFulfillment]),
  smsConsent: z.boolean().optional().default(false),
  smsMarketingConsent: z.boolean().optional().default(false),
  joinLoyaltyCard: z.boolean().optional().default(false),
});

export type CheckoutInput = z.input<typeof checkoutSchema>;
