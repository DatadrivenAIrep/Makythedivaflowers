import "server-only";
import type { Order } from "@/types/order";
import { buildSheetHtml } from "@/lib/print-render-html";
import { getByOrder } from "@/lib/digital-cards";
import { holidayCardUrl } from "@/lib/holiday-card";

// The sheet for a stored order: the digital-card QR when the order has one,
// otherwise the customer's message; and the holiday card's QR in place of the
// logo while the holidays last.
export async function buildOrderSheetHtml(order: Order): Promise<string> {
  const card = getByOrder(order.id);
  const holidayUrl = holidayCardUrl(order);
  return buildSheetHtml(order, {
    ...(card ? { digitalCardUrl: card.shortUrl } : {}),
    ...(holidayUrl ? { holidayCardUrl: holidayUrl } : {}),
  });
}
