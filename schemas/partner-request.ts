import { z } from "zod";
import { CARD_MESSAGE_MAX } from "@/lib/card-message-fit";
import { MAX_DAYS_AHEAD, MAX_LINES, MAX_QTY } from "@/lib/partner-request-limits";
import { addDaysStr, shopDateStr } from "@/lib/tv-slots";
import { deliveryAddressSchema, zip } from "@/schemas/checkout";

const personName = z.string().trim().min(2, "name_too_short").max(80);

/** Only what and how many: a price sent along is dropped here. */
export const requestLinesSchema = z
  .array(z.object({
    productId: z.string().min(1).max(100),
    variantId: z.string().min(1).max(100),
    qty: z.number().int().min(1).max(MAX_QTY),
  }))
  .min(1)
  .max(MAX_LINES);

const calendarDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date_invalid").refine((s) => {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
}, "date_invalid");

export const requestInputSchema = z.object({
  clientKey: z.string().uuid(),
  lines: requestLinesSchema,
  recipientName: personName,
  address: deliveryAddressSchema,
  date: calendarDay.refine((s) => s <= addDaysStr(shopDateStr(new Date()), MAX_DAYS_AHEAD), "date_too_far"),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "time_invalid"),
  cardMessage: z.string().max(CARD_MESSAGE_MAX, "card_too_long").optional(),
  payerName: personName,
  payerPhone: z.string().max(40),
  payerLocale: z.enum(["en", "es"]),
  consent: z.literal(true),
  /** The total they confirmed on the screen. */
  expectedTotalCents: z.number().int().positive(),
});

/** The total shown before sending. */
export const requestQuoteSchema = z.object({ quote: z.literal(true), lines: requestLinesSchema, zip });

export type RequestLine = z.infer<typeof requestLinesSchema>[number];
export type RequestInput = z.infer<typeof requestInputSchema>;
