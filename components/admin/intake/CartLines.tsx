"use client";
import { useLocale, useTranslations } from "next-intl";
import { X } from "@phosphor-icons/react/dist/ssr";
import OrderThumb from "@/components/admin/ui/OrderThumb";
import { money } from "@/components/admin/ui/money";
import { usePricedProducts } from "@/components/catalog/PricedCatalog";
import type { Product } from "@/types/product";
import type { CartLine } from "@/types/order";

/** What the order has so far, each with its photo, its amount and its way out. */
export default function CartLines({ products: given, lines, onChangeLines }: {
  /** Prices to show, when the page brought its own; else the ones the site holds. */
  products?: Product[];
  lines: CartLine[];
  onChangeLines: (l: CartLine[]) => void;
}) {
  const current = usePricedProducts();
  const products = given ?? current;
  const t = useTranslations("admin_intake");
  const locale = useLocale() as "en" | "es";
  function removeLine(i: number) { onChangeLines(lines.filter((_, idx) => idx !== i)); }

  if (lines.length === 0) return <p className="py-2 text-[15px] text-mute-600">{t("cart_empty")}</p>;
  return (
    <ul className="divide-y divide-admin-line border-t border-admin-line">
      {lines.map((l, i) => {
        const product = l.kind === "catalog" ? products.find((p) => p.id === l.productId) : undefined;
        const variant = l.kind === "catalog" ? product?.variants.find((v) => v.id === l.variantId) : undefined;
        const name = l.kind === "catalog" ? product?.title[locale] ?? l.productId : l.title;
        const unit = l.kind === "catalog" ? variant?.priceCents ?? 0 : l.priceCents;
        // Only worth showing when the piece comes in more than one size — otherwise
        // it is noise. With several sizes the operator has to be able to read back
        // which one was picked before the order goes out.
        const size = product && product.variants.length > 1 ? variant?.label[locale] : undefined;
        return (
          <li key={i} className="flex items-center gap-3 py-2">
            <OrderThumb src={product?.images[0]?.src ?? null} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-medium leading-tight text-ink [overflow-wrap:anywhere]">{name}</div>
              <div className="mt-0.5 text-[13px] text-mute-600">{size && `${size} · `}× {l.qty}</div>
            </div>
            <span className="shrink-0 text-right font-display text-xl text-ink">{money(unit * l.qty)}</span>
            <button type="button" aria-label={t("cart_remove", { name })} onClick={() => removeLine(i)}
              className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full text-mute-500 transition-colors hover:bg-ink/5 hover:text-ink">
              <X size={16} weight="bold" aria-hidden />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
