// Type boundary of the event and material routes: the storage layer assumes well-typed input.
import { z } from "zod";
import { TEXT_LIMITS } from "@/lib/events";

const text = z.string().trim().max(TEXT_LIMITS.short);
const name = z.string().trim().min(1).max(TEXT_LIMITS.name);
const longText = z.string().trim().max(TEXT_LIMITS.long);
const id = z.string().min(1);
const count = z.number().int().min(0);
const quantity = z.number().int().min(1);
const eventType = z.enum(["wedding", "event"]);
const eventDate = z.iso.date(); // YYYY-MM-DD, real calendar dates only
const eventTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const direction = z.enum(["up", "down"]);

export const eventCreateSchema = z.object({
  name,
  type: eventType,
  eventDate: eventDate.optional(),
  venue: text.optional(),
});

export const eventFromInquirySchema = z.object({ inquiryId: id });

/** Only `eventDate`, `eventTime` and `guests` can be cleared with null. */
export const eventHeaderPatchSchema = z.object({
  name: name.optional(),
  type: eventType.optional(),
  eventDate: eventDate.nullable().optional(),
  eventTime: eventTime.nullable().optional(),
  venue: text.optional(),
  venueAddress: text.optional(),
  guests: count.nullable().optional(),
  contactName: text.optional(),
  contactPhone: text.optional(),
  contactEmail: text.optional(),
  notes: longText.optional(),
});

export const eventDeleteSchema = z.object({ confirmName: z.string() });

const recipeLines = z.array(z.object({ materialId: id, qtyPerItem: z.number().positive(), rented: z.boolean() }));
const chargeLines = z.array(z.object({ label: name, amountCents: count, per: z.enum(["item", "once"]) }));

export const eventOpSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("person.add"), role: text, name, note: longText.optional() }),
  z.object({
    op: z.literal("person.update"), id, role: text.optional(), name: name.optional(), note: longText.optional(),
  }),
  z.object({ op: z.literal("person.remove"), id }),
  z.object({ op: z.literal("section.add"), name }),
  z.object({ op: z.literal("section.rename"), id, name }),
  z.object({ op: z.literal("section.move"), id, direction }),
  z.object({ op: z.literal("section.remove"), id }),
  z.object({ op: z.literal("item.add"), sectionId: id, name, quantity: quantity.optional() }),
  z.object({
    op: z.literal("item.update"), id, name: name.optional(), quantity: quantity.optional(),
    description: longText.optional(), instructions: longText.optional(),
  }),
  z.object({ op: z.literal("item.move"), id, direction }),
  z.object({ op: z.literal("item.remove"), id }),
  z.object({ op: z.literal("recipe.set"), itemId: id, lines: recipeLines, base: recipeLines.optional() }),
  z.object({ op: z.literal("charges.set"), itemId: id, charges: chargeLines, base: chargeLines.optional() }),
  z.object({ op: z.literal("returns.set"), materialId: id, returnedQty: count }),
]);

const unit = z.enum(["stem", "bunch", "unit"]);

export const materialKindSchema = z.enum(["flower", "base"]);

export const materialCreateSchema = z.object({
  kind: materialKindSchema,
  name,
  color: text.nullable().optional(),
  unit: unit.optional(),
  rentableDefault: z.boolean().optional(),
});

export const materialPatchSchema = z.object({
  name: name.optional(),
  color: text.nullable().optional(),
  unit: unit.optional(),
  rentableDefault: z.boolean().optional(),
});

export const materialMergeSchema = z.object({ intoId: id });

export const eventUploadBeginSchema = z.object({
  kind: z.enum(["photo", "video", "floorplan"]),
  itemId: z.string().nullable().optional(),
  mime: z.string(), // which types each kind accepts is the storage layer's call
  originalName: z.string().trim().min(1).max(200),
  totalBytes: z.number().int().positive(),
});
