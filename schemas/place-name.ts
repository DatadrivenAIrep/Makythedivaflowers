import { z } from "zod";

export const PLACE_NAME_MAX = 80;

/**
 * A delivery address that may name its place ("Roslyn Heights Funeral Home").
 * The one spot where the name is normalised: trimmed, refused rather than cut
 * when too long, and no key at all when blank.
 */
export function withPlaceName<S extends z.ZodRawShape>(address: z.ZodObject<S>) {
  return address
    .extend({ placeName: z.string().trim().max(PLACE_NAME_MAX, "place_name_too_long").optional() })
    .transform((value) => {
      const { placeName, ...rest } = value as { placeName?: string };
      return (placeName ? { ...rest, placeName } : rest) as z.output<z.ZodObject<S>> & { placeName?: string };
    });
}
