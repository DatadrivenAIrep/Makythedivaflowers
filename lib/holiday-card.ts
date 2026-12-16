import "server-only";
import type { Order } from "@/types/order";
import { isCondolenceOrder } from "@/lib/condolence-order";
import { shopDateStr } from "@/lib/tv-slots";

/**
 * Maky's holiday greeting: while it runs, the middle card of the printed sheet
 * carries its QR instead of the logo. Both days are included (New York dates);
 * outside them the logo comes back by itself. The card has its own ES/EN switch.
 */
export const HOLIDAY_CARD = {
  url: "https://tarjetas.makythedivaflowers.com/i/felices-fiestas",
  from: "2026-12-15",
  until: "2026-12-31",
} as const;

/**
 * The day that counts is the one the flowers arrive, not the day the sheet is
 * printed: an order taken in December for January carries the logo.
 */
export function holidayCardUrl(order: Order): string | null {
  const f = order.fulfillment;
  const day = f.method === "in-store" ? shopDateStr(new Date(order.createdAt)) : f.window.date;
  if (day < HOLIDAY_CARD.from || day > HOLIDAY_CARD.until) return null;
  return isCondolenceOrder(order) ? null : HOLIDAY_CARD.url;
}
