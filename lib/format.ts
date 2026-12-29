import type { Locale } from "@/types/locale";

type AddressLike = {
  line1: string;
  locality: string;
  region: string;
  postal?: string;
};

/**
 * One-line address composed from `SITE.address` (or any address-like value).
 * Example: "1077 Willis Ave, Albertson, NY 11507".
 */
export function formatAddressLine(addr: AddressLike): string {
  const tail = [addr.region, addr.postal].filter(Boolean).join(" ");
  return [addr.line1, addr.locality, tail].filter(Boolean).join(", ");
}

export function formatMoneyCents(cents: number, locale: Locale): string {
  const value = cents / 100;
  const isWhole = cents % 100 === 0;
  const fmt = new Intl.NumberFormat(locale === "es" ? "es-US" : "en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: isWhole ? 0 : 2,
  });
  return fmt.format(value);
}

export function formatPhoneUS(digits: string): string {
  let d = digits.replace(/\D/g, "");
  // Tolerate a leading US country code (e.g. "+1 (516) 484-3456") so callers
  // can pass `SITE.phone` directly without pre-stripping.
  if (d.length === 11 && d.startsWith("1")) d = d.slice(1);
  if (d.length !== 10) return digits;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

/** The 10 digits of a US phone, with or without country code; null when there are fewer. */
export function usPhone10(phone: string | null | undefined): string | null {
  const digits = (phone ?? "").replace(/\D/g, "").slice(-10);
  return digits.length === 10 ? digits : null;
}

/** WhatsApp only finds a US number with its country code; the shop saves most of them as 10 digits. A "+" says the code is already there. */
export function whatsappHref(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits.length === 10 && !phone.trim().startsWith("+") ? `1${digits}` : digits}`;
}

export type DeliveryWindow = {
  date: string;
  slot: "morning" | "midday" | "afternoon" | "evening";
  /** Optional exact requested time, "HH:MM" (24h). When set, shown instead of the slot range. */
  time?: string;
};

const SLOT_HOURS: Record<DeliveryWindow["slot"], { start: number; end: number }> = {
  morning: { start: 9, end: 12 },
  midday: { start: 11, end: 14 },
  afternoon: { start: 13, end: 17 },
  evening: { start: 17, end: 20 },
};

/** Format an "HH:MM" (24h) string as a locale clock time, e.g. "2:30 PM". Returns
 *  null if the string is missing or malformed, so callers can fall back cleanly. */
export function formatClock(time: string | undefined, locale: Locale): string | null {
  if (!time) return null;
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!m) return null;
  return new Intl.DateTimeFormat(locale === "es" ? "es-US" : "en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(2000, 0, 1, Number(m[1]), Number(m[2])));
}

export function formatDeliveryWindow(w: DeliveryWindow, locale: Locale): string {
  const date = new Date(w.date + "T00:00:00");
  const dateStr = new Intl.DateTimeFormat(locale === "es" ? "es-US" : "en-US", {
    month: "short",
    day: "numeric",
  }).format(date);
  const exact = formatClock(w.time, locale);
  if (exact) return `${dateStr} · ${exact}`;
  const range = SLOT_HOURS[w.slot];
  const fmtHour = (h: number) =>
    new Intl.DateTimeFormat(locale === "es" ? "es-US" : "en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(2000, 0, 1, h));
  return `${dateStr} · ${fmtHour(range.start)} – ${fmtHour(range.end)}`;
}
