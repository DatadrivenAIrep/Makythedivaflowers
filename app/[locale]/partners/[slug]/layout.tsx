import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PortalShell } from "@/components/partners/PortalShell";
import { SITE } from "@/data/site";
import { formatDateOnly } from "@/lib/format-datetime";
import { portalAccess } from "@/lib/partner-auth";
import { signedInPartnerPhone, unreadNow } from "@/lib/partner-page";
import { portalLastDay } from "@/lib/partner-people";
import { shopDateStr } from "@/lib/tv-slots";
import type { Partner } from "@/types/funeral-partner";
import type { Locale } from "@/types/locale";

type Props = { children: React.ReactNode; params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "partner_portal" });
  return { title: `${t("meta_title")} — ${SITE.merchantName}`, robots: { index: false, follow: false } };
}

/** Draws the frame only. Without access there is no frame, and the page answers for itself. */
export default async function PortalLayout({ children, params }: Props) {
  const { locale, slug } = await params;
  const access = portalAccess(await signedInPartnerPhone(), slug, shopDateStr(new Date()));
  if (!access.ok) {
    return <main lang={locale} className="flex min-h-[100dvh] items-center justify-center bg-bone px-5 py-16 text-ink sm:px-6">{children}</main>;
  }

  const notice = await agreementNotice(access.home, locale as Locale);
  return (
    <PortalShell locale={locale as Locale} home={{ slug, name: access.home.name }} homes={access.homes} unread={unreadNow(access.home.id, access.phone)}>
      {notice && (
        <p className="mb-8 rounded-2xl bg-mute-100 px-5 py-4 text-base leading-relaxed text-mute-700">{notice}</p>
      )}
      {children}
    </PortalShell>
  );
}

async function agreementNotice(home: Partner, locale: Locale): Promise<string | null> {
  const t = await getTranslations({ locale, namespace: "partner_portal.notice" });
  if (home.status === "paused") return t("paused");
  if (home.status !== "ended" || !home.endedOn) return null;
  return t("ended", {
    date: formatDateOnly(home.endedOn, locale),
    until: formatDateOnly(portalLastDay(home.endedOn), locale),
  });
}
