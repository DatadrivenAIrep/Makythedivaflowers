// The public link of a partner funeral home (/f/<slug>, /f/<slug>/qr): it
// remembers who referred the visitor and sends them to that home's page.
import "server-only";
import { getActivePartnerBySlug } from "@/lib/funeral-partners";
import { siteBaseUrl } from "@/lib/invoice-links";
import { encodeReferral, readReferral, REFERRAL_COOKIE, REFERRAL_DAYS } from "@/lib/referral-cookie";
import type { Locale } from "@/types/locale";
import type { Partner } from "@/types/funeral-partner";

export function referralUrl(slug: string): string {
  return `${siteBaseUrl()}/f/${slug}`;
}

export function referralQrUrl(slug: string): string {
  return `${referralUrl(slug)}/qr`;
}

const BUTTON_LABEL: Record<Locale, string> = { en: "Send flowers", es: "Enviar flores" };

// Inline only: it is pasted into the funeral home's own site. White on rouge is 5.6:1.
const BUTTON_STYLE =
  "display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;min-height:44px;padding:10px 24px;border-radius:999px;background:#B8345E;color:#FFFFFF;font-family:system-ui,sans-serif;font-size:16px;font-weight:600;line-height:1.25;text-decoration:none";

function attr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function buttonSnippet(slug: string, locale: Locale): string {
  return `<a href="${attr(referralUrl(slug))}" target="_blank" rel="noopener" style="${BUTTON_STYLE}">${BUTTON_LABEL[locale]}</a>`;
}

function cookieValue(header: string | null, name: string): string | undefined {
  for (const pair of (header ?? "").split(";")) {
    const eq = pair.indexOf("=");
    if (eq >= 0 && pair.slice(0, eq).trim() === name) return pair.slice(eq + 1).trim();
  }
  return undefined;
}

function visitorLocale(req: Request): Locale {
  const chosen = cookieValue(req.headers.get("cookie"), "NEXT_LOCALE");
  if (chosen === "en" || chosen === "es") return chosen;
  const first = (req.headers.get("accept-language") ?? "").split(",")[0].trim().toLowerCase();
  return first.startsWith("es") ? "es" : "en";
}

// Behind the host's proxy req.url can carry an internal host; the headers carry the public one.
function publicHost(req: Request): string {
  return req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? new URL(req.url).host;
}

function isLocalRequest(req: Request): boolean {
  const name = publicHost(req).split(":")[0];
  return name === "localhost" || name === "127.0.0.1";
}

function findPartner(slug: string): Partner | null {
  try {
    return getActivePartnerBySlug(slug);
  } catch (err) {
    console.error(JSON.stringify({ event: "referral_link_failed", slug, error: String(err) }));
    return null;
  }
}

function referralCookie(req: Request, slug: string, via: "web" | "qr"): string {
  return [
    `${REFERRAL_COOKIE}=${encodeReferral(slug, via, new Date())}`,
    "HttpOnly",
    ...(isLocalRequest(req) ? [] : ["Secure"]),
    "SameSite=Lax",
    "Path=/",
    `Max-Age=${REFERRAL_DAYS * 86_400}`,
  ].join("; ");
}

/** Browsers write both headers themselves, so another site's page cannot fake them. */
function isOwnPage(req: Request): boolean {
  const site = req.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  // Older browsers only send Origin.
  try {
    return new URL(req.headers.get("origin") ?? "").host === publicHost(req);
  } catch {
    return false;
  }
}

/**
 * The home's page was opened, maybe from an address someone copied: it counts
 * like its link. A cookie still good for this home stays, so that a QR visit
 * is not rewritten as web. Always 204: the family never sees this fail.
 */
export function rememberReferral(req: Request, slug: string): Response {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  const partner = isOwnPage(req) ? findPartner(slug) : null;
  if (partner?.slug && readReferral(req.headers.get("cookie"), new Date())?.slug !== partner.slug) {
    headers.set("Set-Cookie", referralCookie(req, partner.slug, "web"));
  }
  return new Response(null, { status: 204, headers });
}

export function followReferral(req: Request, slug: string, via: "web" | "qr"): Response {
  const locale = visitorLocale(req);
  const partner = findPartner(slug);
  // Relative on purpose: an absolute URL built from req.url could point at the internal host.
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    Location: partner?.slug ? `/${locale}/funeral-homes/${partner.slug}` : `/${locale}/sympathy`,
  });
  if (partner?.slug) headers.set("Set-Cookie", referralCookie(req, partner.slug, via));
  return new Response(null, { status: 307, headers });
}
