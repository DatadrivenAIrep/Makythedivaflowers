// The door of the portal's pages. Every page calls requirePortal: a layout is
// not rendered again when moving between pages, so it never decides access.
import "server-only";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import type { Unread } from "@/components/partners/unread";
import { SITE } from "@/data/site";
import { PARTNER_SESSION_COOKIE, draftOwner, partnerPhoneFromToken, portalAccess, type PortalAccess } from "@/lib/partner-auth";
import { unreadCount } from "@/lib/partner-portal-view";
import { shopDateStr } from "@/lib/tv-slots";
import { locales, type Locale } from "@/types/locale";

export async function signedInPartnerPhone(): Promise<string | null> {
  return partnerPhoneFromToken((await cookies()).get(PARTNER_SESSION_COOKIE)?.value ?? "");
}

/** What the shop wrote to this person and is still unread, and when that was counted. */
export function unreadNow(homeId: string, phone: string): Unread {
  return { count: unreadCount(homeId, phone), at: new Date().toISOString() };
}

/**
 * `path` is the page's own full path, to come back to after signing in. `home`
 * is the whole partner record: never pass it to a client component. `unread` is
 * for UnreadNow: the menu lives in the layout, which keeps an old number.
 * `owner` is for the screens that keep something half written in the browser.
 */
export async function requirePortal(
  locale: string,
  slug: string,
  path: string,
): Promise<Extract<PortalAccess, { ok: true }> & { today: string; unread: Unread; owner: string }> {
  // `[locale]` takes any first segment.
  if (!hasLocale(locales, locale)) notFound();
  const today = shopDateStr(new Date());
  const access = portalAccess(await signedInPartnerPhone(), slug, today);
  if (access.ok) {
    const unread = unreadNow(access.home.id, access.phone);
    return { ...access, today, unread, owner: draftOwner(access.home.id, access.phone) };
  }
  if (access.reason === "not_found") notFound();
  redirect(`/${locale}/partners?next=${encodeURIComponent(path)}`);
}

export type PortalPageProps = { params: Promise<{ locale: Locale; slug: string }> };

/** Its own title for each section: it is what a screen reader hears on arriving. The layout says noindex. */
export async function portalPageTitle(locale: Locale, section: "home" | "new" | "orders" | "reports" | "link" | "messages"): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: "partner_portal" });
  return { title: `${t(`frame.${section}`)} · ${t("meta_title")} — ${SITE.merchantName}` };
}
