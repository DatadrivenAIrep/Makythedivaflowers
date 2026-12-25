import Link from "next/link";
import type { Locale } from "@/types/locale";
import type { Product } from "@/types/product";
import type { LocalCity } from "@/data/local-seo";
import { SITE } from "@/data/site";
import { findDeliveryZoneByZip } from "@/lib/delivery-zones";
import { formatMoneyCents } from "@/lib/format";
import { ProductGrid } from "@/components/product/ProductGrid";

const CATEGORIES: { href: string; label: { en: string; es: string } }[] = [
  { href: "/shop/arrangements", label: { en: "Arrangements", es: "Arreglos" } },
  { href: "/shop/roses", label: { en: "Roses", es: "Rosas" } },
  { href: "/shop/bouquets", label: { en: "Bouquets", es: "Ramos" } },
  { href: "/shop/exotic", label: { en: "Exotic flowers", es: "Flores exóticas" } },
  { href: "/shop/plants", label: { en: "Plants", es: "Plantas" } },
  { href: "/sympathy", label: { en: "Sympathy", es: "Condolencias" } },
];

/**
 * What a town page was missing: something to buy. The hub pages described
 * delivery but showed no flowers and no fee, so a "florist in Mineola" search
 * landed on text only (Search Console, Dec 2026: position ~24). The fee comes
 * from the same zone table checkout charges, so it cannot drift.
 */
export function LocalShopPicks({
  locale,
  city,
  products,
  heading,
  intro,
}: {
  locale: Locale;
  city: LocalCity;
  products: Product[];
  /** Override for occasion pages, e.g. "Valentine's Day flowers for Roslyn". */
  heading?: string;
  intro?: string;
}) {
  const es = locale === "es";
  const zone = findDeliveryZoneByZip(city.zips[0]);
  const fee = zone
    ? zone.priceCentsMax
      ? `${formatMoneyCents(zone.priceCents, locale)}–${formatMoneyCents(zone.priceCentsMax, locale)}`
      : formatMoneyCents(zone.priceCents, locale)
    : null;

  return (
    <section className="border-t border-ink/10">
      <div className="mx-auto max-w-[var(--container-max)] px-6 pt-20 md:pt-24">
        <h2 className="font-display text-3xl leading-tight tracking-tight md:text-4xl">
          {heading ??
            (es ? `Flores para enviar a ${city.name} hoy` : `Flowers to send to ${city.name} today`)}
        </h2>
        <p className="mt-4 max-w-2xl font-sans text-lg leading-relaxed text-ink/80">
          {intro ??
            (es
              ? `Los arreglos más pedidos de la tienda, hechos a mano en ${SITE.address.locality}.`
              : `The shop's most-ordered arrangements, made by hand in ${SITE.address.locality}.`)}{" "}
          {fee &&
            (es
              ? `La entrega en ${city.name} (${city.zips.join(", ")}) cuesta ${fee}; pide antes de las ${SITE.cutoffTime} para recibir el mismo día.`
              : `Delivery to ${city.name} (${city.zips.join(", ")}) is ${fee}; order by ${SITE.cutoffTime} for same-day.`)}
        </p>
      </div>
      <div className="mx-auto max-w-[var(--container-max)] px-6">
        <ProductGrid products={products} locale={locale} priorityCount={0} />
      </div>
      <div className="mx-auto max-w-[var(--container-max)] px-6 pb-20 md:pb-24">
        <ul className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <li key={c.href}>
              <Link
                href={`/${locale}${c.href}`}
                className="inline-block rounded-full border border-ink/15 px-4 py-2 font-sans text-sm text-ink/75 transition-[border-color,color] [transition-duration:var(--motion-fast)] hover:border-ink/40 hover:text-ink"
              >
                {c.label[locale]}
              </Link>
            </li>
          ))}
          <li>
            <Link
              href={`/${locale}/shop`}
              className="inline-block rounded-full bg-ink px-4 py-2 font-sans text-sm text-bone"
            >
              {es ? "Ver toda la tienda →" : "Shop all flowers →"}
            </Link>
          </li>
        </ul>
      </div>
    </section>
  );
}
