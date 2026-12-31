import { formatClock } from "@/lib/format";
import type { Locale } from "@/types/locale";

/** "Friday, January 8, 2:00 PM", as the family reads it on their page. */
export function dayAndTime(date: string, time: string, locale: Locale): string {
  const day = new Intl.DateTimeFormat(locale === "es" ? "es-US" : "en-US", {
    weekday: "long", month: "long", day: "numeric", timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
  const clock = formatClock(time, locale);
  return clock ? `${day}, ${clock}` : day;
}
