import { addDaysStr, shopDateStr } from "@/lib/tv-slots";
import type { Locale } from "@/types/locale";

const tag = (locale: Locale) => (locale === "es" ? "es-US" : "en-US");

/** In New York. Browsers and the server do not put the same kind of space before "PM". */
export function chatTime(at: string, locale: Locale): string {
  return new Intl.DateTimeFormat(tag(locale), { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" })
    .format(new Date(at)).replace(/\s/g, " ");
}

/** The New York day of a message, or how far back it is when there is a word for it. */
export function chatDay(at: string, now: Date, locale: Locale): "today" | "yesterday" | { name: string } {
  const day = shopDateStr(new Date(at));
  const today = shopDateStr(now);
  if (day === today) return "today";
  if (day === addDaysStr(today, -1)) return "yesterday";
  const isOtherYear = day.slice(0, 4) !== today.slice(0, 4);
  return {
    name: new Intl.DateTimeFormat(tag(locale), {
      weekday: "long", month: "long", day: "numeric", ...(isOtherYear && { year: "numeric" }), timeZone: "UTC",
    }).format(new Date(`${day}T00:00:00Z`)),
  };
}
