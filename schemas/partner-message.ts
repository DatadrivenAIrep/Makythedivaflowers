import { z } from "zod";

/** The length is for partner-chat to judge, so it can say which rule said no. */
export const messageInputSchema = z.object({
  clientKey: z.string().uuid(),
  body: z.string(),
  // Strict: one that names both would be about neither.
  about: z.union([
    z.strictObject({ orderNumber: z.number().int().positive() }),
    z.strictObject({ requestCode: z.string().min(1).max(40) }),
  ]).optional(),
});

export const messagesReadSchema = z.object({ upTo: z.string().min(1).max(64) });
