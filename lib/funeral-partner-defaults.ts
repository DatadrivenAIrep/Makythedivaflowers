// What a new partnership starts with. No server imports: the panel's form
// prefills with the same values the server would fall back to.
import type { Terms } from "@/types/funeral-partner";

export const DEFAULT_TERMS: Terms = { basePct: 20, topPct: 30, thresholdCents: null, payDays: 15 };

export const SLUG_MAX = 60;

export function slugify(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, SLUG_MAX)
    .replace(/-+$/, "");
}
