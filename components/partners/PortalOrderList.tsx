"use client";
import { useState } from "react";
import { PortalOrderRow } from "@/components/partners/PortalOrderRow";
import { PortalPhoto, type OpenPhoto } from "@/components/partners/PortalPhoto";
import type { PortalOrder } from "@/lib/partner-portal-view";
import type { Locale } from "@/types/locale";

/**
 * React keys that follow each order. `order.key` is its place, so a new order
 * on top would hand every row, and the focus in it, to its neighbour.
 */
function rowKeys(orders: PortalOrder[]): string[] {
  const seen = new Map<string, number>();
  return orders.map((o) => {
    const own = o.number !== null ? `#${o.number}` : [o.placedOn, o.dueDate, o.title.en, o.recipientName, o.baseCents].join("|");
    const times = (seen.get(own) ?? 0) + 1;
    seen.set(own, times);
    return `${own}|${times}`;
  });
}

type Props = {
  locale: Locale;
  slug: string;
  orders: PortalOrder[];
  /** In place of the rows. Drawn here, so that an open photo outlives a list that empties. */
  empty: React.ReactNode;
  headingRef: React.RefObject<HTMLElement | null>;
};

export function PortalOrderList({ locale, slug, orders, empty, headingRef }: Props) {
  const [photo, setPhoto] = useState<OpenPhoto | null>(null);
  const keys = rowKeys(orders);
  return (
    <>
      {orders.length > 0 ? (
        <ul className="border-t border-ink/10">
          {orders.map((order, i) => (
            <PortalOrderRow key={keys[i]} locale={locale} slug={slug} order={order} onPhoto={setPhoto} />
          ))}
        </ul>
      ) : (
        empty
      )}
      <PortalPhoto locale={locale} photo={photo} onClose={() => setPhoto(null)} fallbackRef={headingRef} />
    </>
  );
}
