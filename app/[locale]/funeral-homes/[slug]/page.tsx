// The page a family lands on from a partner funeral home's link or QR. Never
// indexed: these pages are near-identical to each other. Name and address only,
// no logo, phone or terms of the funeral home.
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/types/locale";
import { SITE } from "@/data/site";
import { SMALLER_SYMPATHY_SLUGS, SYMPATHY_PRODUCT_SLUGS } from "@/data/sympathy-pieces";
import { getActivePartnerBySlug } from "@/lib/funeral-partners";
import { formatAddressLine } from "@/lib/format";
import { RememberReferral } from "@/components/sympathy/RememberReferral";
import { SympathyProductSection } from "@/components/sympathy/SympathySmallerPieces";
import type { Partner } from "@/types/funeral-partner";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: Locale; slug: string }> };

function findPartner(slug: string): Partner | null {
  try {
    return getActivePartnerBySlug(slug);
  } catch (err) {
    console.error(JSON.stringify({ event: "referral_page_failed", slug, error: String(err) }));
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const partner = findPartner(slug);
  const robots = { index: false };
  if (!partner) return { robots };
  const t = await getTranslations({ locale, namespace: "funeral_home" });
  return { title: `${t("title", { name: partner.name })} — Diva Flowers`, robots };
}

export default async function FuneralHomePage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const partner = findPartner(slug);
  if (!partner) redirect(`/${locale}/sympathy`);
  const t = await getTranslations({ locale, namespace: "funeral_home" });
  const { street1, street2, city, state, zip } = partner.address;
  const address = formatAddressLine({
    line1: [street1, street2].filter(Boolean).join(" "),
    locality: city,
    region: state,
    postal: zip,
  });

  return (
    <main className="bg-bone text-ink">
      {partner.slug && <RememberReferral slug={partner.slug} />}
      <header className="mx-auto max-w-[var(--container-max)] px-6 pt-12 md:pt-20">
        <h1 className="max-w-3xl font-display text-4xl leading-[1.05] tracking-tighter text-ink md:text-5xl">
          {t("title", { name: partner.name })}
        </h1>
        <p className="mt-4 max-w-xl font-sans text-base leading-relaxed text-ink/75">
          {t("delivery", { address })}
        </p>
        <p className="mt-2 font-sans text-base leading-relaxed text-ink/75">
          {t.rich("call", {
            phone: SITE.phoneDisplay,
            tel: (chunks) => (
              <a href={SITE.phoneHref} className="inline-flex min-h-11 items-center text-ink underline underline-offset-4">
                {chunks}
              </a>
            ),
          })}
        </p>
        <p className="mt-2 max-w-xl font-sans text-sm leading-relaxed text-ink/75">{t("commission")}</p>
      </header>
      <SympathyProductSection locale={locale} slugs={[...SYMPATHY_PRODUCT_SLUGS, ...SMALLER_SYMPATHY_SLUGS]} />
    </main>
  );
}
