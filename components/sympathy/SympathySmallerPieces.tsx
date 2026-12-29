import Link from "next/link";
import Image from "next/image";
import type { Locale } from "@/types/locale";
import { getPricedProducts } from "@/lib/product-prices";
import { SYMPATHY_PRODUCT_SLUGS } from "@/data/sympathy-pieces";
import { pickLocalized } from "@/types/product";
import { formatMoneyCents } from "@/lib/format";
import { startingPriceCents } from "@/data/product-helpers";
import { Reveal } from "@/components/motion/Reveal";
import { StaggerGroup, StaggerItem } from "@/components/motion/StaggerGroup";

type Localized = { en: string; es: string };
type SectionCopy = { eyebrow: Localized; title: Localized; body: Localized };

const FROM = { en: "From", es: "Desde" } as const;

const SMALLER: SectionCopy = {
  eyebrow: { en: "For the smaller gesture", es: "Para el gesto más pequeño" },
  title: {
    en: "Pieces you can send today.",
    es: "Piezas que puedes enviar hoy.",
  },
  body: {
    en: "Smaller sympathy gifts you can order online — for the friend, the colleague, the neighbor. Same-day delivery on Long Island when ordered before 2pm.",
    es: "Detalles de pésame más pequeños que puedes pedir en línea — para la amiga, la colega, la vecina. Entrega el mismo día en Long Island antes de las 2pm.",
  },
};

const STANDING: SectionCopy = {
  eyebrow: { en: "For the service", es: "Para el servicio" },
  title: {
    en: "Pieces for the service, ready to order.",
    es: "Piezas para el servicio, listas para pedir.",
  },
  body: {
    en: "Hearts, wreaths, crosses, standing sprays, and casket sprays, made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island. For a custom piece, write to us below.",
    es: "Corazones, coronas, cruces, tributos de pie y mantos fúnebres, hechos a mano en nuestra tienda y entregados en la funeraria, iglesia o casa en cualquier punto de Long Island. Para una pieza a medida, escríbenos abajo.",
  },
};

export const SMALLER_SLUGS = ["serene-lavender", "celestial-peace", "monstera-mood"];
const STANDING_SLUGS: readonly string[] = SYMPATHY_PRODUCT_SLUGS;

export function SympathySmallerPieces({ locale }: { locale: Locale }) {
  return <SympathyProductSection locale={locale} slugs={SMALLER_SLUGS} copy={SMALLER} />;
}

export function SympathyStandingPieces({ locale }: { locale: Locale }) {
  return <SympathyProductSection locale={locale} slugs={STANDING_SLUGS} copy={STANDING} />;
}

/** Without `copy` the grid stands under the page's own heading. */
export function SympathyProductSection({
  locale,
  slugs,
  copy,
}: {
  locale: Locale;
  slugs: readonly string[];
  copy?: SectionCopy;
}) {
  const products = getPricedProducts();
  const items = slugs.map((slug) => products.find((p) => p.slug === slug && p.active)).filter(
    (p): p is NonNullable<typeof p> => Boolean(p),
  );
  if (items.length === 0) return null;
  // No section heading: the cards sit right under the page's h1.
  const CardTitle = copy ? "h3" : "h2";

  return (
    <section className={copy ? "bg-bone py-20 md:py-24" : "bg-bone pb-20 pt-10 md:pb-24"}>
      <div className="mx-auto max-w-[var(--container-max)] px-6">
        {copy && (
          <Reveal as="header" className="max-w-2xl">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-mute-500">
              {copy.eyebrow[locale]}
            </p>
            <h2 className="mt-3 font-display text-4xl leading-[1] tracking-tighter text-ink md:text-5xl">
              {copy.title[locale]}
            </h2>
            <p className="mt-4 max-w-xl font-sans text-base leading-relaxed text-ink/75">
              {copy.body[locale]}
            </p>
          </Reveal>
        )}
        <StaggerGroup as="ul" className={`${copy ? "mt-12 " : ""}grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3`}>
          {items.map((p) => {
            const image = p.images[0];
            const from = formatMoneyCents(startingPriceCents(p), locale);
            return (
              <StaggerItem
                as="li"
                key={p.id}
                className="group overflow-hidden rounded-[var(--radius-bento)] border border-ink/10 bg-bone"
              >
                <Link href={`/${locale}/product/${p.slug}`} className="block">
                  <div className="relative aspect-[4/5] w-full overflow-hidden bg-mute-100">
                    {image && (
                      <Image
                        src={image.src}
                        alt={pickLocalized(image.alt, locale)}
                        fill
                        sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                      />
                    )}
                  </div>
                  <div className="flex items-baseline justify-between p-6">
                    <CardTitle className="font-display text-2xl leading-tight tracking-tight text-ink">
                      {pickLocalized(p.title, locale)}
                    </CardTitle>
                    <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-mute-500">
                      {FROM[locale]} {from}
                    </p>
                  </div>
                </Link>
              </StaggerItem>
            );
          })}
        </StaggerGroup>
      </div>
    </section>
  );
}
