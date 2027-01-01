function intlLocale(locale: string): string { return locale === "es" ? "es-ES" : "en-US"; }
/** In the device's own time zone, unless told which. */
export function formatDateTime(iso: string, locale: string, timeZone?: string): string {
  return new Date(iso).toLocaleString(intlLocale(locale), { dateStyle: "medium", timeStyle: "short", timeZone });
}
export function formatDate(iso: string, locale: string): string {
  return new Date(iso).toLocaleDateString(intlLocale(locale), { dateStyle: "medium" });
}
/** Formats a bare "YYYY-MM-DD" without timezone drift: the stored calendar day
 * is rendered as-is (via timeZone:"UTC"), so an Eastern-time viewer never sees
 * the previous day. Use for date-only fields like event/follow-up dates. */
export function formatDateOnly(ymd: string, locale: string): string {
  return new Date(`${ymd}T00:00:00Z`).toLocaleDateString(intlLocale(locale), {
    dateStyle: "medium",
    timeZone: "UTC",
  });
}
/** A "YYYY-MM-DD" that exists on the calendar (no 30th of February). */
export function isRealDay(ymd: string): boolean {
  const date = new Date(`${ymd}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === ymd;
}
/** Today's calendar day (YYYY-MM-DD) on the device's own clock. `toISOString()`
 * is UTC, which in New York flips to tomorrow at 8 pm (7 pm in winter) — so the
 * shop's "today" must come from local date parts. */
export function localYmd(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
