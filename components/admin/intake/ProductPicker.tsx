"use client";
import { useState } from "react";
import Image from "next/image";
import { useTranslations, useLocale } from "next-intl";
import { MagnifyingGlass, Plus } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Field, { FIELD } from "@/components/admin/ui/Field";
import { cn } from "@/lib/cn";
import { formatMoneyCents } from "@/lib/format";
import type { Product, ProductVariant } from "@/types/product";
import type { CartLine, CustomCartLine } from "@/types/order";

type Props = {
  products: Product[];
  onAdd: (line: CartLine) => void;
};

export default function ProductPicker({ products, onAdd }: Props) {
  const t = useTranslations("admin_intake");
  const locale = useLocale() as "en" | "es";
  const [query, setQuery] = useState("");
  const [showCustom, setShowCustom] = useState(false);
  const [custom, setCustom] = useState<Omit<CustomCartLine, "kind" | "qty">>({
    title: "",
    priceCents: 0,
    designerNotes: "",
  });

  const filtered = products.filter((p) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return p.title.en.toLowerCase().includes(q) || p.title.es.toLowerCase().includes(q);
  });

  function addCatalog(p: Product, variant: ProductVariant) {
    onAdd({ kind: "catalog", productId: p.id, variantId: variant.id, addOnIds: [], qty: 1 });
  }

  function addCustom() {
    if (!custom.title.trim() || custom.priceCents <= 0) return;
    onAdd({
      kind: "custom",
      title: custom.title,
      priceCents: custom.priceCents,
      designerNotes: custom.designerNotes || undefined,
      qty: 1,
    });
    setCustom({ title: "", priceCents: 0, designerNotes: "" });
    setShowCustom(false);
  }

  return (
    <div className="@container space-y-3">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <MagnifyingGlass size={18} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute-500" />
          <input type="search" aria-label={t("products_search_placeholder")} placeholder={t("products_search_placeholder")}
            value={query} onChange={(e) => setQuery(e.target.value)} className={cn(FIELD, "pl-10")} />
        </div>
        <AdminButton type="button" icon={Plus} aria-expanded={showCustom} onClick={() => setShowCustom((v) => !v)} className="shrink-0">
          {t("products_add_custom")}
        </AdminButton>
      </div>

      {showCustom && (
        <div className="space-y-3 rounded-xl border border-admin-line bg-admin-soft p-3">
          <div className="grid grid-cols-[2fr_1fr] gap-3">
            <Field label={t("products_custom_title_placeholder")} value={custom.title} onChange={(e) => setCustom({ ...custom, title: e.target.value })} />
            <Field label={t("products_custom_price_placeholder")} type="number" min={0} step={0.01}
              value={custom.priceCents > 0 ? (custom.priceCents / 100).toString() : ""}
              onChange={(e) => setCustom({ ...custom, priceCents: Math.round(parseFloat(e.target.value || "0") * 100) })} />
          </div>
          <Field label={t("products_custom_notes_placeholder")} value={custom.designerNotes ?? ""}
            onChange={(e) => setCustom({ ...custom, designerNotes: e.target.value })} />
          <AdminButton type="button" onClick={addCustom}>{t("products_custom_add")}</AdminButton>
        </div>
      )}

      {filtered.length === 0 && <p className="py-2 text-[15px] text-mute-600">{t("products_no_match")}</p>}
      <div className="grid max-h-[420px] grid-cols-2 gap-2.5 overflow-y-auto overscroll-contain pr-1 @min-[480px]:grid-cols-3">
        {filtered.map((p) => {
          const img = p.images[0];
          const cover = (
            <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-admin-neutral">
              {img && <Image src={img.src} alt={img.alt[locale]} fill sizes="(max-width: 1180px) 30vw, 180px" className="object-cover" />}
            </div>
          );
          const name = <div className="font-display text-[15px] leading-tight text-ink [overflow-wrap:anywhere]">{p.title[locale]}</div>;

          // One size: the whole card is the tap target, as before.
          if (p.variants.length === 1) {
            const variant = p.variants[0];
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => addCatalog(p, variant)}
                className="flex flex-col rounded-2xl border border-admin-line bg-white p-1.5 text-left transition-colors hover:border-ink"
              >
                <div className="w-full">{cover}</div>
                <div className="px-1 py-1.5">
                  {name}
                  <div className="mt-0.5 text-[13px] text-mute-600">{formatMoneyCents(variant.priceCents, locale)}</div>
                </div>
              </button>
            );
          }

          // Several sizes: the card itself does nothing — each size is its own
          // tap target, so a multi-size piece can never be added at the smallest
          // size by accident.
          return (
            <div key={p.id} className="rounded-2xl border border-admin-line bg-white p-1.5">
              {cover}
              <div className="px-1 pt-1.5">{name}</div>
              <div className="grid gap-1.5 pt-1.5">
                {p.variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => addCatalog(p, v)}
                    className="flex min-h-11 flex-wrap items-center justify-between gap-x-2 rounded-xl border border-ink/15 px-2.5 py-1 text-left text-[13px] leading-tight text-ink transition-colors hover:border-ink"
                  >
                    <span className="min-w-0 [overflow-wrap:anywhere]">{v.label[locale]}</span>{" "}
                    <span className="text-mute-600">{formatMoneyCents(v.priceCents, locale)}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
