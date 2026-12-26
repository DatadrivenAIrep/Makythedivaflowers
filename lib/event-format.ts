// How the event sheet writes materials, quantities and money. Pure: used by client
// components and by the server-rendered print view.
import type { MaterialTotal, MaterialUnit } from "./events";

type Translate = (key: string, values: Record<string, string | number>) => string;

export const materialLabel = (m: { name: string; color: string | null }) =>
  m.color ? `${m.name} · ${m.color}` : m.name;

/** At most two decimals, without float noise; the `+ 0` turns -0 into 0. */
const tidy = (value: number) => Math.round(value * 100) / 100 + 0;

export const formatQty = (value: number) => String(tidy(value));

export const formatDollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;

/** A quantity with its unit ("64 tallos", "1.5 manojos"); bases are just the number. */
export function formatAmount(t: Translate, unit: MaterialUnit, value: number): string {
  const text = formatQty(value);
  return unit === "unit" ? text : t(`amount_${unit}`, { count: tidy(value), value: text });
}

/** The exact total, only when rounding up changed it. */
export function formatExact({ exact, display }: Pick<MaterialTotal, "exact" | "display">): string | null {
  return formatQty(exact) === formatQty(display) ? null : formatQty(exact);
}

export const formatBreakdown = (breakdown: MaterialTotal["breakdown"]) =>
  breakdown.map((b) => `${b.itemName} ${formatQty(b.qty)}`).join(" · ");

/** Whole calendar days from `today` to `date` ("YYYY-MM-DD"); UTC so a clock change never eats one. */
export const daysUntil = (date: string, today: string) =>
  Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);

/** "sábado, 15 de mayo de 2027", read as a local calendar day so it never shifts with the time zone. */
export function formatLongDay(date: string, locale: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(locale === "es" ? "es-ES" : "en-US", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });
}
