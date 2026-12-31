// lib/print-render-html.tsx
import "server-only";
import React from "react";

// Loaded dynamically to bypass Turbopack's "static `react-dom/server`
// import inside an App Router bundle" check. At runtime this resolves to
// the same module — the import just isn't visible to the build-time analyzer.
async function loadRenderToStaticMarkup() {
  const mod = await import("react-dom/server");
  return mod.renderToStaticMarkup;
}
import type { Order } from "@/types/order";
import { getPricedProducts } from "@/lib/product-prices";
import { SITE } from "@/data/site";
import { resolveCartLine } from "@/lib/cart-helpers";
import { baseSizeShort } from "@/lib/variant-measure";
import { formatMoneyCents, formatPhoneUS, formatDeliveryWindow } from "@/lib/format";
import { formatDateTime } from "@/lib/format-datetime";
import { orderBalanceCents } from "@/lib/order-balance";
import { FUNERAL_CARD_BOX, INSIDE_CARD_BOX, fitCardMessage, isLongCardMessage } from "@/lib/card-message-fit";
import { getPrintStyles, getCardBgDataUri, getLogoDataUri, getProductImageDataUri, getQrWebsiteDataUri } from "@/lib/print-styles";
import { qrSvgDataUri } from "@/lib/digital-card-qr";

type Locale = "en" | "es";

const T = {
  en: {
    eyebrow: "Maky · The Diva Flowers",
    order: "Order",
    paid: "Paid",
    deliveryWindow: "Delivery window",
    deliveryTime: "Delivery time",
    total: "Total",
    deliverTo: "Deliver to",
    pickUp: "Pick up at shop",
    items: "Items",
    buyer: "Buyer",
    cardMessage: "Card message",
    internalNotes: "Internal notes",
    subtotal: "Subtotal",
    discount: "Discount",
    delivery: "Delivery",
    tax: "Tax",
    taxExempt: "Tax exempt",
    tip: "Tip",
    giftCard: "Gift card",
    paidAmount: "Paid",
    deposit: "Deposit",
    balanceDue: "Balance due",
    credit: "Credit",
    payment: "Payment",
    methods: {
      cash: "Cash", zelle: "Zelle", "card-terminal": "Card terminal",
      ach: "ACH", stripe: "Stripe", "gift-card": "Gift card", "house-account": "House account",
    },
  },
  es: {
    eyebrow: "Maky · The Diva Flowers",
    order: "Orden",
    paid: "Pagada",
    deliveryWindow: "Ventana de entrega",
    deliveryTime: "Hora de entrega",
    total: "Total",
    deliverTo: "Entrega",
    pickUp: "Recoger en tienda",
    items: "Productos",
    buyer: "Comprador",
    cardMessage: "Mensaje de tarjeta",
    internalNotes: "Notas internas",
    subtotal: "Subtotal",
    discount: "Descuento",
    delivery: "Envío",
    tax: "Tax",
    taxExempt: "Exento de tax",
    tip: "Propina",
    giftCard: "Gift card",
    paidAmount: "Pagado",
    deposit: "Depósito",
    balanceDue: "Saldo pendiente",
    credit: "Saldo a favor",
    payment: "Pago",
    methods: {
      cash: "Efectivo", zelle: "Zelle", "card-terminal": "Terminal",
      ach: "ACH", stripe: "Stripe", "gift-card": "Gift card", "house-account": "A cuenta",
    },
  },
} as const;

/** The sheet is a fixed 11×8.5in with no room to spill, so a long order trades
 *  photo size — and past four lines, the photos themselves — for the money block
 *  and the buyer block staying on the page. Dropping the photo also keeps the
 *  inlined base64 out of the document rather than merely hiding it. */
type Density = "roomy" | "dense" | "no-photos";
function itemsDensity(lineCount: number): Density {
  if (lineCount >= 4) return "no-photos";
  if (lineCount >= 2) return "dense";
  return "roomy";
}

function Worksheet({ order }: { order: Order }) {
  const products = getPricedProducts();
  const locale: Locale = order.locale;
  const t = T[locale];
  const m = (cents: number) => formatMoneyCents(cents, locale);
  const notes = order.internalNotes?.trim();
  const balanceCents = orderBalanceCents(order);
  const density = itemsDensity(order.lines.length);

  return (
    <section className="worksheet">
      {/* Col 1 — meta + delivery info + window */}
      <div className="ws-col meta">
        <div>
          <div className="ws-brand">{t.eyebrow}</div>
          <h1 className="ws-title">{t.order} #{order.orderNumber ?? order.id}</h1>
          {order.funeral ? <span className="ws-funeral">Funeral</span> : null}
          <div className="ws-paid">
            <strong>{t.paid}:</strong> {formatDateTime(order.createdAt, locale)}<br />
            {order.stripePaymentIntentId ? <span style={{ opacity: 0.7 }}>Stripe {order.stripePaymentIntentId}</span> : null}
          </div>
        </div>
        {order.fulfillment.method === "delivery" ? (
          <div className="ws-section accent">
            <span className="pill">{t.deliverTo}</span>
            <p><strong>{order.fulfillment.recipient.name}</strong></p>
            <p>{formatPhoneUS(order.fulfillment.recipient.phone)}</p>
            {/* Inline so an order without a place name prints the same document as before. */}
            {order.fulfillment.address.placeName ? (
              <p style={{ overflowWrap: "anywhere" }}><strong>{order.fulfillment.address.placeName}</strong></p>
            ) : null}
            <p>
              {order.fulfillment.address.street1}
              {order.fulfillment.address.street2 ? `, ${order.fulfillment.address.street2}` : ""}
            </p>
            <p>{order.fulfillment.address.city}, {order.fulfillment.address.state} {order.fulfillment.address.zip}</p>
          </div>
        ) : order.fulfillment.method === "pickup" ? (
          <div className="ws-section accent">
            <span className="pill">{t.pickUp}</span>
            <p><strong>{SITE.brand}</strong></p>
            <p>{SITE.address.line1}</p>
            <p>{SITE.address.locality}, {SITE.address.region} {SITE.address.postal}</p>
            <p>{order.fulfillment.recipient.name} · {formatPhoneUS(order.fulfillment.recipient.phone)}</p>
          </div>
        ) : (
          <div className="ws-section accent">
            <p><strong>{order.fulfillment.recipient.name}</strong></p>
            <p>{formatPhoneUS(order.fulfillment.recipient.phone)}</p>
          </div>
        )}
        {order.fulfillment.method !== "in-store" ? (
          <div className="ws-window">
            {/* An exact requested time is a commitment, a slot is a range —
                label them differently so the driver can tell them apart. */}
            <div className="lbl">{order.fulfillment.window.time ? t.deliveryTime : t.deliveryWindow}</div>
            <div className="val-time">{formatDeliveryWindow(order.fulfillment.window, locale)}</div>
          </div>
        ) : null}
      </div>

      {/* Col 2 — internal notes + card message */}
      <div className="ws-col">
        {/* Column 1 leaves with the driver; this copy of the number stays in the shop. */}
        <div className="ws-shop-order">
          <div className="lbl">{t.order}</div>
          <div className="num">#{order.orderNumber ?? order.id}</div>
          <div className="who">{order.fulfillment.recipient.name}</div>
        </div>
        {notes ? (
          <div className="ws-section notes">
            <div className="ws-section-label">{t.internalNotes}</div>
            <p className="ws-notes-body">{notes}</p>
          </div>
        ) : null}
        {order.fulfillment.cardMessage?.trim() ? (
          <div className="ws-section">
            <div className="ws-section-label">{t.cardMessage}</div>
            <p className={`ws-msg-quote${isLongCardMessage(order.fulfillment.cardMessage) ? " long" : ""}`}>"{order.fulfillment.cardMessage.trim()}"</p>
          </div>
        ) : null}
      </div>

      {/* Col 3 — items + buyer */}
      <div className="ws-col">
        <div className="ws-section-label">{t.items}</div>
        <div className={`ws-items ${density}`}>
          <table>
            <tbody>
              {order.lines.map((line, i) => {
                // Custom (off-catalog) arrangements carry the designer's build
                // notes. resolveCartLine only handles catalog lines, so render
                // custom lines directly — otherwise they'd vanish from the sheet.
                if (line.kind === "custom") {
                  const note = line.designerNotes?.trim();
                  return (
                    <tr key={`custom-${i}`}>
                      <td className="qty">{line.qty}×</td>
                      <td>
                        {line.title}
                        {note ? <div className="ws-designer-note">✎ {note}</div> : null}
                      </td>
                      <td className="price">{m(line.priceCents * line.qty)}</td>
                    </tr>
                  );
                }
                const r = resolveCartLine(line, products);
                if (!r) return null;
                const thumb = density === "no-photos" ? null : getProductImageDataUri(r.product.images[0]?.src);
                const base = baseSizeShort(r.product, r.variant);
                return (
                  <tr key={`${line.productId}-${line.variantId}-${i}`}>
                    <td className="qty">{r.line.qty}×</td>
                    <td>
                      {thumb ? <img className="item-thumb" src={thumb} alt="" /> : null}
                      {r.product.title[locale]} <span style={{ color: "var(--mute-600)" }}>{`— ${r.variant.label[locale]}${base ? ` · base ${base}` : ""}`}</span>
                      {r.addOns.length > 0 ? (
                        <div className="addon">+ {r.addOns.map((a) => a.label[locale]).join(", ")}</div>
                      ) : null}
                    </td>
                    <td className="price">{m(r.lineTotalCents)}</td>
                  </tr>
                );
              })}
              <tr className="totline first">
                <td></td>
                <td>{t.subtotal}</td>
                <td className="price">{m(order.totals.subtotalCents)}</td>
              </tr>
              {order.totals.discountCents > 0 ? (
                <tr className="totline neg">
                  <td></td>
                  <td>{t.discount}{(order.promoCode ?? order.loyaltyRewardLabel) ? ` · ${order.promoCode ?? order.loyaltyRewardLabel}` : ""}</td>
                  <td className="price">−{m(order.totals.discountCents)}</td>
                </tr>
              ) : null}
              {order.fulfillment.method === "delivery" ? (
                <tr className="totline">
                  <td></td>
                  <td>{t.delivery}</td>
                  <td className="price">{m(order.totals.deliveryCents)}</td>
                </tr>
              ) : null}
              <tr className="totline">
                <td></td>
                <td>{order.taxExempt ? `${t.taxExempt} · #${order.taxExempt.cert}` : t.tax}</td>
                <td className="price">{m(order.totals.taxCents)}</td>
              </tr>
              {order.totals.tipCents > 0 ? (
                <tr className="totline">
                  <td></td>
                  <td>{t.tip}</td>
                  <td className="price">{m(order.totals.tipCents)}</td>
                </tr>
              ) : null}
              <tr className="grand-total">
                <td></td>
                <td>{t.total}</td>
                <td className="price">{m(order.totals.totalCents)}</td>
              </tr>
              {/* Below the total: how the money actually came in. A gift card
                  is a payment, not a discount — the total never subtracts it. */}
              {order.giftCardCents && order.giftCardCents > 0 ? (
                <tr className="totline neg">
                  <td></td>
                  <td>{t.giftCard}</td>
                  <td className="price">−{m(order.giftCardCents)}</td>
                </tr>
              ) : null}
              {balanceCents !== 0 ? (
                <>
                  <tr className="totline">
                    <td></td>
                    <td>{order.paymentStatus === "pending" ? t.deposit : t.paidAmount}</td>
                    <td className="price">{m(order.amountPaidCents ?? 0)}</td>
                  </tr>
                  <tr className="totline balance">
                    <td></td>
                    <td>{balanceCents > 0 ? t.balanceDue : t.credit}</td>
                    <td className="price">{m(Math.abs(balanceCents))}</td>
                  </tr>
                </>
              ) : null}
              {order.paymentMethod ? (
                <tr className="totline method">
                  <td></td>
                  <td>{t.payment}</td>
                  <td className="price">{t.methods[order.paymentMethod]}</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <div className="ws-buyer">
          <strong>{t.buyer}</strong><br />
          {order.contact.name ? <>{order.contact.name}<br /></> : null}
          {order.contact.email ? <>{order.contact.email}<br /></> : null}
          {formatPhoneUS(order.contact.phone)}
        </div>
      </div>
    </section>
  );
}


function CoverRecipient({ order }: { order: Order }) {
  const f = order.fulfillment;
  const phone = formatPhoneUS(f.recipient.phone);
  // The card is cut off the sheet and travels with the flowers, so it carries
  // the order number too — a stack of cards is otherwise unidentifiable.
  const head = (
    <div className="cr-head">
      <div className="cr-name">{f.recipient.name}</div>
      <div className="cr-order">#{order.orderNumber ?? order.id}</div>
    </div>
  );
  if (f.method === "delivery") {
    const a = f.address;
    return (
      <div className="cover-recipient">
        {head}
        {/* Smaller than the address: two lines of it must not push the brand onto the QR code. */}
        {a.placeName ? (
          <div className="cr-line" style={{ overflowWrap: "anywhere", fontSize: "9pt", lineHeight: 1.25, fontWeight: 600, color: "var(--ink)" }}>{a.placeName}</div>
        ) : null}
        <div className="cr-line">
          {a.street1}{a.street2 ? `, ${a.street2}` : ""}
        </div>
        <div className="cr-line">{a.city}, {a.state} {a.zip}</div>
        <div className="cr-line">{phone}</div>
      </div>
    );
  }
  // pickup / in-store: no delivery address — recipient name + phone only.
  return (
    <div className="cover-recipient">
      {head}
      <div className="cr-line">{phone}</div>
    </div>
  );
}

function BrandCoverPanel({ order, qrUri }: { order: Order; qrUri: string }) {
  return (
    <div className="card-panel brand-cover">
      <div className="qr-chip">
        <img className="qr-img" src={qrUri} alt="Escanea para visitar makythedivaflowers.com" />
      </div>
      <div className="card-brand">
        <div className="name">maky</div>
        <div className="tag">the diva flowers</div>
      </div>
      <CoverRecipient order={order} />
    </div>
  );
}

type MessagePanelProps = {
  message: string | undefined;
  digitalQrUri?: string;
  locale: Order["locale"];
};

// With a digital card the inside panel carries its QR instead of the written
// message: the card itself is the message. It says whose it is, because the
// sheet can carry Maky's own holiday QR right next to it.
function MessageBody({
  message,
  digitalQrUri,
  locale,
  funeral,
}: MessagePanelProps & { funeral?: boolean }) {
  if (digitalQrUri) {
    const en = locale === "en";
    // Never the buyer's name: some flowers are sent anonymously.
    const from = en ? "A message from the one who sent your flowers" : "Un mensaje de quien te regala estas flores";
    const scanLine = funeral
      ? (en ? "Scan to open the card" : "Escanea para abrir la tarjeta")
      : (en ? "Scan to open it" : "Escanea para abrirlo");
    return (
      <>
        {funeral ? null : <div className="msg-qr-from">{from}</div>}
        <div className="msg-qr">
          <img className="msg-qr-img" src={digitalQrUri} alt={scanLine} />
        </div>
        <div className="msg-qr-caption">{scanLine}</div>
      </>
    );
  }
  const trimmed = message?.trim();
  if (!trimmed) return null;
  // The largest size that keeps the whole message on the card (up to 500 chars).
  const fit = fitCardMessage(trimmed, funeral ? FUNERAL_CARD_BOX : INSIDE_CARD_BOX);
  return (
    <div className="text" style={{ fontSize: `${fit.fontPt}pt`, lineHeight: fit.lineHeight }}>
      "{fit.text}"
    </div>
  );
}

function InsideMessagePanel(props: MessagePanelProps) {
  // Small type needs the room the ornaments' spacing takes.
  const trimmed = props.digitalQrUri ? "" : props.message?.trim();
  const tight = trimmed ? fitCardMessage(trimmed, INSIDE_CARD_BOX).fontPt <= 12 : false;
  return (
    <div className={`card-panel inside-msg${tight ? " tight" : ""}`}>
      <div className="orn-top">❀</div>
      <MessageBody {...props} />
      <div className="orn-bot">❀</div>
    </div>
  );
}

// Funeral homes keep only this card and discard the other two, so for a funeral
// the message sits over the Maky logo and the card carries how to reach the shop.
function FuneralMessagePanel({ logoUri, ...props }: MessagePanelProps & { logoUri: string }) {
  return (
    <div className="card-panel inside-msg funeral">
      <img className="fn-watermark" src={logoUri} alt="" />
      <div className="fn-body">
        <MessageBody {...props} funeral />
      </div>
      <div className="fn-contact">
        <span className="fn-site">{new URL(SITE.url).host}</span>
        <span className="fn-phone">{SITE.phoneDisplay}</span>
      </div>
    </div>
  );
}

// During the holidays the QR of Maky's greeting card takes the logo's place.
function LogoPanel({ logoUri, holidayQrUri, locale }: { logoUri: string; holidayQrUri?: string; locale: Locale }) {
  const en = locale === "en";
  return (
    <div className="card-panel logo-panel">
      {holidayQrUri ? (
        <>
          <div className="holiday-title">{en ? "Happy Holidays from Maky" : "Maky te desea felices fiestas"}</div>
          <div className="logo-frame holiday">
            <img className="holiday-qr" src={holidayQrUri} alt="" />
          </div>
          <div className="holiday-scan">{en ? "Scan to open the card" : "Escanea para abrir la tarjeta"}</div>
        </>
      ) : (
        <div className="logo-frame">
          <img className="logo-img" src={logoUri} alt="Maky the Diva Flowers" />
        </div>
      )}
      <div className="socials">
        <div className="handle">@Makythediva</div>
        <div className="icons">
          <svg className="ic" viewBox="0 0 24 24" aria-label="Instagram">
            <rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="17.5" cy="6.5" r="1" fill="currentColor" />
          </svg>
          <svg className="ic" viewBox="0 0 24 24" aria-label="TikTok">
            <path
              d="M16.5 3h-2.6v12.4a2.5 2.5 0 1 1-2.5-2.5c.3 0 .5 0 .8.1V10.3a5.6 5.6 0 0 0-.8-.1 5.2 5.2 0 1 0 5.2 5.2V8.6a6.6 6.6 0 0 0 4 1.4V7.4a3.9 3.9 0 0 1-2.4-.9A3.9 3.9 0 0 1 16.5 3z"
              fill="currentColor"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}

type QrUris = { websiteQrUri: string; digitalQrUri?: string; holidayQrUri?: string };

function CardRow({ order, logoUri, websiteQrUri, digitalQrUri, holidayQrUri }: { order: Order; logoUri: string } & QrUris) {
  // Card 1: brand cover + recipient + website QR · Card 2: logo (or the holiday card's QR) · Card 3: message (or the digital card's QR).
  const message = { message: order.fulfillment.cardMessage, digitalQrUri, locale: order.locale };
  return (
    <section className="card-row">
      <BrandCoverPanel order={order} qrUri={websiteQrUri} />
      <LogoPanel logoUri={logoUri} holidayQrUri={holidayQrUri} locale={order.locale} />
      {order.funeral ? <FuneralMessagePanel logoUri={logoUri} {...message} /> : <InsideMessagePanel {...message} />}
    </section>
  );
}

function Sheet({ order, logoUri, ...qrs }: { order: Order; logoUri: string } & QrUris) {
  return (
    <div className="sheet">
      <Worksheet order={order} />
      <CardRow order={order} logoUri={logoUri} {...qrs} />
    </div>
  );
}

function htmlDocument(body: string, locale: Locale): string {
  return `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<style>${getPrintStyles()}
:root { --card-bg: url(${getCardBgDataUri()}); }
@page { size: 11in 8.5in; margin: 0; }
</style>
</head>
<body>${body}</body>
</html>`;
}

export type SheetOptions = { digitalCardUrl?: string; holidayCardUrl?: string };

// Stays DB-free so it can render any Order. lib/print-sheet.ts looks up the
// order's digital card and passes its short URL here, and decides whether the
// holiday card goes on the sheet.
export async function buildSheetHtml(order: Order, opts: SheetOptions = {}): Promise<string> {
  const renderToStaticMarkup = await loadRenderToStaticMarkup();
  const logoUri = getLogoDataUri();
  const websiteQrUri = getQrWebsiteDataUri();
  const digitalQrUri = opts.digitalCardUrl ? await qrSvgDataUri(opts.digitalCardUrl) : undefined;
  const holidayQrUri = opts.holidayCardUrl ? await qrSvgDataUri(opts.holidayCardUrl) : undefined;
  return htmlDocument(
    renderToStaticMarkup(
      <Sheet order={order} logoUri={logoUri} websiteQrUri={websiteQrUri} digitalQrUri={digitalQrUri} holidayQrUri={holidayQrUri} />,
    ),
    order.locale,
  );
}
