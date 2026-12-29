import { z } from "zod";

const isRealDay = (day: string) => {
  const date = new Date(`${day}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day;
};
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isRealDay);
const cents = z.number().int().refine(Number.isSafeInteger);
const id = z.string().min(1).max(100);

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
  // Shape and uniqueness are the lib's: it answers slug_invalid or slug_taken.
  slug: z.string().max(100).optional(),
  w9Received: z.boolean().optional(),
  notes: z.string().max(2000).nullable().optional(),
  phone: z.string().max(20).optional(),
  terms: termsBody.optional(),
});

export const monthBody = z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) });

export const adjustmentBody = z.object({
  amountCents: cents.refine((n) => n !== 0),
  reason: z.string().trim().min(1).max(200),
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
