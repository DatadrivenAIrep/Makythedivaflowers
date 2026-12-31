import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { PartnerSignIn } from "@/components/partners/PartnerSignIn";
import { PortalBrand } from "@/components/partners/PortalBrand";
import { PortalLanguage } from "@/components/partners/PortalLanguage";
import { SITE } from "@/data/site";
import { safePartnerNext } from "@/lib/partner-next";
import { signedInPartnerPhone } from "@/lib/partner-page";
import { homesForPhone } from "@/lib/partner-people";
import { shopDateStr } from "@/lib/tv-slots";
import { twilioPhoneNumber } from "@/lib/twilio-config";
import { locales, type Locale } from "@/types/locale";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ next?: string | string[] }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "partner_portal" });
  return { title: `${t("meta_title")} — ${SITE.merchantName}`, robots: { index: false, follow: false } };
}

export default async function PartnerSignInPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!hasLocale(locales, locale)) notFound();
  setRequestLocale(locale);
  const { next: asked } = await searchParams;
  const next = typeof asked === "string" ? safePartnerNext(asked) : null;

  const phone = await signedInPartnerPhone();
  const homes = phone ? homesForPhone(phone, shopDateStr(new Date())) : [];
  if (homes.length > 0) {
    const theirs = next && homes.some((h) => h.slug === next.split("/")[3]);
    // In this page's language, which they may have switched since.
    redirect(theirs ? `/${locale}${next.slice(3)}` : `/${locale}/partners/${homes[0].slug}`);
  }

  const t = await getTranslations({ locale, namespace: "partner_portal" });
  return (
    <div lang={locale} className="min-h-[100dvh] bg-bone text-ink">
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-5 py-3 sm:px-6">
        <PortalBrand />
        <PortalLanguage locale={locale} />
      </header>
      <main className="mx-auto max-w-md px-5 pb-16 pt-10 sm:px-6 md:pt-20">
        <p className="text-base text-ink/70">{t("sign_in.eyebrow")}</p>
        <h1 className="mb-8 mt-2 font-display text-4xl leading-[1.05] tracking-tighter md:text-5xl">{t("sign_in.title")}</h1>
        <PartnerSignIn locale={locale} next={next} textsFrom={twilioPhoneNumber() || null} />
      </main>
    </div>
  );
}
