// How the printed report and the portal write amounts and months, so that a
// home reads the same thing in both.
import type { Locale } from "@/types/locale";

/** Always with cents: it is what gets paid and filed. */
export function commissionMoney(cents: number, locale: Locale): string {
  const value = new Intl.NumberFormat(locale === "es" ? "es-US" : "en-US", { style: "currency", currency: "USD" })
    .format(Math.abs(cents) / 100);
  return cents < 0 ? `−${value}` : value;
}

/** "2026-12" as "December 2026". */
export function monthName(month: string, locale: Locale): string {
  return new Date(`${month}-01T00:00:00Z`).toLocaleDateString(locale === "es" ? "es-ES" : "en-US", {
    month: "long", year: "numeric", timeZone: "UTC",
  });
}
