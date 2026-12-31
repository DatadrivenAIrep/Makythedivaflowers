import { z } from "zod";

export const portalOrderFilter = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
  status: z.enum(["scheduled", "delivered", "void"]).optional(),
});
