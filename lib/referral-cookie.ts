import type { ReferralVia } from "@/types/funeral-partner";

export const REFERRAL_COOKIE = "diva_ref";
export const REFERRAL_DAYS = 30;

type LinkVia = Extract<ReferralVia, "web" | "qr">;
type CookieReferral = { slug: string; via: LinkVia; at: Date };

const WINDOW_MS = REFERRAL_DAYS * 86_400_000;
const VALUE_RE = /^([A-Za-z0-9-]+)\.(web|qr)\.(\d+)$/;

export function encodeReferral(slug: string, via: LinkVia, now: Date): string {
  return `${slug}.${via}.${Math.floor(now.getTime() / 1000)}`;
}

function parseValue(raw: string, now: Date): CookieReferral | null {
  let value: string;
  try {
    value = decodeURIComponent(raw);
  } catch {
    return null;
  }
  const match = VALUE_RE.exec(value);
  if (!match) return null;
  const at = new Date(Number(match[3]) * 1000);
  const age = now.getTime() - at.getTime();
  // A click from the future, or an unreadable date (NaN), is not a click.
  if (!(age >= 0 && age <= WINDOW_MS)) return null;
  return { slug: match[1], via: match[2] as LinkVia, at };
}

/** Reads a raw Cookie header. A repeated name keeps the latest click that is still good. */
export function readReferral(cookieHeader: string | null, now: Date): CookieReferral | null {
  let latest: CookieReferral | null = null;
  for (const pair of (cookieHeader ?? "").split(";")) {
    const eq = pair.indexOf("=");
    if (eq < 0 || pair.slice(0, eq).trim() !== REFERRAL_COOKIE) continue;
    const found = parseValue(pair.slice(eq + 1).trim(), now);
    if (found && (!latest || found.at > latest.at)) latest = found;
  }
  return latest;
}
