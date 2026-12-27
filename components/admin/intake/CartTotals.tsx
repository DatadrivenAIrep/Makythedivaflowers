"use client";
import { useId, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowCounterClockwise, PencilSimple } from "@phosphor-icons/react/dist/ssr";
import { FIELD } from "@/components/admin/ui/Field";
import { money, readAmount } from "@/components/admin/ui/money";
import { usePricedProducts } from "@/components/catalog/PricedCatalog";
import type { Product } from "@/types/product";
import { cn } from "@/lib/cn";
import { cartSubtotalCents } from "@/lib/cart-helpers";
import { computeOrderTotals, computeDeliveryCentsForAddress } from "@/lib/totals";
import type { CartLine, OrderTotals } from "@/types/order";

type Props = {
  /** Prices to add up with, when the page brought its own; else the ones the site holds. */
  products?: Product[];
  lines: CartLine[];
  fulfillmentMethod: "in-store" | "delivery" | "pickup";
  deliveryZip: string;
  deliveryCity: string;
  override: Partial<OrderTotals>;
  onOverride: (next: Partial<OrderTotals>) => void;
  /** Tax-exempt order: tax is $0 and can't be overridden (mirrors resolveOrderTotals). */
  taxExempt?: boolean;
  /** Discount/tip already on the order (edit form); an override on either still wins. */
  baseDiscountCents?: number;
  baseTipCents?: number;
};

/** One amount of the bill. Staff can type over it; then it reads in rouge and can go back to the calculated one. */
function AmountRow({ label, cents, computed, unset, large, testId, onSet, onClear }: {
  label: string; cents: number; computed: number;
  /** Could not be calculated: these words stand where the amount would. */
  unset?: string;
  large?: boolean; testId?: string;
  onSet: (v: number) => void; onClear: () => void;
}) {
  const t = useTranslations("admin_intake");
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const shown = unset ? "" : (cents / 100).toFixed(2);
  const overridden = !unset && cents !== computed;
  function commit() {
    const v = readAmount(draft ?? "");
    // Opened and left as it was: not a change, so the amount keeps following the order.
    if (draft !== shown && v !== null) onSet(v);
    setDraft(null);
  }
  return (
    <div className={cn("flex min-h-11 items-center justify-between gap-3", unset && "text-admin-attention-ink", large && "font-display text-xl text-ink")}>
      <span id={`${id}-label`}>{label}</span>
      {draft !== null ? (
        <input
          autoFocus
          inputMode="decimal"
          aria-labelledby={`${id}-label`}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => { if (e.key === "Enter") commit(); if (e.key === "Escape") setDraft(null); }}
          className={cn(FIELD, "w-32 text-right font-sans")}
        />
      ) : (
        <span className="flex items-center">
          {overridden && (
            <button type="button" onClick={onClear} aria-label={t("totals_restore", { label })} title={t("totals_restore", { label })}
              className="grid size-11 place-items-center rounded-full text-mute-600 transition-colors hover:bg-ink/5 hover:text-ink">
              <ArrowCounterClockwise size={16} weight="bold" aria-hidden />
            </button>
          )}
          <button type="button" aria-labelledby={`${id}-label ${id}-amount`} onClick={() => setDraft(shown)}
            className={cn("-mr-2 inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-right transition-colors hover:bg-ink/5",
              overridden && "font-medium text-rouge", unset && "font-medium underline underline-offset-4")}>
            <span id={`${id}-amount`} data-testid={testId} className={large ? "text-[32px] leading-none tracking-[-0.02em]" : ""}>{unset ?? money(cents)}</span>
            <PencilSimple size={16} aria-hidden className="shrink-0 text-mute-500" />
          </button>
        </span>
      )}
    </div>
  );
}

/** An amount nobody edits here. Lines up with the ones that carry a pencil. */
function FixedRow({ label, amount, className }: { label: string; amount: string; className?: string }) {
  return (
    <div className={cn("flex min-h-11 items-center justify-between gap-3 pr-6", className)}>
      <span>{label}</span>
      <span>{amount}</span>
    </div>
  );
}

export default function CartTotals({
  products: given, lines, fulfillmentMethod, deliveryZip, deliveryCity, override, onOverride,
  taxExempt = false, baseDiscountCents = 0, baseTipCents = 0,
}: Props) {
  const current = usePricedProducts();
  const products = given ?? current;
  const t = useTranslations("admin_intake");
  const tx = useTranslations("admin_tax_exempt");
  const resolvedDelivery = useMemo(
    () => (fulfillmentMethod === "delivery" ? computeDeliveryCentsForAddress({ zip: deliveryZip, city: deliveryCity }) : 0),
    [fulfillmentMethod, deliveryZip, deliveryCity],
  );
  const computed = useMemo(
    () => computeOrderTotals(cartSubtotalCents(lines, products), resolvedDelivery ?? 0, 0, 0, { taxExempt }),
    [lines, products, resolvedDelivery, taxExempt],
  );
  // Cascade: overriding subtotal/delivery flows into tax + total (matches the
  // server's resolveOrderTotals). Only an explicit override on a field pins it.
  const subtotalCents = override.subtotalCents ?? computed.subtotalCents;
  const deliveryCents = override.deliveryCents ?? computed.deliveryCents;
  // Discount/tip: the override wins, else the order's own (edit form; 0 on
  // intake). Kept in the cascade so this mirrors the server's
  // resolveOrderTotals rather than drifting from it.
  const recomputed = computeOrderTotals(
    subtotalCents,
    deliveryCents,
    override.discountCents ?? baseDiscountCents,
    override.tipCents ?? baseTipCents,
    { taxExempt },
  );
  const discountCents = recomputed.discountCents;
  const tipCents = recomputed.tipCents;
  const taxCents = taxExempt ? 0 : (override.taxCents ?? recomputed.taxCents);
  const totalCents =
    override.totalCents ?? subtotalCents + deliveryCents - discountCents + taxCents + tipCents;
  const totals: OrderTotals = {
    subtotalCents,
    deliveryCents,
    discountCents,
    tipCents,
    taxCents,
    totalCents,
  };
  // "natural[k]" = value each field would show without an override ON ITSELF, so
  // the rouge/reset indicator only marks explicitly-overridden fields.
  const natural: OrderTotals = {
    subtotalCents: computed.subtotalCents,
    deliveryCents: computed.deliveryCents,
    discountCents,
    tipCents,
    taxCents: recomputed.taxCents,
    totalCents: subtotalCents + deliveryCents - discountCents + taxCents + tipCents,
  };
  const set = (k: keyof OrderTotals) => (v: number) => onOverride({ ...override, [k]: v });
  const clear = (k: keyof OrderTotals) => () => { const n = { ...override }; delete n[k]; onOverride(n); };

  const row = (label: string, k: keyof OrderTotals) => (
    <AmountRow label={label} cents={totals[k]} computed={natural[k]} onSet={set(k)} onClear={clear(k)} />
  );

  const deliveryUnresolved =
    fulfillmentMethod === "delivery" && resolvedDelivery === null && override.deliveryCents === undefined;

  return (
    <div className="text-[15px] text-mute-600">
      {row(t("totals_subtotal"), "subtotalCents")}
      {deliveryUnresolved ? (
        <div className="-mx-3 rounded-xl bg-admin-attention px-3 pb-2.5 text-admin-attention-ink">
          <AmountRow label={t("totals_delivery")} cents={0} computed={0} unset={t("totals_delivery_unresolved")} onSet={set("deliveryCents")} onClear={clear("deliveryCents")} />
          <p className="text-[13px]">{t("totals_delivery_unresolved_hint")}</p>
        </div>
      ) : row(t("totals_delivery"), "deliveryCents")}
      {discountCents > 0 && <FixedRow label={t("totals_discount")} amount={`−${money(discountCents)}`} className="text-admin-good-ink" />}
      {tipCents > 0 && <FixedRow label={t("totals_tip")} amount={money(tipCents)} />}
      {taxExempt ? <FixedRow label={t("totals_tax")} amount={`${money(0)} · ${tx("exempt_row")}`} /> : row(t("totals_tax"), "taxCents")}
      <div className="mt-1 border-t border-admin-line pt-2">
        <AmountRow large testId="order-total" label={t("totals_total")} cents={totals.totalCents} computed={natural.totalCents} onSet={set("totalCents")} onClear={clear("totalCents")} />
      </div>
    </div>
  );
}
