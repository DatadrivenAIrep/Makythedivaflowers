// lib/print-styles.ts
// CSS for the print PDF. Self-contained (no external links). Inlined into
// the HTML documents that get rendered by Chromium. Brand tokens come from
// styles/tokens.css; we duplicate the literal hex values here so the
// renderer doesn't depend on the Next.js build system.

import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";

function fontDataUri(relPath: string): string {
  const abs = path.join(process.cwd(), relPath);
  const buf = readFileSync(abs);
  const ext = path.extname(relPath).toLowerCase();
  const mime = ext === ".ttf" ? "font/ttf" : ext === ".woff2" ? "font/woff2" : "application/octet-stream";
  return `data:${mime};base64,${buf.toString("base64")}`;
}

function imageDataUri(relPath: string, mime: string): string {
  const abs = path.join(process.cwd(), relPath);
  const buf = readFileSync(abs);
  return `data:${mime};base64,${buf.toString("base64")}`;
}

let cached: string | null = null;
let cachedBg: string | null = null;
let cachedLogo: string | null = null;
let cachedQr: string | null = null;

export function getCardBgDataUri(): string {
  if (cachedBg !== null) return cachedBg;
  cachedBg = imageDataUri("public/print/card-bg-front.jpg", "image/jpeg");
  return cachedBg;
}

export function getLogoDataUri(): string {
  if (cachedLogo !== null) return cachedLogo;
  cachedLogo = imageDataUri("public/print/logo.jpg", "image/jpeg");
  return cachedLogo;
}

// QR code on the tri-fold card cover. Static asset (the URL is fixed —
// https://makythedivaflowers.com), pre-generated and inlined like the logo so
// the agent's Chrome needs no network to render it.
export function getQrWebsiteDataUri(): string {
  if (cachedQr !== null) return cachedQr;
  cachedQr = imageDataUri("public/print/qr-website.svg", "image/svg+xml");
  return cachedQr;
}

// Product thumbnail for the work sheet. Reads the local file under public/ and
// inlines it as a data URI (so the agent's Chrome needs no network). Returns
// null for remote/placeholder srcs (e.g. picsum) or a missing file — the row
// then renders without a photo instead of breaking the whole sheet.
const productImgCache = new Map<string, string | null>();
export function getProductImageDataUri(src: string | undefined): string | null {
  if (!src || !src.startsWith("/")) return null;
  if (productImgCache.has(src)) return productImgCache.get(src)!;
  const ext = path.extname(src).toLowerCase();
  const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
  let uri: string | null;
  try {
    uri = imageDataUri(`public${src}`, mime);
  } catch {
    uri = null;
  }
  productImgCache.set(src, uri);
  return uri;
}

export function getPrintStyles(): string {
  if (cached !== null) return cached;

  const fraunces = fontDataUri("public/fonts/Fraunces/Fraunces-VF.ttf");
  const fraunceItalic = fontDataUri("public/fonts/Fraunces/Fraunces-Italic-VF.ttf");
  const cabinetReg = fontDataUri("public/fonts/CabinetGrotesk/Regular.woff2");
  const cabinetMed = fontDataUri("public/fonts/CabinetGrotesk/Medium.woff2");
  const cabinetBold = fontDataUri("public/fonts/CabinetGrotesk/Bold.woff2");

  cached = `
    @font-face {
      font-family: "Fraunces";
      src: url(${fraunces}) format("truetype-variations");
      font-weight: 100 900;
      font-style: normal;
      font-display: swap;
    }
    @font-face {
      font-family: "Fraunces";
      src: url(${fraunceItalic}) format("truetype-variations");
      font-weight: 100 900;
      font-style: italic;
      font-display: swap;
    }
    @font-face { font-family: "Cabinet Grotesk"; src: url(${cabinetReg}) format("woff2"); font-weight: 400; font-style: normal; }
    @font-face { font-family: "Cabinet Grotesk"; src: url(${cabinetMed}) format("woff2"); font-weight: 500; font-style: normal; }
    @font-face { font-family: "Cabinet Grotesk"; src: url(${cabinetBold}) format("woff2"); font-weight: 700; font-style: normal; }

    :root {
      --rouge: #B8345E;
      --petal: #F2C2D0;
      --bone: #FAF6F0;
      --ink: #0E0D0C;
      --lilac: #C9B6D6;
      --mute-100: #F3EEE5;
      --mute-200: #E8DDC8;
      --mute-400: #B8A99A;
      --mute-600: #6B5F50;
      --font-display: "Fraunces", Georgia, serif;
      --font-sans: "Cabinet Grotesk", -apple-system, system-ui, sans-serif;
    }

    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; }
    body { font-family: var(--font-sans); color: var(--ink); -webkit-print-color-adjust: exact; print-color-adjust: exact; }

    /* Sheet */
    .sheet {
      width: 11in; height: 8.5in;
      display: flex; flex-direction: column;
      background: var(--bone);
      position: relative;
      overflow: hidden;
    }

    /* === Worksheet (top half) === */
    .worksheet {
      flex: 1;
      padding: 0.3in 0.4in;
      display: grid;
      grid-template-columns: 1.4fr 1fr 1fr;
      gap: 0.18in;
      overflow: hidden;
    }
    .ws-col { display: flex; flex-direction: column; gap: 0.1in; }
    .ws-col.meta { border-right: 1px solid var(--mute-200); padding-right: 0.18in; }
    .ws-brand { font-size: 8pt; text-transform: uppercase; letter-spacing: 2.5px; font-weight: 600; color: var(--rouge); }
    .ws-title {
      font-family: var(--font-display);
      font-size: 30pt; font-weight: 600; line-height: 0.95; margin: 0; letter-spacing: -1px;
      font-variation-settings: "opsz" 96;
    }
    .ws-funeral {
      display: inline-block; margin: 2pt 0 4pt; padding: 1.5pt 7pt; border-radius: 99pt;
      background: var(--ink); color: var(--bone);
      font-size: 7.5pt; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase;
    }
    /* The shop's own copy of the order number (column 2): column 1 goes with the driver. */
    .ws-shop-order { border: 1.5px solid var(--ink); border-radius: 4pt; padding: 0.07in 0.14in 0.08in; background: #fff; }
    .ws-shop-order .lbl { font-size: 7pt; text-transform: uppercase; letter-spacing: 1.5px; font-weight: 700; color: var(--rouge); }
    .ws-shop-order .num {
      font-family: var(--font-display);
      font-size: 34pt; font-weight: 600; line-height: 1; letter-spacing: -1px;
      font-variation-settings: "opsz" 96;
      overflow-wrap: anywhere;
    }
    .ws-shop-order .who { font-size: 9pt; font-weight: 600; margin-top: 2pt; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .ws-paid { font-size: 9pt; color: var(--mute-600); line-height: 1.45; }
    .ws-paid strong { color: var(--ink); font-weight: 600; }
    .ws-window {
      background: var(--ink); color: var(--bone);
      padding: 0.1in 0.14in; border-radius: 4pt; margin-top: auto;
    }
    .ws-window .lbl { font-size: 7pt; text-transform: uppercase; letter-spacing: 1.5px; opacity: 0.65; }
    .ws-window .val-time { font-size: 13pt; font-weight: 600; margin-top: 1pt; }

    .ws-section { border: 1px solid var(--mute-200); border-radius: 4pt; padding: 0.1in 0.14in; background: #fff; }
    .ws-section.accent { background: var(--mute-100); border-color: var(--petal); }
    .pill {
      display: inline-block; background: var(--rouge); color: var(--bone);
      font-size: 7pt; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px;
      padding: 2pt 6pt; border-radius: 8pt; margin-bottom: 4pt;
    }
    .ws-section-label { font-size: 7pt; text-transform: uppercase; letter-spacing: 1.5px; font-weight: 700; color: var(--rouge); margin-bottom: 3pt; }
    .ws-section p { margin: 0; font-size: 9pt; line-height: 1.4; }
    .ws-section p strong { font-weight: 600; }

    /* Internal / designer notes — an amber "sticky note" so the build
       instructions stand out on the shop's working copy. Never printed on
       the customer's tri-fold card (that lives in .card-row). */
    .ws-section.notes { background: #FFF7E0; border-color: #E7C86B; }
    .ws-notes-body { margin: 0; font-size: 8.5pt; line-height: 1.4; white-space: pre-wrap; color: var(--ink); }
    /* Per-line designer note under a custom arrangement in the items table. */
    .ws-designer-note { font-size: 8pt; font-style: italic; color: var(--rouge); padding-left: 8pt; margin-top: 2pt; line-height: 1.35; }
    .ws-msg-quote {
      font-family: var(--font-display);
      font-style: italic; font-size: 11pt; line-height: 1.4;
      font-variation-settings: "opsz" 60;
    }
    /* The worksheet copy inherits .ws-section p (9pt); only the longest steps shrink it. */
    .ws-section p.ws-msg-quote.long { font-size: 8pt; line-height: 1.3; }
    .ws-items table { width: 100%; font-size: 9pt; border-collapse: collapse; }
    .ws-items td { padding: 3pt 0; vertical-align: top; }
    .ws-items td.thumb-cell { width: 80pt; padding-right: 8pt; }
    .ws-items .item-thumb {
      width: 68pt; height: 68pt; object-fit: cover; border-radius: 4pt;
      border: 1px solid var(--mute-200); display: block;
    }
    /* Density tiers — see itemsDensity() in print-render-html.tsx. */
    .ws-items.dense .item-thumb { width: 44pt; height: 44pt; }
    .ws-items td.qty { width: 18pt; font-weight: 700; }
    .ws-items td.price { text-align: right; font-variant-numeric: tabular-nums; width: 50pt; }
    .ws-items .addon { font-size: 8pt; color: var(--mute-600); padding-left: 8pt; }
    /* Itemised money lines. Tight leading so a fully loaded order (discount,
       tip, gift card, balance) still fits the fixed-height sheet. */
    .ws-items tr.totline td { padding: 0.5pt 0; font-size: 8.5pt; line-height: 1.15; color: var(--mute-600); }
    .ws-items tr.totline.first td { border-top: 1px solid var(--mute-200); padding-top: 3pt; }
    .ws-items tr.totline.neg td.price { color: var(--rouge); }
    .ws-items tr.totline.balance td { color: var(--rouge); font-weight: 700; }
    .ws-items tr.totline.method td { font-style: italic; }
    /* Grand total — relocated here from the delivery-window box. */
    .ws-items tr.grand-total td { border-top: 1.5px solid var(--ink); padding-top: 3pt; padding-bottom: 2pt; font-size: 12pt; line-height: 1.15; font-weight: 700; color: var(--ink); }
    .ws-buyer { margin-top: auto; padding-top: 4pt; border-top: 1px solid var(--mute-200); font-size: 8pt; color: var(--mute-600); line-height: 1.35; }
    .ws-buyer strong { color: var(--ink); font-size: 7pt; letter-spacing: 1.5px; text-transform: uppercase; }

    /* === Card row (bottom half) — tri-fold === */
    /* min-height: 0 holds the card row to its half of the sheet: an outsized
       message clips inside its card instead of squeezing the worksheet. */
    .card-row { flex: 1; min-height: 0; display: flex; position: relative; }
    .card-panel { flex: 1; position: relative; overflow: hidden; }

    /* Panel 1 (left): Maky brand — cover when folded */
    .card-panel.brand-cover {
      background-image: var(--card-bg);
      background-size: cover;
      background-position: center;
      display: flex; flex-direction: column; justify-content: flex-end;
      padding: 0.25in 0.3in;
    }
    .card-panel.brand-cover::after {
      content: ""; position: absolute; inset: 0;
      background: linear-gradient(180deg, transparent 45%, rgba(250,246,240,0.6) 100%);
      pointer-events: none;
    }
    /* QR to the website — a white chip top-left so it scans reliably over the
       rose photo (QR readability needs high contrast). */
    .brand-cover .qr-chip {
      position: absolute; top: 0.22in; left: 0.22in; z-index: 2;
      background: #fff; border-radius: 4pt; padding: 4pt;
      box-shadow: 0 1pt 4pt rgba(14,13,12,0.12); line-height: 0;
    }
    .brand-cover .qr-img { width: 0.8in; height: 0.8in; display: block; }
    .card-brand { position: relative; z-index: 2; }
    .card-brand .name {
      font-family: var(--font-display); font-size: 34pt; font-weight: 600;
      letter-spacing: -1.5px; color: var(--ink); line-height: 0.85;
      font-variation-settings: "opsz" 144;
    }
    .card-brand .tag {
      font-family: var(--font-sans); font-size: 8pt; text-transform: uppercase;
      letter-spacing: 2.5px; color: var(--rouge); margin-top: 4pt; font-weight: 600;
    }
    /* Recipient block on the brand cover (card 1) — a light "shipping label"
       chip so the delivery info is legible over the rose photo. No header. */
    .brand-cover .cover-recipient {
      position: relative; z-index: 2;
      margin-top: 8pt;
      background: rgba(250, 246, 240, 0.9);
      border: 1px solid var(--petal);
      border-radius: 4pt;
      padding: 6pt 8pt;
    }
    /* Name left, order number right on one baseline. */
    .cover-recipient .cr-head {
      display: flex; align-items: baseline; justify-content: space-between;
      gap: 6pt; margin-bottom: 3pt;
    }
    .cover-recipient .cr-name {
      font-family: var(--font-sans);
      font-weight: 700; font-size: 13pt; color: var(--ink);
      line-height: 1.2;
    }
    .cover-recipient .cr-order {
      font-family: var(--font-sans);
      font-weight: 700; font-size: 9pt; color: var(--rouge);
      font-variant-numeric: tabular-nums; white-space: nowrap;
    }
    .cover-recipient .cr-line {
      font-family: var(--font-sans);
      font-size: 11pt; color: var(--mute-600); line-height: 1.4;
    }

    /* Panel 2 (middle): customer message — hidden when folded */
    .card-panel.inside-msg {
      background: var(--bone);
      display: flex; flex-direction: column; justify-content: center; align-items: center;
      text-align: center; padding: 0.3in 0.3in;
    }
    .inside-msg .orn-top, .inside-msg .orn-bot {
      color: var(--rouge); font-family: var(--font-display); font-size: 14pt;
    }
    .inside-msg .orn-top { margin-bottom: 10pt; }
    .inside-msg .orn-bot { margin-top: 10pt; }
    .inside-msg .text {
      font-family: var(--font-display);
      font-style: italic; line-height: 1.45; color: var(--ink);
      max-width: 92%; font-variation-settings: "opsz" 96;
      white-space: pre-line;
    }
    /* font-size + line-height are set inline by lib/card-message-fit (largest size that fits). */
    .inside-msg.tight .orn-top { margin-bottom: 5pt; }
    .inside-msg.tight .orn-bot { margin-top: 5pt; }
    /* Digital card: its QR takes the message's place, large enough to scan
       from arm's length, on white for contrast. */
    .inside-msg .msg-qr {
      background: #fff; border-radius: 4pt; padding: 6pt; line-height: 0;
      box-shadow: 0 1pt 4pt rgba(14,13,12,0.12);
    }
    .inside-msg .msg-qr-img { width: 1.6in; height: 1.6in; display: block; }
    .inside-msg .msg-qr-from {
      font-family: var(--font-display); font-style: italic;
      font-size: 16pt; line-height: 1.2; color: var(--rouge);
      max-width: 2.7in; margin-bottom: 9pt; font-variation-settings: "opsz" 96;
    }
    .inside-msg .msg-qr-caption {
      font-family: var(--font-display); font-style: italic;
      font-size: 13pt; line-height: 1.3; color: var(--ink);
      margin-top: 10pt; font-variation-settings: "opsz" 96;
    }

    /* Funeral variant: the only card a funeral home keeps, so the Maky logo
       sits behind the message as a watermark. The logo JPG has a white
       background; multiply drops it into the bone. A bone halo keeps the
       message legible over the logo's script and monogram. */
    .card-panel.inside-msg.funeral {
      justify-content: space-between; padding: 0.35in 0.32in 0.28in;
      box-shadow: inset 0 0 0 0.12in var(--bone), inset 0 0 0 calc(0.12in + 0.6pt) var(--mute-400);
    }
    .funeral .fn-watermark {
      position: absolute; left: 50%; top: 47%; width: 3.2in;
      transform: translate(-50%, -50%);
      opacity: 0.45; mix-blend-mode: multiply;
    }
    .funeral .fn-body {
      position: relative; z-index: 1;
      flex: 1; display: flex; flex-direction: column; justify-content: center; align-items: center;
      width: 100%;
    }
    /* Pure black and a heavier cut so the message reads over the logo. */
    .funeral .text, .funeral .msg-qr-caption {
      color: #000; font-weight: 500;
      text-shadow: 0 0 4pt var(--bone), 0 0 8pt var(--bone), 0 0 12pt var(--bone);
    }
    .funeral .msg-qr-img { width: 1.3in; height: 1.3in; }
    .funeral .fn-contact {
      position: relative; z-index: 1;
      display: flex; flex-direction: column; align-items: center; gap: 1pt;
      font-family: var(--font-sans); color: var(--ink);
    }
    .funeral .fn-site { font-size: 11pt; font-weight: 700; letter-spacing: 0.3px; }
    .funeral .fn-phone { font-size: 8pt; font-weight: 600; color: var(--mute-600); letter-spacing: 0.4px; }

    /* Panel 3 (right): logo lockup. The source logo has a flat white
       background (no alpha), so we wrap it in a white card with soft
       shadow to make the white edge blend rather than fight the bone. */
    .card-panel.logo-panel {
      background: var(--bone);
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      text-align: center; padding: 0.3in 0.3in;
    }
    .logo-panel .logo-frame {
      background: #fff;
      border-radius: 8pt;
      padding: 0.18in;
      box-shadow: 0 1pt 6pt rgba(14,13,12,0.08);
      display: flex; align-items: center; justify-content: center;
    }
    .logo-panel .logo-img {
      width: 2.4in; height: 2.4in; object-fit: contain;
      display: block;
    }
    /* Holiday card (lib/holiday-card.ts): its QR takes the logo's place. */
    .logo-panel .logo-frame.holiday { padding: 0.1in; }
    .logo-panel .holiday-qr { width: 1.9in; height: 1.9in; display: block; }
    .logo-panel .holiday-title {
      font-family: var(--font-display); font-style: italic;
      font-size: 16pt; line-height: 1.2; color: var(--rouge);
      margin-bottom: 9pt; font-variation-settings: "opsz" 96;
    }
    .logo-panel .holiday-scan {
      font-family: var(--font-display); font-style: italic;
      font-size: 13pt; line-height: 1.3; color: var(--ink);
      margin-top: 8pt; font-variation-settings: "opsz" 96;
    }
    .logo-panel .socials {
      margin-top: 10pt; display: flex; flex-direction: column; align-items: center; gap: 4pt;
    }
    .logo-panel .socials .handle {
      font-family: var(--font-sans);
      font-size: 8pt; color: var(--ink); letter-spacing: 1.5px;
      text-transform: uppercase; font-weight: 600;
    }
    .logo-panel .socials .icons {
      display: flex; align-items: center; gap: 8pt; color: var(--rouge);
    }
    .logo-panel .socials .ic {
      width: 12pt; height: 12pt; display: block;
    }
  `;
  return cached;
}
