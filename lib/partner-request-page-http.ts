// What the two routes under /p/ share.
import "server-only";
import { getRequestByCode, type PartnerRequest } from "@/lib/partner-requests";
import { CODE_PATTERN } from "@/lib/short-code";
import type { Locale } from "@/types/locale";

const PRIVATE_HEADERS = { "cache-control": "no-store", "x-robots-tag": "noindex", "referrer-policy": "no-referrer" };

export function htmlResponse(body: string, status: number): Response {
  return new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8", ...PRIVATE_HEADERS } });
}

export function seeOther(location: string): Response {
  return new Response(null, { status: 303, headers: { location, ...PRIVATE_HEADERS } });
}

export function findRequest(code: string): PartnerRequest | null {
  return CODE_PATTERN.test(code) ? getRequestByCode(code) : null;
}

/** The language they switched to, or null for the payer's own. */
export function chosenLocale(query: URLSearchParams): Locale | null {
  const lang = query.get("lang");
  return lang === "en" || lang === "es" ? lang : null;
}
