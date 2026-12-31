// The page a family opens from the text message: what the funeral home chose,
// and the button to pay. Plain HTML, it works without JavaScript.
import "server-only";
import { createTranslator } from "next-intl";
import { PRODUCTS } from "@/data/products";
import { SITE } from "@/data/site";
import { formatClock } from "@/lib/format";
import { readPartner } from "@/lib/funeral-partners";
import { getOrder } from "@/lib/order-storage";
import type { PartnerRequest } from "@/lib/partner-requests";
import { applyImageOverrides, getAllImageOverrides } from "@/lib/product-images";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import type { Locale } from "@/types/locale";

const RELOAD_SECONDS = 5;
/** One minute. */
const MAX_RELOADS = 12;

export type PageOptions = {
  locale: Locale;
  /** Back from Stripe after paying. */
  justPaid?: boolean;
  /** How many times it has reloaded while confirming. */
  reloads?: number;
  payFailed?: boolean;
  /** Paid at Stripe, but not saved here yet. */
  unconfirmed?: boolean;
};

class Html {
  constructor(readonly text: string) {}
}
type Part = Html | string | number | false | null | undefined | Part[];

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

function render(part: Part): string {
  if (part instanceof Html) return part.text;
  if (Array.isArray(part)) return part.map(render).join("");
  if (part === false || part == null) return "";
  return String(part).replace(/[&<>"']/g, (c) => ENTITIES[c]);
}

/** Escapes everything put into it, except other `html` pieces. */
function html(strings: TemplateStringsArray, ...parts: Part[]): Html {
  return new Html(strings.reduce((out, s, i) => out + render(parts[i - 1]) + s));
}

function translator(locale: Locale) {
  return createTranslator({ locale, messages: locale === "es" ? es : en, namespace: "family_payment" });
}
type T = ReturnType<typeof translator>;

const STYLES = new Html(`
@font-face{font-family:Cabinet;src:url(/fonts/CabinetGrotesk/Regular.woff2) format("woff2");font-weight:400;font-display:swap}
@font-face{font-family:Cabinet;src:url(/fonts/CabinetGrotesk/Bold.woff2) format("woff2");font-weight:700;font-display:swap}
*{box-sizing:border-box}
body{margin:0;background:#faf6f0;color:#0e0d0c;font:18px/1.55 Cabinet,"Helvetica Neue",system-ui,sans-serif;overflow-wrap:break-word}
a{color:inherit}
.wrap{max-width:36rem;margin:0 auto;padding:12px 20px 48px}
.top{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-bottom:28px}
.top img{display:block;height:64px;width:auto;mix-blend-mode:multiply}
.lang{display:inline-flex;align-items:center;min-height:44px;padding:0 4px}
h1{margin:0;font-size:30px;line-height:1.15;letter-spacing:-.015em;text-wrap:balance}
h2{margin:0 0 4px;font-size:17px;line-height:1.4;color:#4a453b;font-weight:400}
p{margin:0}
.lead{margin-top:12px;color:#4a453b}
.alert{margin-bottom:24px;padding:14px 16px;border-radius:12px;background:#f7e6e3;color:#8b1f1f;font-weight:700}
.items{list-style:none;margin:28px 0 0;padding:0}
.items li{display:flex;gap:16px;align-items:center;padding:16px 0;border-top:1px solid #dcd5c9}
.items img{flex:none;width:104px;height:130px;object-fit:cover;border-radius:12px;background:#ede8e0}
.items .name{flex:1;min-width:0}
.items .name strong{display:block;font-size:19px;line-height:1.3}
.qty{color:#4a453b}
.facts{margin:0;border-top:1px solid #dcd5c9}
.facts section{padding:16px 0;border-bottom:1px solid #dcd5c9}
.facts strong{font-size:19px}
.card{white-space:pre-line}
.sums{width:100%;margin:20px 0 24px;border-collapse:collapse;font-variant-numeric:tabular-nums}
.sums th{padding:4px 0;text-align:left;font-weight:400;color:#4a453b}
.sums td{padding:4px 0;text-align:right;white-space:nowrap}
.sums .total th,.sums .total td{padding-top:12px;font-size:23px;font-weight:700;color:#0e0d0c}
form{margin:0}
.button{display:flex;align-items:center;justify-content:center;width:100%;min-height:60px;padding:12px 20px;border:0;border-radius:14px;background:#b8345e;color:#fff;font:inherit;font-size:21px;font-weight:700;text-align:center;text-decoration:none;cursor:pointer}
.button:active{background:#9c2a4e}
.button:focus-visible,a:focus-visible{outline:3px solid #0e0d0c;outline-offset:3px}
.secure{margin-top:12px;text-align:center;color:#4a453b;font-size:16px}
.message{padding:16px 0 8px}
.message .button{margin-top:24px}
.help{margin-top:32px;padding-top:20px;border-top:1px solid #dcd5c9;text-align:center;color:#4a453b}
.help a{display:inline-flex;align-items:center;min-height:44px;color:#0e0d0c;font-size:21px;font-weight:700}
@media (max-width:359px){.items li{gap:12px}.items img{width:80px;height:100px}}
`);

function shell(o: { locale: Locale; title: string; head?: Html; langHref?: string; t: T; body: Html }): string {
  const other = o.locale === "es" ? "en" : "es";
  return html`<!doctype html>
<html lang="${o.locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="referrer" content="no-referrer">
${o.head}
<title>${o.title} · ${SITE.merchantName}</title>
<style>${STYLES}</style>
</head>
<body>
<div class="wrap">
<header class="top">
<img src="/logo-header.webp" alt="${SITE.merchantName}" width="115" height="64">
${o.langHref && html`<a class="lang" href="${o.langHref}" lang="${other}" hreflang="${other}">${o.t("other_language")}</a>`}
</header>
<main>${o.body}</main>
<footer class="help">
<p>${o.t("questions")}</p>
<a href="${SITE.phoneHref}">${SITE.phoneDisplay}</a>
</footer>
</div>
</body>
</html>`.text;
}

function pageHref(code: string, query: Record<string, string | undefined>): string {
  const qs = new URLSearchParams(Object.entries(query).filter((e): e is [string, string] => e[1] !== undefined));
  return `/p/${code}${qs.size ? `?${qs}` : ""}`;
}

function message(title: string, about: string, more?: Html): Html {
  return html`<div class="message"><h1>${title}</h1><p class="lead">${about}</p>${more}</div>`;
}

/** Only the photo comes from today's catalog; names and prices are the ones sent. */
function photosOf(request: PartnerRequest): (string | undefined)[] {
  const products = applyImageOverrides(PRODUCTS, getAllImageOverrides());
  return request.lines.map((line) =>
    line.kind === "custom" ? undefined : products.find((p) => p.id === line.productId)?.images[0]?.src);
}

/** Always with cents, as on a receipt. */
function money(cents: number, locale: Locale): string {
  return new Intl.NumberFormat(locale === "es" ? "es-US" : "en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

function details(request: PartnerRequest, locale: Locale, t: T): Html {
  const photos = photosOf(request);
  const { recipient, address, window, cardMessage } = request.fulfillment;
  const day = new Intl.DateTimeFormat(locale === "es" ? "es-US" : "en-US", {
    weekday: "long", month: "long", day: "numeric", timeZone: "UTC",
  }).format(new Date(`${window.date}T00:00:00Z`));
  const { subtotalCents, deliveryCents, taxCents, totalCents } = request.totals;
  return html`
<ul class="items">${request.titles.map((title, i) => html`<li>
${photos[i] && html`<img src="${photos[i]}" alt="" width="104" height="130">`}
<div class="name"><strong>${title[locale]}</strong>${title.qty > 1 && html`<span class="qty">${t("quantity", { n: title.qty })}</span>`}</div>
<span>${money(title.cents, locale)}</span></li>`)}</ul>
<div class="facts">
<section><h2>${t("in_memory")}</h2><p><strong>${recipient.name}</strong></p></section>
<section><h2>${t("where")}</h2>${address.placeName && html`<p><strong>${address.placeName}</strong></p>`}
<p>${address.street1}${address.street2 && `, ${address.street2}`}</p><p>${address.city}, ${address.state} ${address.zip}</p></section>
<section><h2>${t("when")}</h2><p><strong>${t("day_and_time", { day, time: formatClock(window.time, locale) ?? "" })}</strong></p></section>
${cardMessage && html`<section><h2>${t("card")}</h2><p class="card">${cardMessage}</p></section>`}
</div>
<table class="sums"><tbody>
<tr><th scope="row">${t("flowers")}</th><td>${money(subtotalCents, locale)}</td></tr>
<tr><th scope="row">${t("delivery")}</th><td>${money(deliveryCents, locale)}</td></tr>
<tr><th scope="row">${t("tax")}</th><td>${money(taxCents, locale)}</td></tr>
<tr class="total"><th scope="row">${t("total")}</th><td>${money(totalCents, locale)}</td></tr>
</tbody></table>`;
}

export async function buildRequestPage(request: PartnerRequest, options: PageOptions): Promise<string> {
  const { locale, payFailed, unconfirmed } = options;
  const justPaid = options.justPaid || unconfirmed;
  const reloads = unconfirmed ? MAX_RELOADS : options.reloads ?? 0;
  const t = translator(locale);
  // The payer's language needs no mark in the address.
  const keep = locale === request.payer.locale ? undefined : locale;
  const other = locale === "es" ? "en" : "es";
  // Stripe gives 31 minutes at least, so they can pay a little after the hour.
  const confirming = unconfirmed || (justPaid && (request.state === "waiting" || request.state === "expired"));
  const page = (title: string, body: Html, head?: Html) => shell({
    locale, title, body, head, t,
    langHref: pageHref(request.code, {
      paid: justPaid ? "1" : undefined, n: confirming && reloads ? String(reloads) : undefined, lang: other,
    }),
  });

  if (request.state === "paid") {
    const number = (await getOrder(request.orderId))?.orderNumber;
    return page(t("paid_title"), html`<h1>${t("paid_title")}</h1>
<p class="lead">${number != null && html`<strong>${t("order_number", { number: `#${number}` })}</strong> `}${t("paid_about")}</p>
${details(request, locale, t)}`);
  }
  if (confirming) {
    if (reloads >= MAX_RELOADS) {
      const again = html`<a class="button" href="${pageHref(request.code, { paid: "1", n: String(MAX_RELOADS), lang: keep })}">${t("check_again")}</a>`;
      return page(t("slow_title"), message(t("slow_title"), t("slow_about"), again));
    }
    const next = pageHref(request.code, { paid: "1", n: String(reloads + 1), lang: keep });
    return page(t("confirming_title"), message(t("confirming_title"), t("confirming_about")),
      html`<meta http-equiv="refresh" content="${RELOAD_SECONDS};url=${next}">`);
  }
  if (request.state !== "waiting") {
    const why = request.state;
    return page(t(`${why}_title`), message(t(`${why}_title`), t(`${why}_about`)));
  }

  const home = readPartner(request.homeId)?.name;
  return page(t("title"), html`${payFailed && html`<p class="alert" role="alert">${t("pay_failed")}</p>`}
<h1>${home ? t("prepared_by", { home }) : t("title")}</h1>
<p class="lead">${t("review")}</p>
${details(request, locale, t)}
<form method="post" action="/p/${request.code}/pay${keep && `?lang=${keep}`}">
<button class="button" type="submit">${t("pay", { amount: money(request.totals.totalCents, locale) })}</button>
</form>
<p class="secure">${t("secure")}</p>`);
}

/** Nobody knows whose link it was meant to be, so it speaks both languages. */
export function requestNotFoundPage(): string {
  const [first, second] = (["en", "es"] as const).map(translator);
  return shell({
    locale: "en", title: first("not_found_title"), t: first,
    body: html`${message(first("not_found_title"), first("not_found_about"))}
<div lang="es">${message(second("not_found_title"), second("not_found_about"))}</div>`,
  });
}
