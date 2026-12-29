// The door of the portal's pages. Every page calls requirePortal: a layout is
// not rendered again when moving between pages, so it never decides access.
import "server-only";
import { hasLocale } from "next-intl";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { PARTNER_SESSION_COOKIE, partnerPhoneFromToken, portalAccess, type PortalAccess } from "@/lib/partner-auth";
import { shopDateStr } from "@/lib/tv-slots";
import { locales } from "@/types/locale";

export async function signedInPartnerPhone(): Promise<string | null> {
  return partnerPhoneFromToken((await cookies()).get(PARTNER_SESSION_COOKIE)?.value ?? "");
}

/**
 * `path` is the page's own full path, to come back to after signing in. `home`
 * is the whole partner record: never pass it to a client component.
 */
export async function requirePortal(
  locale: string,
  slug: string,
  path: string,
): Promise<Extract<PortalAccess, { ok: true }> & { today: string }> {
  // `[locale]` takes any first segment.
  if (!hasLocale(locales, locale)) notFound();
  const today = shopDateStr(new Date());
  const access = portalAccess(await signedInPartnerPhone(), slug, today);
  if (access.ok) return { ...access, today };
  if (access.reason === "not_found") notFound();
  redirect(`/${locale}/partners?next=${encodeURIComponent(path)}`);
}
