"use client";
import { useRef } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Minus, Plus } from "@phosphor-icons/react/dist/ssr";
import { PORTAL_BUTTON, PORTAL_PRIMARY } from "@/components/partners/styles";
import { SITE } from "@/data/site";
import { cn } from "@/lib/cn";
import { formatMoneyCents } from "@/lib/format";
import { MAX_LINES, MAX_QTY } from "@/lib/partner-request-limits";
import type { CatalogItem } from "@/lib/partner-request-view";
import type { RequestLine } from "@/schemas/partner-request";
import type { Locale } from "@/types/locale";

type Props = {
  locale: Locale;
  items: CatalogItem[];
  lines: RequestLine[];
  onLines: (lines: RequestLine[]) => void;
  onNext: () => void;
  /** They asked to continue without choosing anything. */
  missing: boolean;
};

const same = (line: RequestLine, productId: string, variantId: string) =>
  line.productId === productId && line.variantId === variantId;

export function OrderCatalog({ locale, items, lines, onLines, onNext, missing }: Props) {
  const t = useTranslations("partner_portal.order");
  const full = lines.length >= MAX_LINES;
  const count = lines.reduce((sum, l) => sum + l.qty, 0);
  const priceOf = (l: RequestLine) =>
    items.find((i) => i.productId === l.productId)?.variants.find((v) => v.id === l.variantId)?.priceCents ?? 0;
  const amount = lines.reduce((sum, l) => sum + l.qty * priceOf(l), 0);

  function setQty(productId: string, variantId: string, qty: number) {
    const now = lines.find((l) => same(l, productId, variantId));
    if (qty > MAX_QTY || (!now && full)) return;
    if (!now) return onLines([...lines, { productId, variantId, qty }]);
    onLines(lines.flatMap((l) => (l !== now ? [l] : qty > 0 ? [{ ...l, qty }] : [])));
  }

  if (items.length === 0) {
    return (
      <p className="mt-6 text-lg leading-relaxed">
        {t("catalog_empty")}{" "}
        <a href={SITE.phoneHref} className="whitespace-nowrap py-3 underline underline-offset-4">{SITE.phoneDisplay}</a>
      </p>
    );
  }

  return (
    <>
      <ul className="mt-6 border-t border-ink/10 md:grid md:grid-cols-2 md:gap-x-10">
        {items.map(({ productId, name, image, variants }, i) => (
          // With the text enlarged, the photo goes on its own line.
          <li key={productId} className="flex flex-wrap gap-4 border-b border-ink/10 py-4">
            <span className="relative block h-28 w-22 shrink-0 overflow-hidden rounded-lg bg-mute-100">
              {image && <Image src={image} alt="" fill sizes="88px" loading={i < 6 ? "eager" : "lazy"} className="object-cover" />}
            </span>
            <div className="flex min-w-0 flex-[1_1_11rem] flex-col gap-2">
              <p className="text-lg font-medium leading-snug [overflow-wrap:anywhere]">{name[locale]}</p>
              {variants.map(({ id, label, priceCents }) => {
                const title = variants.length > 1 ? `${name[locale]}, ${label[locale]}` : name[locale];
                const qty = lines.find((l) => same(l, productId, id))?.qty ?? 0;
                return (
                  <div key={id} className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <p className="text-base leading-snug">
                      {variants.length > 1 && <span className="block text-ink/75">{label[locale]}</span>}
                      <span className="text-lg">{formatMoneyCents(priceCents, locale)}</span>
                    </p>
                    <Amount title={title} qty={qty} blocked={qty === 0 && full} onQty={(next) => setQty(productId, id, next)} />
                  </div>
                );
              })}
            </div>
          </li>
        ))}
      </ul>
      {/* Above the sections bar on a phone. In a short window it would cover the list, so there it just comes last. */}
      <div className="z-30 -mx-5 mt-2 border-t border-ink/15 bg-bone px-5 py-3 sm:-mx-6 sm:px-6 [@media(min-height:36rem)]:sticky [@media(min-height:36rem)]:bottom-[calc(env(safe-area-inset-bottom)+4rem)] [@media(min-height:36rem)]:md:bottom-0">
        {missing && <p role="alert" className="mb-2 text-base font-medium text-error">{t("lines_missing")}</p>}
        {full && <p className="mb-2 text-base leading-snug">{t("lines_full")}</p>}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p role="status" className="text-base leading-snug">
            {count === 0 ? t("none_chosen") : t("chosen", { count, amount: formatMoneyCents(amount, locale) })}
          </p>
          <button type="button" onClick={onNext} className={cn(PORTAL_PRIMARY, "max-sm:flex-1")}>{t("next")}</button>
        </div>
      </div>
    </>
  );
}

type AmountProps = { title: string; qty: number; blocked: boolean; onQty: (qty: number) => void };

/** «Choose» becomes «+» without being replaced, so whoever tapped it keeps the focus. */
function Amount({ title, qty, blocked, onQty }: AmountProps) {
  const t = useTranslations("partner_portal.order");
  const add = useRef<HTMLButtonElement>(null);
  const round = "size-12 min-h-12 px-0";
  return (
    <div className="ml-auto flex items-center gap-1">
      {qty > 0 && (
        <button
          type="button"
          aria-label={t(qty === 1 ? "remove" : "one_less", { title })}
          onClick={() => {
            onQty(qty - 1);
            // This button goes away with the last one.
            if (qty === 1) add.current?.focus();
          }}
          className={cn(PORTAL_BUTTON, round)}
        >
          <Minus aria-hidden size={18} />
        </button>
      )}
      {qty > 0 && <span className="min-w-9 text-center text-xl font-medium">{qty}</span>}
      <button
        ref={add}
        type="button"
        aria-label={t(qty > 0 ? "one_more" : "choose_item", { title })}
        aria-disabled={blocked || qty >= MAX_QTY}
        onClick={() => onQty(qty + 1)}
        className={cn(PORTAL_BUTTON, "aria-disabled:opacity-50", qty > 0 && round)}
      >
        {qty > 0 ? <Plus aria-hidden size={18} /> : t("choose")}
      </button>
    </div>
  );
}
