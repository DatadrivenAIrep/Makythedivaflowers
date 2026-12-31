// lib/order-notifications.ts
import "server-only";
import { Resend } from "resend";
import type { Order } from "@/types/order";
import { getPricedProducts } from "@/lib/product-prices";
import { SITE } from "@/data/site";
import { resolveCartLine } from "@/lib/cart-helpers";
import { formatMoneyCents, formatPhoneUS, formatDeliveryWindow } from "@/lib/format";

const COLORS = {
  ink: "#0E0D0C",
  inkSoft: "rgba(14, 13, 12, 0.72)",
  inkMute: "rgba(14, 13, 12, 0.55)",
  rouge: "#B8345E",
  bone: "#FAF6F0",
  rule: "rgba(14, 13, 12, 0.10)",
};

const FONT_STACKS = {
  display: `Georgia, "Times New Roman", "Iowan Old Style", serif`,
  body: `-apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif`,
  mono: `"SF Mono", Menlo, Consolas, monospace`,
};

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

let resendClient: Resend | null = null;

function getResend(): Resend | null {
  if (resendClient) return resendClient;
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  resendClient = new Resend(key);
  return resendClient;
}

type EmailItem = {
  title: string; variant?: string; addOns: string[]; qty: number; cents: number; image?: string;
};

function emailItems(order: Order): EmailItem[] {
  const products = getPricedProducts();
  return order.lines.flatMap((line): EmailItem[] => {
    if (line.kind === "custom") {
      return [{ title: line.title, addOns: [], qty: line.qty, cents: line.priceCents * line.qty }];
    }
    const r = resolveCartLine(line, products);
    if (!r) return [];
    return [{
      title: r.product.title.en,
      variant: r.variant.label.en,
      addOns: r.addOns.map((a) => a.label.en),
      qty: line.qty,
      cents: r.lineTotalCents,
      image: r.product.images?.[0]?.src,
    }];
  });
}

export function __buildBody(order: Order): string {
  const lines: string[] = [];
  const m = (cents: number) => formatMoneyCents(cents, "en");
  const orderLabel = order.orderNumber ? `#${order.orderNumber} · ${order.id}` : order.id;

  lines.push(`ORDER ${orderLabel} · paid ${order.createdAt}`);
  lines.push(
    `Total: ${m(order.totals.totalCents)} (subtotal ${m(order.totals.subtotalCents)} + delivery ${m(order.totals.deliveryCents)} + tax ${m(order.totals.taxCents)})`,
  );
  lines.push("");

  const f = order.fulfillment;
  if (f.method === "pickup") {
    lines.push("PICK UP AT SHOP");
    lines.push(`${SITE.brand} · ${SITE.address.line1}, ${SITE.address.locality}, ${SITE.address.region} ${SITE.address.postal}`);
    lines.push(`${f.recipient.name} · ${formatPhoneUS(f.recipient.phone)}`);
    lines.push(formatDeliveryWindow(f.window, "en"));
  } else if (f.method === "delivery") {
    lines.push("DELIVER TO");
    lines.push(`${f.recipient.name} · ${formatPhoneUS(f.recipient.phone)}`);
    const addr = f.address;
    if (addr.placeName) lines.push(addr.placeName);
    lines.push(addr.street1 + (addr.street2 ? `, ${addr.street2}` : ""));
    lines.push(`${addr.city}, ${addr.state} ${addr.zip}`);
    lines.push(formatDeliveryWindow(f.window, "en"));
  } else {
    lines.push("IN STORE");
    lines.push(`${f.recipient.name} · ${formatPhoneUS(f.recipient.phone)}`);
  }
  lines.push("");

  lines.push("CARD MESSAGE");
  lines.push(f.cardMessage?.trim() ? `"${f.cardMessage.trim()}"` : "—");
  lines.push("");

  lines.push("ITEMS");
  for (const item of emailItems(order)) {
    lines.push(`${item.qty}× ${item.title}${item.variant ? ` — ${item.variant}` : ""} — ${m(item.cents)}`);
    if (item.addOns.length > 0) lines.push(`   Add-ons: ${item.addOns.join(", ")}`);
  }
  lines.push("");

  if (order.giftCardCents && order.giftCardCents > 0) {
    lines.push(`Gift card: -$${(order.giftCardCents / 100).toFixed(2)}`);
  }

  lines.push("BUYER CONTACT");
  lines.push([order.contact.email, formatPhoneUS(order.contact.phone)].filter(Boolean).join(" · "));

  if (order.stripePaymentIntentId) {
    lines.push("");
    lines.push(`Stripe: ${order.stripePaymentIntentId}`);
    lines.push(`https://dashboard.stripe.com/payments/${order.stripePaymentIntentId}`);
  }

  return lines.join("\n");
}

export async function notifyOrderPaid(order: Order): Promise<void> {
  const resend = getResend();
  const to = process.env.ORDER_NOTIFICATIONS_TO;
  const from = process.env.ORDER_NOTIFICATIONS_FROM;

  if (!resend || !to || !from) {
    console.warn(
      "[order-notifications] missing config (RESEND_API_KEY / ORDER_NOTIFICATIONS_TO / ORDER_NOTIFICATIONS_FROM); skipping email",
    );
    return;
  }

  const subject = `New order ${order.orderNumber ? `#${order.orderNumber}` : order.id} — ${formatMoneyCents(order.totals.totalCents, "en")}`;
  const text = __buildBody(order);
  const html = __buildHtml(order);

  try {
    const result = await resend.emails.send({ from, to, subject, text, html });
    if (result.error) {
      console.error("[order-notifications] resend returned error", result.error);
    }
  } catch (e) {
    console.error("[order-notifications] resend.emails.send threw", e);
  }
}

export function __buildHtml(order: Order): string {
  const m = (cents: number) => formatMoneyCents(cents, "en");
  const totalLabel = m(order.totals.totalCents);
  const orderLabel = order.orderNumber ? `#${order.orderNumber}` : order.id;
  const createdAt = new Date(order.createdAt).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

  // Absolute URL prefix so product images render in email clients.
  const abs = (relPath: string) =>
    `${SITE.url.replace(/\/$/, "")}${relPath.startsWith("/") ? relPath : `/${relPath}`}`;

  const of_ = order.fulfillment;
  const fulfillment =
    of_.method === "pickup"
      ? {
          label: "Pick up at shop",
          accent: "#1F6E3D",
          bg: "#EAF3EC",
          rows: [
            `<strong>${escapeHtml(SITE.brand)}</strong>`,
            `${escapeHtml(SITE.address.line1)}<br/>${escapeHtml(SITE.address.locality)}, ${escapeHtml(SITE.address.region)} ${escapeHtml(SITE.address.postal)}`,
            `Picked up by <strong>${escapeHtml(of_.recipient.name)}</strong> · ${escapeHtml(formatPhoneUS(of_.recipient.phone))}`,
          ],
          window: formatDeliveryWindow(of_.window, "en"),
        }
      : of_.method === "delivery"
      ? (() => {
          const addr = of_.address;
          const addrLine = addr.street1 + (addr.street2 ? `, ${addr.street2}` : "");
          return {
            label: "Deliver to",
            accent: COLORS.rouge,
            bg: "#FCEEF2",
            rows: [
              `<strong>${escapeHtml(of_.recipient.name)}</strong> · ${escapeHtml(formatPhoneUS(of_.recipient.phone))}`,
              `${addr.placeName ? `${escapeHtml(addr.placeName)}<br/>` : ""}${escapeHtml(addrLine)}<br/>${escapeHtml(addr.city)}, ${escapeHtml(addr.state)} ${escapeHtml(addr.zip)}`,
            ],
            window: formatDeliveryWindow(of_.window, "en"),
          };
        })()
      : {
          label: "In store",
          accent: "#1F6E3D",
          bg: "#EAF3EC",
          rows: [
            `<strong>${escapeHtml(of_.recipient.name)}</strong> · ${escapeHtml(formatPhoneUS(of_.recipient.phone))}`,
          ],
          window: "",
        };

  const items = emailItems(order);
  const hero = items[0];
  const heroImgUrl = hero?.image ? abs(hero.image) : null;
  const itemsHtml = items
    .map((item) => {
      const imgUrl = item.image ? abs(item.image) : null;
      const addOnsLine =
        item.addOns.length > 0
          ? `<div style="font-size:13px;color:${COLORS.inkMute};margin-top:6px;line-height:1.4;">+ ${escapeHtml(item.addOns.join(", "))}</div>`
          : "";
      const thumb = imgUrl
        ? `<img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(item.title)}" width="92" height="92" style="width:92px;height:92px;object-fit:cover;display:block;border-radius:6px;background:${COLORS.bone};" />`
        : `<div style="width:92px;height:92px;background:${COLORS.bone};border-radius:6px;"></div>`;
      return `
        <tr>
          <td style="padding:14px 0;border-bottom:1px solid ${COLORS.rule};vertical-align:top;width:108px;">
            ${thumb}
          </td>
          <td style="padding:14px 0 14px 16px;border-bottom:1px solid ${COLORS.rule};vertical-align:top;">
            <div style="font-size:16px;color:${COLORS.ink};line-height:1.35;font-weight:600;">
              ${escapeHtml(item.title)}
            </div>
            <div style="font-size:13px;color:${COLORS.inkSoft};margin-top:2px;letter-spacing:0.01em;">
              ${item.variant ? `${escapeHtml(item.variant)} &nbsp;·&nbsp; ` : ""}<strong style="color:${COLORS.ink};">${item.qty}×</strong>
            </div>
            ${addOnsLine}
          </td>
          <td style="padding:14px 0;border-bottom:1px solid ${COLORS.rule};text-align:right;vertical-align:top;font-size:15px;color:${COLORS.ink};white-space:nowrap;font-weight:600;">
            ${m(item.cents)}
          </td>
        </tr>`;
    })
    .join("");

  const cardMessageHtml = order.fulfillment.cardMessage?.trim()
    ? `
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:${COLORS.bone};border-radius:8px;">
        <tr>
          <td style="padding:24px 26px;text-align:center;">
            <div style="font-family:${FONT_STACKS.display};font-size:22px;color:${COLORS.rouge};line-height:1;margin-bottom:12px;">❀</div>
            <div style="font-family:${FONT_STACKS.display};font-style:italic;font-size:17px;line-height:1.5;color:${COLORS.ink};max-width:380px;margin:0 auto;">
              ${escapeHtml(order.fulfillment.cardMessage!.trim())}
            </div>
            <div style="font-family:${FONT_STACKS.display};font-size:22px;color:${COLORS.rouge};line-height:1;margin-top:12px;">❀</div>
          </td>
        </tr>
      </table>`
    : `<div style="font-size:14px;color:${COLORS.inkMute};font-style:italic;">No card message</div>`;

  const stripeBtn = order.stripePaymentIntentId
    ? `
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 0 0;">
        <tr>
          <td style="background:${COLORS.ink};border-radius:24px;padding:0;">
            <a href="https://dashboard.stripe.com/payments/${escapeHtml(order.stripePaymentIntentId)}"
               style="display:inline-block;padding:11px 22px;color:#fff;text-decoration:none;font-family:${FONT_STACKS.body};font-size:13px;font-weight:600;letter-spacing:0.01em;">
              View payment in Stripe →
            </a>
          </td>
        </tr>
      </table>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>New order — ${escapeHtml(totalLabel)}</title>
</head>
<body style="margin:0;padding:0;background:#f3efe7;font-family:${FONT_STACKS.body};color:${COLORS.ink};">
  <div style="display:none;visibility:hidden;mso-hide:all;max-height:0;max-width:0;overflow:hidden;font-size:1px;line-height:1px;color:#f3efe7;">
    New order ${escapeHtml(orderLabel)} · ${escapeHtml(totalLabel)} · ${escapeHtml(fulfillment.label)} · ${escapeHtml(fulfillment.window)}
  </div>
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#f3efe7;">
    <tr><td align="center" style="padding:32px 16px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:600px;background:#ffffff;border-radius:10px;overflow:hidden;">

        <!-- Brand bar -->
        <tr><td style="background:${COLORS.ink};padding:18px 32px;border-bottom:3px solid ${COLORS.rouge};">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
            <tr>
              <td style="font-family:${FONT_STACKS.display};font-size:26px;font-weight:600;color:${COLORS.bone};letter-spacing:-0.01em;line-height:1;">
                maky
              </td>
              <td align="right" style="font-family:${FONT_STACKS.mono};font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:${COLORS.bone};opacity:0.7;">
                The Diva Flowers
              </td>
            </tr>
          </table>
        </td></tr>

        <!-- Hero with product image -->
        <tr><td style="padding:0;">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
            <tr>
              <td style="padding:32px 0 32px 32px;vertical-align:middle;width:60%;">
                <div style="font-family:${FONT_STACKS.mono};font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:${COLORS.rouge};margin-bottom:8px;font-weight:600;">
                  ${items.length > 1 ? `New paid order · ${items.length} items` : "New paid order"}
                </div>
                <h1 style="margin:0;font-family:${FONT_STACKS.display};font-size:38px;line-height:1.0;color:${COLORS.ink};font-weight:600;letter-spacing:-0.02em;">
                  ${escapeHtml(totalLabel)}
                </h1>
                <div style="font-family:${FONT_STACKS.mono};font-size:11px;color:${COLORS.inkMute};letter-spacing:0.04em;margin-top:10px;line-height:1.5;">
                  <span style="font-size:15px;color:${COLORS.ink};font-weight:700;">${escapeHtml(orderLabel)}</span><br/>${escapeHtml(order.id)}<br/>paid ${escapeHtml(createdAt)}
                </div>
              </td>
              <td style="padding:24px 32px 24px 0;vertical-align:middle;text-align:right;width:40%;">
                ${heroImgUrl
                  ? `<img src="${escapeHtml(heroImgUrl)}" alt="${escapeHtml(hero.title)}" width="160" height="160" style="width:160px;height:160px;object-fit:cover;display:inline-block;border-radius:10px;background:${COLORS.bone};box-shadow:0 6px 18px rgba(0,0,0,0.12);" />`
                  : ""}
              </td>
            </tr>
          </table>
        </td></tr>

        <!-- Fulfillment block (colored band) -->
        <tr><td style="padding:8px 32px 0 32px;">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:${fulfillment.bg};border-radius:8px;">
            <tr>
              <td style="padding:18px 22px;">
                <div style="font-family:${FONT_STACKS.mono};font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:${fulfillment.accent};margin-bottom:8px;font-weight:700;">
                  ${escapeHtml(fulfillment.label)}
                </div>
                <div style="font-size:15px;color:${COLORS.ink};line-height:1.55;">
                  ${fulfillment.rows.join('<div style="height:4px;"></div>')}
                </div>
                ${fulfillment.window
                  ? `<div style="margin-top:14px;padding-top:12px;border-top:1px dashed ${fulfillment.accent}55;">
                  <div style="font-family:${FONT_STACKS.mono};font-size:9px;letter-spacing:0.22em;text-transform:uppercase;color:${fulfillment.accent};opacity:0.85;margin-bottom:4px;">
                    Window
                  </div>
                  <div style="font-family:${FONT_STACKS.display};font-size:18px;font-weight:600;color:${COLORS.ink};line-height:1.2;">
                    ${escapeHtml(fulfillment.window)}
                  </div>
                </div>`
                  : ""}
              </td>
            </tr>
          </table>
        </td></tr>

        <!-- Card message -->
        <tr><td style="padding:24px 32px 0 32px;">
          <div style="font-family:${FONT_STACKS.mono};font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:${COLORS.inkMute};margin-bottom:10px;">
            Card message
          </div>
          ${cardMessageHtml}
        </td></tr>

        <!-- Items -->
        <tr><td style="padding:24px 32px 0 32px;">
          <div style="font-family:${FONT_STACKS.mono};font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:${COLORS.inkMute};margin-bottom:6px;">
            Items
          </div>
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
            ${itemsHtml}
          </table>
        </td></tr>

        <!-- Totals -->
        <tr><td style="padding:14px 32px 24px 32px;">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
            <tr>
              <td style="padding:5px 0;font-size:14px;color:${COLORS.inkSoft};">Subtotal</td>
              <td style="padding:5px 0;font-size:14px;color:${COLORS.ink};text-align:right;">${m(order.totals.subtotalCents)}</td>
            </tr>
            <tr>
              <td style="padding:5px 0;font-size:14px;color:${COLORS.inkSoft};">Delivery</td>
              <td style="padding:5px 0;font-size:14px;color:${COLORS.ink};text-align:right;">${m(order.totals.deliveryCents)}</td>
            </tr>
            <tr>
              <td style="padding:5px 0;font-size:14px;color:${COLORS.inkSoft};">Tax</td>
              <td style="padding:5px 0;font-size:14px;color:${COLORS.ink};text-align:right;">${m(order.totals.taxCents)}</td>
            </tr>
            ${order.giftCardCents && order.giftCardCents > 0
              ? `<tr>
              <td style="padding:5px 0;font-size:14px;color:${COLORS.inkSoft};">Gift card</td>
              <td style="padding:5px 0;font-size:14px;color:${COLORS.ink};text-align:right;">-$${(order.giftCardCents / 100).toFixed(2)}</td>
            </tr>`
              : ""}
            <tr>
              <td style="padding:12px 0 0 0;border-top:2px solid ${COLORS.ink};font-size:17px;color:${COLORS.ink};font-weight:700;">Total</td>
              <td style="padding:12px 0 0 0;border-top:2px solid ${COLORS.ink};font-size:17px;color:${COLORS.ink};font-weight:700;text-align:right;">${m(order.totals.totalCents)}</td>
            </tr>
          </table>
        </td></tr>

        <!-- Buyer + Stripe action -->
        <tr><td style="padding:0 32px 32px 32px;">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
            <tr>
              <td style="vertical-align:top;">
                <div style="font-family:${FONT_STACKS.mono};font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:${COLORS.inkMute};margin-bottom:6px;">
                  Buyer contact
                </div>
                <div style="font-size:14px;color:${COLORS.ink};line-height:1.5;">
                  ${order.contact.email ? `<a href="mailto:${escapeHtml(order.contact.email)}" style="color:${COLORS.ink};text-decoration:none;">${escapeHtml(order.contact.email)}</a><br/>` : ""}
                  <a href="tel:${escapeHtml(order.contact.phone)}" style="color:${COLORS.ink};text-decoration:none;">${escapeHtml(formatPhoneUS(order.contact.phone))}</a>
                </div>
              </td>
              <td align="right" style="vertical-align:top;">${stripeBtn}</td>
            </tr>
          </table>
        </td></tr>
      </table>

      <!-- Footer -->
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:600px;">
        <tr><td style="padding:20px 16px;text-align:center;font-family:${FONT_STACKS.mono};font-size:10px;color:${COLORS.inkMute};letter-spacing:0.18em;text-transform:uppercase;">
          Automated alert · ${escapeHtml(SITE.brand)} · ${escapeHtml(SITE.address.locality)}, ${escapeHtml(SITE.address.region)}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export async function notifyPrintFailed(orderId: string, error: string): Promise<void> {
  const resend = getResend();
  const to = process.env.ORDER_NOTIFICATIONS_TO;
  const from = process.env.ORDER_NOTIFICATIONS_FROM;
  if (!resend || !to || !from) {
    console.warn("[print-notifications] missing config; skipping print-failure email");
    return;
  }
  const subject = `[PRINT FAILED] order ${orderId}`;
  const text = `Print job for order ${orderId} failed.\n\nError: ${error}\n\nCheck the print agent logs in the shop or hit /api/print/health for queue state.`;
  try {
    const result = await resend.emails.send({ from, to, subject, text });
    if (result.error) {
      console.error("[print-notifications] resend returned error", result.error);
    }
  } catch (e) {
    console.error("[print-notifications] resend.emails.send threw", e);
  }
}
