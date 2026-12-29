// Pieces the list, the new partner form and a home's own page read the same way.
import { money, readAmount } from "@/components/admin/ui/money";
import { SHOP_TZ } from "@/lib/tv-slots";
import type { Terms } from "@/types/funeral-partner";

export type Locale = "en" | "es";

export const orderRef = (o: { orderNumber: number | null; orderId: string }) => `#${o.orderNumber ?? o.orderId.slice(-6)}`;

export const monthName = (month: string, locale: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString(locale === "es" ? "es-ES" : "en-US", { month: "long", year: "numeric", timeZone: "UTC" });

/** A moment on the shop's clock, whatever device it is read on. */
export const shopDateTime = (iso: string, locale: string) =>
  new Date(iso).toLocaleString(locale === "es" ? "es-ES" : "en-US", { dateStyle: "medium", timeStyle: "short", timeZone: SHOP_TZ });

/** A change in money, with its direction: «+$50.00», «−$300.00». */
export const signedMoney = (cents: number) => `${cents < 0 ? "−" : "+"}${money(Math.abs(cents))}`;

/** A total that may be below zero. */
export const totalMoney = (cents: number) => (cents < 0 ? `−${money(-cents)}` : money(cents));

/** The labels of what a home still needs: the same limits as the server's. */
export function missingHomeFields(home: { name: string; street1: string; city: string; state: string; zip: string }): string[] {
  return [
    home.name.trim().length < 2 && "form_name",
    home.street1.trim().length < 3 && "form_street",
    home.city.trim().length < 2 && "form_city",
    home.state.trim().length !== 2 && "form_state",
    !/^\d{5}(-\d{4})?$/.test(home.zip.trim()) && "form_zip",
  ].filter((key): key is string => !!key);
}

const whole = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : NaN);

/** null when what is typed is not a set of terms the server would take. */
export function readTerms(base: string, top: string, threshold: string, payDays: string): Terms | null {
  const t = {
    basePct: whole(base), topPct: whole(top),
    thresholdCents: threshold.trim() ? readAmount(threshold) : null,
    payDays: whole(payDays),
  };
  const thresholdOk = !threshold.trim() || (t.thresholdCents !== null && t.thresholdCents > 0);
  return t.basePct <= t.topPct && t.topPct <= 30 && t.payDays <= 365 && thresholdOk ? t : null;
}
