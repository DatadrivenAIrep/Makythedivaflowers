"use client";
import { useMemo, useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import Link from "next/link";
import { ArrowLeft, MagnifyingGlass } from "@phosphor-icons/react/dist/ssr";
import Card from "@/components/admin/ui/Card";
import EmptyState from "@/components/admin/ui/EmptyState";
import PageHeading from "@/components/admin/ui/PageHeading";
import type { Product } from "@/types/product";
import type { PriceOverride } from "@/lib/price-overrides";
import type { ImageOverride } from "@/lib/product-images";
import ProductCard from "./ProductCard";

type Props = {
  products: Product[];
  initialOverrides: PriceOverride[];
  initialImageOverrides: ImageOverride[];
  initialTvVisibility: Record<string, boolean>;
};

export default function ProductPricesPage({ products, initialOverrides, initialImageOverrides, initialTvVisibility }: Props) {
  const t = useTranslations("admin_products");
  const locale = useLocale() as "en" | "es";
  const [search, setSearch] = useState("");

  const prices = useMemo(() => {
    const byProduct: Record<string, Record<string, number>> = {};
    for (const o of initialOverrides) (byProduct[o.productId] ??= {})[o.variantId] = o.priceCents;
    return byProduct;
  }, [initialOverrides]);
  const photos = useMemo(() => new Map(initialImageOverrides.map((o) => [o.productId, o.src])), [initialImageOverrides]);

  const q = search.trim().toLowerCase();
  const matches = (p: Product) =>
    !q || [p.title, ...p.variants.map((v) => v.label)].some((text) => text.en.toLowerCase().includes(q) || text.es.toLowerCase().includes(q));
  const found = new Set(products.filter(matches).map((p) => p.id));

  return (
    <div className="mx-auto flex max-w-[860px] flex-col gap-6 pb-16">
      <div>
        <Link href={`/${locale}/admin/settings`} className="inline-flex min-h-11 items-center gap-1.5 text-[15px] text-mute-600 hover:text-ink">
          <ArrowLeft size={18} aria-hidden /> {t("back")}
        </Link>
        <PageHeading title={t("title")} description={t("subtitle")} />
      </div>
      <div className="relative">
        <MagnifyingGlass size={20} aria-hidden className="absolute left-4 top-1/2 -translate-y-1/2 text-mute-600" />
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} aria-label={t("search_placeholder")} placeholder={t("search_placeholder")}
          className="min-h-12 w-full rounded-full border border-ink/15 bg-white pl-12 pr-5 text-base placeholder:text-mute-500 focus:outline-2 focus:outline-rouge" />
      </div>
      {found.size === 0 && <Card><EmptyState>{t("no_results")}</EmptyState></Card>}
      <ul className="flex flex-col gap-3">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} locale={locale} hidden={!found.has(p.id)}
            initialPrices={prices[p.id]} initialPhoto={photos.get(p.id)} initialTv={initialTvVisibility[p.id]} />
        ))}
      </ul>
    </div>
  );
}
