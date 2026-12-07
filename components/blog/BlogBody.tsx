import Link from "next/link";
import type { BlogBlock } from "@/data/blog/types";
import type { Locale } from "@/types/locale";
import type { Product } from "@/types/product";
import { ProductGrid } from "@/components/product/ProductGrid";
import { RichText, resolveHref } from "./RichText";

/** Text blocks sit in a reading column; product rows break out to the page width. */
const COLUMN = "mx-auto max-w-3xl px-4 sm:px-6";

type Props = {
  blocks: BlogBlock[];
  locale: Locale;
  /** The priced catalog, by slug. */
  catalog: Map<string, Product>;
};

export function BlogBody({ blocks, locale, catalog }: Props) {
  return (
    <div className="space-y-6 text-base leading-relaxed text-ink/80 sm:text-lg">
      {blocks.map((block, i) => {
        switch (block.type) {
          case "p":
            return (
              <p key={i} className={COLUMN}>
                <RichText text={block.text[locale]} locale={locale} />
              </p>
            );
          case "h2":
            return (
              <h2 key={i} className={`${COLUMN} pt-6 font-display text-3xl leading-tight tracking-tight text-ink sm:text-4xl`}>
                <RichText text={block.text[locale]} locale={locale} />
              </h2>
            );
          case "list": {
            const Tag = block.ordered ? "ol" : "ul";
            return (
              <div key={i} className={COLUMN}>
                <Tag className={`space-y-3 pl-6 marker:text-rouge ${block.ordered ? "list-decimal" : "list-disc"}`}>
                  {block.items.map((item) => (
                    <li key={item.en} className="pl-1">
                      <RichText text={item[locale]} locale={locale} />
                    </li>
                  ))}
                </Tag>
              </div>
            );
          }
          case "tip":
            return (
              <div key={i} className={COLUMN}>
                <aside className="rounded-2xl border-l-2 border-rouge bg-rouge/[0.06] px-6 py-5">
                  <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-rouge">
                    <RichText text={block.title[locale]} locale={locale} />
                  </p>
                  <p className="mt-2 text-base text-ink/80">
                    <RichText text={block.text[locale]} locale={locale} />
                  </p>
                </aside>
              </div>
            );
          case "products": {
            const picks = block.slugs.map((s) => catalog.get(s)).filter((p): p is Product => Boolean(p));
            if (picks.length === 0) return null;
            return (
              <section key={i} className="mx-auto max-w-[var(--container-max)] px-4 py-6 sm:px-6">
                <h2 className="mb-6 font-display text-2xl leading-tight tracking-tight text-ink sm:text-3xl">
                  {block.title[locale]}
                </h2>
                {/* Phones swipe through the picks; a column of full-height cards would bury the article. */}
                <ProductGrid
                  products={picks}
                  locale={locale}
                  priorityCount={0}
                  campaign="blog"
                  className="-mx-4 flex snap-x snap-mandatory scroll-pl-4 gap-x-4 overflow-x-auto px-4 sm:-mx-6 sm:scroll-pl-6 sm:px-6 md:mx-0 md:grid md:grid-cols-4 md:gap-x-6 md:overflow-visible md:px-0"
                  itemClassName="w-[62vw] shrink-0 snap-start sm:w-[40vw] md:w-auto"
                />
              </section>
            );
          }
          case "cta":
            return (
              <div key={i} className={`${COLUMN} pt-4`}>
                <div className="rounded-2xl bg-ink px-6 py-8 text-bone sm:px-10">
                  <p className="font-display text-2xl leading-snug tracking-tight sm:text-3xl">
                    <RichText text={block.text[locale]} locale={locale} />
                  </p>
                  <Link
                    href={resolveHref(block.href, locale)}
                    className="mt-6 inline-flex items-center rounded-full bg-bone px-6 py-3 font-sans text-sm font-medium text-ink transition hover:opacity-90"
                  >
                    {block.label[locale]}
                  </Link>
                </div>
              </div>
            );
        }
      })}
    </div>
  );
}
