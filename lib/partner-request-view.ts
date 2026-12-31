// What the portal shows of a request: only what the home itself chose or typed.
// The order id, the request's own id and Stripe's never leave from here.
import "server-only";
import { PRODUCTS } from "@/data/products";
import { SMALLER_SYMPATHY_SLUGS, SYMPATHY_PRODUCT_SLUGS } from "@/data/sympathy-pieces";
import { personName } from "@/lib/partner-people";
import { requestUrl, sendState, type SendState } from "@/lib/partner-request-sms";
import { listRequests, type PartnerRequest, type RequestState } from "@/lib/partner-requests";
import { applyImageOverrides, getAllImageOverrides } from "@/lib/product-images";
import { applyPriceOverrides, getAllPriceOverrides } from "@/lib/product-prices";
import type { RequestLine } from "@/schemas/partner-request";
import type { Address } from "@/types/address";
import type { Localized } from "@/types/product";

export type PortalRequest = {
  code: string; titles: { en: string; es: string; qty: number }[]; totalCents: number;
  recipientName: string; dueDate: string; dueTime: string;
  payerName: string; payerPhone: string;
  state: RequestState; send: SendState;
  /** Null once it can no longer be paid. */
  payUrl: string | null;
  sentAt: string; sentBy: string;
  /** Fills a new one; the date and time are chosen again. */
  repeat: {
    lines: RequestLine[]; recipientName: string; address: Address; cardMessage: string;
    payerLocale: "en" | "es"; payerName: string; payerPhone: string;
  };
};

export type CatalogItem = {
  productId: string; name: Localized; image: string;
  variants: { id: string; label: Localized; priceCents: number }[];
};

export function portalRequest(r: PartnerRequest, send: SendState = sendState(r.id)): PortalRequest {
  const { recipient, address, window, cardMessage = "" } = r.fulfillment;
  const payer = { payerName: r.payer.name, payerPhone: r.payer.phone };
  return {
    code: r.code,
    titles: r.titles.map(({ en, es, qty }) => ({ en, es, qty })),
    totalCents: r.totals.totalCents,
    recipientName: recipient.name, dueDate: window.date, dueTime: window.time ?? "",
    ...payer,
    state: r.state, send,
    // Past the delivery time it reads "expired".
    payUrl: r.state === "waiting" ? requestUrl(r.code) : null,
    sentAt: r.createdAt, sentBy: personName(r.personId),
    repeat: {
      lines: r.lines.flatMap((l) =>
        l.kind === "catalog" ? [{ productId: l.productId, variantId: l.variantId, qty: l.qty }] : []),
      recipientName: recipient.name, address, cardMessage, payerLocale: r.payer.locale, ...payer,
    },
  };
}

/** The paid ones are already among the home's orders. */
export function portalRequests(homeId: string): PortalRequest[] {
  return listRequests(homeId).filter((r) => r.state !== "paid").map((r) => portalRequest(r));
}

/** The pieces a director can choose, at today's prices and photos: the ones priceRequest accepts. */
export function portalCatalog(): CatalogItem[] {
  const products = applyImageOverrides(applyPriceOverrides(PRODUCTS, getAllPriceOverrides()), getAllImageOverrides());
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  const slugs = new Set<string>([...SYMPATHY_PRODUCT_SLUGS, ...SMALLER_SYMPATHY_SLUGS]);
  return [...slugs].flatMap((slug): CatalogItem[] => {
    const p = bySlug.get(slug);
    if (!p?.active || p.quoteOnly) return [];
    const variants = p.variants
      .filter((v) => v.priceCents > 0)
      .map(({ id, label, priceCents }) => ({ id, label, priceCents }));
    return variants.length > 0 ? [{ productId: p.id, name: p.title, image: p.images[0]?.src ?? "", variants }] : [];
  });
}
