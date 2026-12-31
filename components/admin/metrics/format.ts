import type { ChannelId } from "@/lib/metrics/sales";
import type { Granularity } from "@/lib/metrics/period";

export function money(cents: number, compact = false): string {
  const dollars = cents / 100;
  if (compact && Math.abs(dollars) >= 1000) {
    return `$${(dollars / 1000).toLocaleString("en-US", { maximumFractionDigits: 1 })}K`;
  }
  return `$${dollars.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

/** Always in this order, whatever each one sells: neighbours are the pairs that tell apart best. */
export const CHANNEL_ORDER: ChannelId[] = ["phone", "web", "whatsapp", "walk-in", "event", "funeral-home"];

// Fixed per channel (validated on white, in CHANNEL_ORDER) — never by rank.
export const CHANNEL_COLOR: Record<ChannelId, string> = {
  phone: "#B8345E", web: "#4C8FC7", whatsapp: "#A66A00", "walk-in": "#8E6CC9", event: "#1F8A70", "funeral-home": "#2B3A67",
};

/** Ink of the charts, and their text size: they are drawn at real size, so this is what is read. */
export const CHART = { text: 13, ink: "#0E0D0C", axis: "#6F685B", grid: "#EDE8E0", now: "#B8345E", before: "#BAB1A2" };

/** Every how many buckets an x-axis label fits, in a plot `width` px wide. */
export function labelStep(count: number, width: number): number {
  return Math.max(1, Math.ceil((count * 52) / width));
}

const intl = (locale: string) => (locale === "es" ? "es-ES" : "en-US");

/** Axis/tooltip label for a bucket key: "12 oct" for days and weeks, "oct" for months. */
export function bucketLabel(key: string, g: Granularity, locale: string): string {
  if (g === "month") {
    return new Date(`${key}-01T12:00:00Z`).toLocaleDateString(intl(locale), { month: "short", timeZone: "UTC" }).replace(".", "");
  }
  return new Date(`${key}T12:00:00Z`).toLocaleDateString(intl(locale), { day: "numeric", month: "short", timeZone: "UTC" }).replace(".", "");
}

/**
 * Whether bucket `i` gets an x-axis label: every `every`th one, plus always the last. A regular
 * label closer than that to the last one is dropped so the two never overlap ("11 oct12 oct").
 */
export function showAxisLabel(i: number, last: number, every: number): boolean {
  return i === last || (i % every === 0 && last - i >= every);
}
