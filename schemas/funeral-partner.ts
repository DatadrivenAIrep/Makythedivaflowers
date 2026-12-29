import { z } from "zod";
import { ADJUSTMENT_MAX_CENTS, REASON_MAX, REASON_MIN } from "@/lib/commission";
import { isRealDay } from "@/lib/format-datetime";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isRealDay);
const cents = z.number().int().refine(Number.isSafeInteger);
const id = z.string().min(1).max(100);

export const homeName = z.string().trim().min(2).max(80);
export const homePhone = z.string().max(20);
export const homeAddress = z
  .object({
    street1: z.string().trim().min(3).max(120),
    street2: z.string().trim().max(120).optional(),
    city: z.string().trim().min(2).max(80),
    state: z.string().length(2),
    zip: z.string().regex(/^\d{5}(-\d{4})?$/),
    country: z.literal("US"),
  })
  .transform(({ street2, ...rest }) => ({ ...rest, ...(street2 ? { street2 } : {}) }));

export const termsBody = z
  .object({
    basePct: z.number().int().min(0).max(30),
    topPct: z.number().int().min(0).max(30),
    thresholdCents: cents.positive().nullable(),
    // The lib sets no ceiling; an absurd one would make an impossible due date.
    payDays: z.number().int().min(0).max(365),
  })
  .refine((t) => t.basePct <= t.topPct, { path: ["topPct"] });

export const partnerPatch = z.object({
  status: z.enum(["active", "paused", "ended"]).optional(),
  // Only with the first activation; which days are allowed is the lib's rule.
  startedOn: day.optional(),
  // Shape and uniqueness are the lib's: it answers slug_invalid or slug_taken.
  slug: z.string().max(100).optional(),
  w9Received: z.boolean().optional(),
  notes: z.string().max(2000).nullable().optional(),
  name: homeName.optional(),
  phone: homePhone.optional(),
  address: homeAddress.optional(),
  terms: termsBody.optional(),
});

export const personBody = z.object({
  name: z.string().trim().min(2).max(80),
  // Whether it is a US number is the lib's rule (phone_invalid).
  phone: homePhone,
  locale: z.enum(["en", "es"]),
});

/** Who the panel showed before sending: nobody else gets the text. */
export const noticeBody = z.object({ personIds: z.array(id).min(1).max(200) });

export const monthBody = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  expectedTotalCents: cents,
});

export const adjustmentBody = z.object({
  id: z.uuid(),
  amountCents: cents.min(-ADJUSTMENT_MAX_CENTS).max(ADJUSTMENT_MAX_CENTS).refine((n) => n !== 0),
  reason: z.string().trim().min(REASON_MIN).max(REASON_MAX),
});

export const correctionBody = z.object({
  statementId: id,
  action: z.enum(["accept", "dismiss"]),
  expectedDiffCents: cents,
  orders: z.array(z.object({ orderId: id, nowCents: cents })).max(5000),
});

export const statementPatch = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("pay"),
    paidOn: day,
    method: z.enum(["check", "zelle", "ach", "cash"]),
    // Its length is the lib's rule (paid_invalid); this only bounds the request.
    reference: z.string().max(1000).optional(),
  }),
  z.object({ action: z.literal("unpay") }),
  z.object({ action: z.literal("void") }),
]);

export const referralPatch = z.object({
  homeId: id.nullable(),
  via: z.enum(["phone", "confirmed"]).default("confirmed"),
});
