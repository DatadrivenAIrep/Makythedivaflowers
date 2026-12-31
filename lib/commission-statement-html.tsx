// Standalone, printable commission report for a partner funeral home. Letter
// size; the browser's print dialog is the PDF path, as for invoices. It goes to
// another business: of an order it shows the delivery name, never the buyer.
import "server-only";
import React from "react";
import { SITE } from "@/data/site";
import type { CommissionStatement, PayoutMethod } from "@/lib/commission-statements";
import type { Adjustment } from "@/lib/commission-ledger";
import { commissionMoney as money, monthName } from "@/lib/commission-format";
import { formatDateOnly } from "@/lib/format-datetime";
import { formatAddressLine } from "@/lib/format";
import { getLogoDataUri } from "@/lib/print-styles";
import { shopDateStr } from "@/lib/tv-slots";
import type { Partner, ReferralVia, Terms } from "@/types/funeral-partner";

// Same dynamic import as print-render-html.tsx — keeps Turbopack's static
// `react-dom/server` check from rejecting the App Router bundle.
async function loadRenderToStaticMarkup() {
  const mod = await import("react-dom/server");
  return mod.renderToStaticMarkup;
}

type Locale = "en" | "es";

const STRINGS = {
  en: {
    title: "Commission report", print: "Print or save as PDF", number: "Number", month: "Month", home: "Funeral home",
    terms: "Terms", order: "Order", confirmed: "Confirmed", item: "Arrangement", name: "Delivery name", via: "Via",
    base: "Base", commission: "Commission", sales: "Sales", adjustments: "Adjustments", total: "Total",
    nothing: "Nothing to pay", void: "Void",
    ofSales: (pct: number) => `${pct}% of sales`,
    tiered: (base: number, limit: string, top: number) => `${base}% up to ${limit}, ${top}% beyond`,
    payWithin: (days: number) => `payment within ${days} days of month end`,
    due: (date: string) => `Due ${date}`,
    paid: (date: string) => `Paid ${date}`,
    carry: (number: string) => `Balance carried from ${number}`,
    correction: (number: string) => `Correction to ${number}`,
    noName: { "in-store": "In-store sale", pickup: "Pickup", delivery: "Delivery" },
    vias: { web: "Web link", qr: "QR code", phone: "Phone", director: "Director", confirmed: "Confirmed by shop" },
    methods: { check: "Check", zelle: "Zelle", ach: "ACH", cash: "Cash" },
  },
  es: {
    title: "Reporte de comisiones", print: "Imprimir o guardar PDF", number: "Número", month: "Mes", home: "Funeraria",
    terms: "Condiciones", order: "Orden", confirmed: "Confirmada", item: "Arreglo", name: "Nombre de la entrega", via: "Vía",
    base: "Base", commission: "Comisión", sales: "Ventas", adjustments: "Ajustes", total: "Total",
    nothing: "Sin saldo a pagar", void: "Anulado",
    ofSales: (pct: number) => `${pct}% de las ventas`,
    tiered: (base: number, limit: string, top: number) => `${base}% hasta ${limit}, ${top}% sobre lo que pase`,
    payWithin: (days: number) => `pago dentro de ${days} días del cierre del mes`,
    due: (date: string) => `Vence el ${date}`,
    paid: (date: string) => `Pagado el ${date}`,
    carry: (number: string) => `Saldo de ${number}`,
    correction: (number: string) => `Corrección de ${number}`,
    noName: { "in-store": "Venta en tienda", pickup: "Recogida", delivery: "Entrega" },
    vias: { web: "Link web", qr: "Código QR", phone: "Teléfono", director: "Director", confirmed: "Confirmado por la tienda" },
    methods: { check: "Cheque", zelle: "Zelle", ach: "ACH", cash: "Efectivo" },
  },
} satisfies Record<Locale, { vias: Record<ReferralVia, string>; methods: Record<PayoutMethod, string> } & Record<string, unknown>>;

type Strings = (typeof STRINGS)[Locale];

const STYLES = `
*{box-sizing:border-box}
body{margin:0;overflow-wrap:break-word;background:#f4f1ec;color:#1d1a17;font:12px/1.45 -apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{max-width:8.5in;margin:24px auto;background:#fff;padding:0.6in;box-shadow:0 1px 8px rgba(0,0,0,.08)}
.toolbar{max-width:8.5in;margin:16px auto 0;padding:0 16px;text-align:right}
.toolbar button{font:inherit;font-weight:600;min-height:44px;padding:8px 16px;border-radius:8px;border:1px solid #1d1a17;background:#1d1a17;color:#fff;cursor:pointer}
header{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:24px;padding-bottom:20px;border-bottom:1px solid #e6e0d8}
header img{height:56px}
.shop{font-size:12px;color:#6b635b;margin-top:6px}
.meta{text-align:right;margin-left:auto;max-width:100%}
.meta h1{margin:0 0 6px;font-size:22px;letter-spacing:.06em;text-transform:uppercase}
.meta p{margin:0}
.stamp{display:inline-block;margin-top:10px;padding:4px 10px;border:2px solid;border-radius:6px;font-weight:700;letter-spacing:.06em;text-transform:uppercase}
.stamp.paid{color:#1f7a4d}.stamp.void{color:#a12b2b}
h2{margin:20px 0 4px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#6b635b}
.home p,.terms{margin:0}
.scroll{overflow-x:auto}
table{width:100%;border-collapse:collapse}
thead{display:table-header-group}
tr{break-inside:avoid}
th{text-align:left;font-size:10px;letter-spacing:.06em;text-transform:uppercase;color:#6b635b;border-bottom:1px solid #e6e0d8;padding:6px 8px 6px 0}
td{padding:6px 8px 6px 0;border-bottom:1px solid #f0ebe4;vertical-align:top}
.long{overflow-wrap:anywhere}
.num{text-align:right;white-space:nowrap;padding-right:0;padding-left:8px}
.order{white-space:nowrap}
.sums{width:55%;margin:16px 0 0 auto;break-inside:avoid}
.sums .total td{border-top:1px solid #1d1a17;font-weight:700;font-size:15px;padding-top:8px}
.due{text-align:right;margin:8px 0 0;font-weight:600}
@media screen and (max-width:700px){
body{font-size:14px}
.page{margin:12px 0;padding:20px 16px}
.sums{width:100%}
.lines thead{display:none}
.lines tr{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;padding:12px 0;border-bottom:1px solid #f0ebe4}
.lines td{grid-column:1/-1;padding:0;border:0}
.lines [data-label]::before{content:attr(data-label) " ";color:#6b635b;font-weight:400}
.lines .order,.lines .commission{grid-area:1/1;font-size:15px;font-weight:700}
.lines .commission{grid-column:2}
.lines .confirmed{grid-area:4/1}
.lines .base{grid-area:4/2}
}
@page{size:letter;margin:0.6in}
@media print{body{background:#fff}.toolbar{display:none}.scroll{overflow:visible}.page{margin:0;padding:0;box-shadow:none;max-width:none}}
`;

function termsText(t: Terms, s: Strings, locale: Locale): string {
  const rate =
    t.thresholdCents === null ? s.ofSales(t.basePct) : s.tiered(t.basePct, money(t.thresholdCents, locale), t.topPct);
  return `${rate} · ${s.payWithin(t.payDays)}`;
}

/** The system writes its reasons in Spanish; a person's own stay as typed. */
function reasonText(a: Adjustment, s: Strings): string {
  const number = /FC-\d+/.exec(a.reason)?.[0];
  if (a.kind === "manual" || !number) return a.reason;
  return a.kind === "carry" ? s.carry(number) : s.correction(number);
}

/** Only a word too long for any column may break: the rest set how narrow a column gets. */
function Words({ children }: { children: string }) {
  return children.split(/([^\s-]{21,})/).map((part, i) => (i % 2 ? <span key={i} className="long">{part}</span> : part));
}

function Report({ st, p, locale, logoUri }: { st: CommissionStatement; p: Partner; locale: Locale; logoUri: string }) {
  const s = STRINGS[locale];
  const date = (day: string) => formatDateOnly(day, locale);
  return (
    <>
      <div className="toolbar">
        <button type="button" data-print>{s.print}</button>
      </div>
      <main className="page">
        <header>
          <div>
            <img src={logoUri} alt={SITE.merchantName} />
            <div className="shop">
              <div><strong>{SITE.merchantName}</strong></div>
              <div>{formatAddressLine(SITE.address)}</div>
              <div>{SITE.phone} · {SITE.email}</div>
            </div>
          </div>
          <div className="meta">
            <h1>{s.title}</h1>
            <p>{s.number}: <strong>{st.number}</strong></p>
            <p>{s.month}: <strong>{monthName(st.month, locale)}</strong></p>
            {st.status === "void" ? <div className="stamp void">{s.void}</div> : null}
            {st.status === "paid" && st.paidOn ? (
              <>
                <div className="stamp paid">{s.paid(date(st.paidOn))}</div>
                <p>{[st.paidMethod ? s.methods[st.paidMethod] : null, st.paidReference].filter(Boolean).join(" · ")}</p>
              </>
            ) : null}
          </div>
        </header>

        <section className="home">
          <h2>{s.home}</h2>
          <p><strong>{p.name}</strong></p>
          <p>{[p.address.street1, p.address.street2].filter(Boolean).join(", ")}</p>
          <p>{p.address.city}, {p.address.state} {p.address.zip}</p>
        </section>
        <h2>{s.terms}</h2>
        <p className="terms">{termsText(st.terms, s, locale)}</p>

        {st.lines.length > 0 ? (
          <div className="scroll">
            <h2>{s.sales}</h2>
            <table className="lines">
              <thead>
                <tr>
                  <th>{s.order}</th><th>{s.confirmed}</th><th>{s.item}</th><th>{s.name}</th><th>{s.via}</th>
                  <th className="num">{s.base}</th><th className="num">{s.commission}</th>
                </tr>
              </thead>
              <tbody>
                {st.lines.map((l) => (
                  <tr key={l.orderId}>
                    <td className="order">{l.orderNumber === null ? "—" : `#${l.orderNumber}`}</td>
                    <td className="confirmed" data-label={s.confirmed}>{l.confirmedAt ? date(shopDateStr(new Date(l.confirmedAt))) : "—"}</td>
                    <td><Words>{l.title[locale]}</Words></td>
                    <td><Words>{l.recipientName ?? s.noName[l.method]}</Words></td>
                    <td>{s.vias[l.via]}</td>
                    <td className="num base" data-label={s.base}>{money(l.baseCents, locale)}</td>
                    <td className="num commission" data-label={s.commission}>{money(l.commissionCents, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {st.adjustments.length > 0 ? (
          <>
            <h2>{s.adjustments}</h2>
            <table>
              <tbody>
                {st.adjustments.map((a) => (
                  <tr key={a.id}>
                    <td>{date(shopDateStr(new Date(a.createdAt)))}</td>
                    <td><Words>{reasonText(a, s)}</Words></td>
                    <td className="num">{money(a.amountCents, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : null}

        <table className="sums">
          <tbody>
            <tr><td>{s.sales}</td><td className="num">{money(st.salesCents, locale)}</td></tr>
            <tr><td>{s.commission}</td><td className="num">{money(st.commissionCents, locale)}</td></tr>
            {st.adjustments.length > 0 ? (
              <tr><td>{s.adjustments}</td><td className="num">{money(st.adjustmentsCents, locale)}</td></tr>
            ) : null}
            <tr className="total"><td>{s.total}</td><td className="num">{money(st.totalCents, locale)}</td></tr>
          </tbody>
        </table>
        {st.status === "open" ? <p className="due">{s.due(date(st.dueDate))}</p> : null}
        {st.status === "settled" ? <p className="due">{s.nothing}</p> : null}
      </main>
    </>
  );
}

export async function buildCommissionStatementHtml(s: CommissionStatement, p: Partner, locale: Locale): Promise<string> {
  const renderToStaticMarkup = await loadRenderToStaticMarkup();
  const body = renderToStaticMarkup(<Report st={s} p={p} locale={locale} logoUri={getLogoDataUri()} />);
  // s.number is "FC-" + digits — safe to interpolate.
  return `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${s.number} · ${SITE.merchantName}</title>
<style>${STYLES}</style>
</head>
<body>${body}
<script>document.querySelector("[data-print]").addEventListener("click", function () { window.print(); });</script>
</body>
</html>`;
}
