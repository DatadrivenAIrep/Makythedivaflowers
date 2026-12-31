// What a new partnership starts with. No server imports: the panel's form
// prefills with the same values the server would fall back to.
import type { Terms } from "@/types/funeral-partner";

export const DEFAULT_TERMS: Terms = { basePct: 20, topPct: 30, thresholdCents: null, payDays: 15 };

export const SLUG_MAX = 60;

/** Drops the word that does not fit, unless it is the only one. */
export function cutSlug(slug: string, max: number): string {
  if (slug.length <= max) return slug;
  const lastHyphen = slug.lastIndexOf("-", max);
  return slug.slice(0, lastHyphen > 0 ? lastHyphen : max);
}

export function slugify(name: string): string {
  const slug = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cutSlug(slug, SLUG_MAX);
}

/** Older than any agreement: a mistyped year is refused, not turned into decades of months. */
const START_MIN = "2020-01-01";

/** What is wrong with the day an agreement starts, or null. Days as YYYY-MM-DD. */
export function startProblem(startedOn: string, today: string): "start_future" | "start_invalid" | null {
  return startedOn > today ? "start_future" : startedOn < START_MIN ? "start_invalid" : null;
}
