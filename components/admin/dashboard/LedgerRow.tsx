"use client";
import { useLocale, useTranslations } from "next-intl";
import OrderThumb from "@/components/admin/ui/OrderThumb";
import StatusTag from "@/components/admin/ui/StatusTag";
import { money } from "@/components/admin/ui/money";
import { paymentFace } from "@/components/admin/ui/payment-face";
import { FULFILLMENT_TONE } from "@/components/admin/ui/status-tones";
import { formatDate } from "@/lib/format-datetime";
import type { Order } from "@/types/order";
import { firstThumb, resolveLine } from "./product-lookup";

/** Columns on a computer; below that the row stacks. The titles in LedgerView share them. */
export const LEDGER_COLUMNS =
  "lg:grid-cols-[44px_42px_minmax(0,1.3fr)_minmax(0,1.2fr)_120px_116px_92px_96px]";

function itemSummary(order: Order, more: string): string {
  if (order.lines.length === 0) return "—";
  const first = resolveLine(order.lines[0]);
  const variantLabel = first.variantLabel ? ` · ${first.variantLabel}` : "";
  const suffix = order.lines.length > 1 ? ` + ${order.lines.length - 1} ${more}` : "";
  return first.name + variantLabel + suffix;
}

type Props = { order: Order; selected: boolean; onOpen: (id: string) => void; onToggle: (id: string) => void };

export default function LedgerRow({ order, selected, onOpen, onToggle }: Props) {
  const t = useTranslations("admin_ledger");
  const to = useTranslations("admin_orders");
  const locale = useLocale();
  const pay = paymentFace(order);
  const payText = pay.state === "deposit" ? to("payment_status_deposit")
    : pay.state === "account" ? to("on_account_short")
    : to(`payment_status.${pay.state}`);
  return (
    <li onClick={() => onOpen(order.id)}
      className={`grid cursor-pointer grid-cols-[44px_42px_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 py-3 pl-1 pr-4 transition-colors lg:items-center ${LEDGER_COLUMNS} ${
        selected ? "bg-admin-brand" : "hover:bg-admin-soft"
      }`}>
      {/* Ticking the box selects; it must not also open the order. */}
      <label onClick={(e) => e.stopPropagation()} className="row-span-3 grid size-11 cursor-pointer place-items-center lg:row-span-1">
        <input type="checkbox" checked={selected} onChange={() => onToggle(order.id)}
          aria-label={t("bulk_select_one", { order: `#${order.orderNumber ?? order.id.slice(-6)}` })}
          className="size-[18px] accent-rouge" />
      </label>
      <div className="row-span-3 lg:row-span-1"><OrderThumb src={firstThumb(order)} size="sm" /></div>
      <div className="min-w-0">
        {/* No handler of its own: the press bubbles up to the row, which opens the order. */}
        <button type="button" className="-my-3 block min-h-11 max-w-full py-3 text-left text-[15px] font-bold leading-snug text-ink [overflow-wrap:anywhere] hover:underline">
          {order.fulfillment.recipient.name}
        </button>
        <p className="text-[13px] text-mute-600">#{order.id.slice(-6)} · {t(`source_${order.source.replace("-", "_")}`)}</p>
      </div>
      <span className="text-right font-display text-xl leading-tight text-ink lg:col-start-8 lg:row-start-1">{money(order.totals.totalCents)}</span>
      <p className="col-span-2 min-w-0 text-sm text-mute-600 [overflow-wrap:anywhere] lg:col-span-1 lg:col-start-4 lg:row-start-1">{itemSummary(order, t("more"))}</p>
      <div className="col-span-2 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 lg:contents">
        <span className="lg:col-start-5 lg:row-start-1"><StatusTag tone={pay.tone}>{payText}</StatusTag></span>
        <span className="lg:col-start-6 lg:row-start-1"><StatusTag tone={FULFILLMENT_TONE[order.status]}>{to(`fulfillment_status.${order.status}`)}</StatusTag></span>
        <span className="text-[13px] text-mute-600 lg:col-start-7 lg:row-start-1">{formatDate(order.createdAt, locale)}</span>
      </div>
    </li>
  );
}
