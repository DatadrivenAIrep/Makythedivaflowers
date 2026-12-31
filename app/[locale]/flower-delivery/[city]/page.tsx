import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import type { Locale } from "@/types/locale";
import { LOCAL_CITIES, getCity } from "@/data/local-seo";
import { SITE } from "@/data/site";
import { localeAlternates } from "@/lib/seo/alternates";
import { BreadcrumbListLD } from "@/components/seo/BreadcrumbListLD";
import { LocalServiceLD } from "@/components/seo/LocalServiceLD";
import { LocalHero } from "@/components/local/LocalHero";
import { LocalDeliveryNote } from "@/components/local/LocalDeliveryNote";
import { LocalFaq } from "@/components/local/LocalFaq";
import { LocalLinks } from "@/components/local/LocalLinks";
import { Grain } from "@/components/brand/Grain";
import { LocalShopPicks } from "@/components/local/LocalShopPicks";
import { PRODUCTS } from "@/data/products";
import { sortProducts } from "@/data/product-helpers";
import { getAllImageOverrides, applyImageOverrides } from "@/lib/product-images";
import { getAllPriceOverrides, applyPriceOverrides } from "@/lib/product-prices";
import { getSalesRanking } from "@/lib/product-sales";

export function generateStaticParams() {
  return LOCAL_CITIES.map((c) => ({ city: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale; city: string }>;
}): Promise<Metadata> {
  const { locale, city: slug } = await params;
  const city = getCity(slug);
  if (!city) return {};
  const es = locale === "es";
  // The homepage already owns "Albertson NY Florist" (SITE.metadata), so the
  // shop's own town leads with delivery instead of competing for the same title.
  const isHome = city.name === SITE.address.locality;
  const title = isHome
    ? es
      ? `Entrega de Flores en ${city.name}, NY ${city.zips[0]} | Mismo Día | Diva Flowers`
      : `Flower Delivery in ${city.name}, NY ${city.zips[0]} | Same Day | Diva Flowers`
    : es
      ? `Floristería en ${city.name}, NY | Flores a Domicilio el Mismo Día | Diva Flowers`
      : `${city.name} NY Florist | Same-Day Flower Delivery | Diva Flowers`;
  return {
    title,
    description: es
      ? `Entrega de flores el mismo día en ${city.name}, NY (${city.zips.join(", ")}). Floristería local a ${city.driveMinutes} minutos — bodas, condolencias, cumpleaños y aniversarios. Pide antes de las ${SITE.cutoffTime}.`
      : `Same-day flower delivery in ${city.name}, NY (${city.zips.join(", ")}). A local florist ${city.driveMinutes} minutes away — weddings, sympathy, birthdays and anniversaries. Order by ${SITE.cutoffTime}.`,
    alternates: localeAlternates(locale, `/flower-delivery/${slug}`),
  };
}

export default async function CityPage({
  params,
}: {
  params: Promise<{ locale: Locale; city: string }>;
}) {
  const { locale, city: slug } = await params;
  const city = getCity(slug);
  if (!city) notFound();
  setRequestLocale(locale);
  const es = locale === "es";
  const isHome = city.name === SITE.address.locality;

  // Same ranking and overridden prices as the shop's default shelf, so a town
  // page never quotes a price checkout would not charge.
  const catalog = applyImageOverrides(
    applyPriceOverrides(PRODUCTS, getAllPriceOverrides()),
    getAllImageOverrides(),
  ).filter((p) => p.active && !p.giftExtra && !p.quoteOnly && p.category !== "sympathy");
  const picks = sortProducts(catalog, "recommended", { sales: getSalesRanking() }).slice(0, 8);

  return (
    <main className="bg-bone text-ink">
      <BreadcrumbListLD
        items={[
          { name: es ? "Inicio" : "Home", href: `/${locale}` },
          { name: es ? "Entrega de flores" : "Flower delivery", href: `/${locale}/flower-delivery` },
          { name: `${city.name}, NY`, href: `/${locale}/flower-delivery/${city.slug}` },
        ]}
      />
      <LocalServiceLD locale={locale} city={city} />
      <Grain />
      <LocalHero
        locale={locale}
        city={city}
        eyebrow={es ? `Nassau County · ${city.name}` : `Nassau County · ${city.name}`}
        heading={
          es
            ? `Entrega de flores el mismo día en ${city.name}, NY`
            : `Same-day flower delivery in ${city.name}, NY`
        }
        body={
          isHome
            ? es
              ? `Nuestro taller está aquí mismo: ${SITE.address.line1}, ${city.name}. Entregamos en el pueblo o puedes recoger en tienda. Todo se diseña a mano el día que sale.`
              : `Our studio is right here: ${SITE.address.line1}, ${city.name}. We deliver across town, or you can pick up at the shop. Everything is designed by hand on the day it goes out.`
            : es
            ? `Somos una floristería con taller propio en ${SITE.address.line1}, ${SITE.address.locality} — a unos ${city.driveMinutes} minutos de ${city.name}. Todo se diseña a mano el día que sale.`
            : `We are a working studio florist at ${SITE.address.line1}, ${SITE.address.locality} — about ${city.driveMinutes} minutes from ${city.name}. Everything is designed by hand on the day it goes out.`
        }
      />
      <LocalDeliveryNote locale={locale} city={city} />
      <LocalShopPicks locale={locale} city={city} products={picks} />
      <LocalFaq locale={locale} city={city} />
      <LocalLinks locale={locale} city={city} />
    </main>
  );
}
