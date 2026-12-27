"use client";
import { useId, useState } from "react";
import { CaretDown } from "@phosphor-icons/react/dist/ssr";
import { useTranslations } from "next-intl";
import Card from "@/components/admin/ui/Card";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import { money } from "@/components/admin/ui/money";
import { MONEY_METHODS, type DaySummary, type MoneyMethod } from "@/lib/cash-close";
import type { PaymentKind, PaymentRowMethod } from "@/lib/payments-storage";

export type PaymentLine = {
  id: string;
  at: string;
  kind: PaymentKind;
  method: PaymentRowMethod;
  amountCents: number;
  orderNumber?: number;
  customerName?: string;
};

type Props = {
  payments: PaymentLine[];
  summary: DaySummary;
  reviewed: Set<string>;
  onToggleReviewed: (method: MoneyMethod) => void;
  timeOf: (iso: string) => string;
};

/** The day's money by method. Each one opens the payments behind its amount. */
export default function CashCollected({ payments, summary, reviewed, onToggleReviewed, timeOf }: Props) {
  const t = useTranslations("admin_cash_close");
  const id = useId();
  const [open, setOpen] = useState<ReadonlySet<MoneyMethod>>(new Set());

  // «Check» and «no method» only take up room on the days they were used.
  const methods = MONEY_METHODS.filter((m) =>
    !((m === "unknown" || m === "check") && summary.byMethod[m] === 0 && !payments.some((p) => p.method === m)));

  function toggle(m: MoneyMethod) {
    const next = new Set(open);
    if (!next.delete(m)) next.add(m);
    setOpen(next);
  }

  return (
    <Card>
      <SectionTitle large title={t("collected_title")} />
      <ul className="mt-2 divide-y divide-admin-line">
        {methods.map((m) => {
          const rows = payments.filter((p) => p.method === m);
          const isOpen = open.has(m);
          return (
            <li key={m} className="py-1.5">
              <div className="flex flex-wrap items-center gap-x-3">
                <button type="button" aria-expanded={isOpen} aria-controls={isOpen ? `${id}-${m}` : undefined} onClick={() => toggle(m)}
                  className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left">
                  <CaretDown size={14} weight="bold" aria-hidden className={`shrink-0 text-mute-500 transition-transform ${isOpen ? "" : "-rotate-90"}`} />
                  <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                    <span className="text-[15px] font-bold text-ink">{t(`method.${m}`)}</span>{" "}
                    <span className="whitespace-nowrap text-[13px] text-mute-500">{t("payments_count", { count: rows.length })}</span>
                  </span>
                </button>
                {m !== "cash" && (
                  <label className="flex min-h-11 cursor-pointer items-center gap-2 text-[13px] text-mute-600">
                    <input type="checkbox" checked={reviewed.has(m)} onChange={() => onToggleReviewed(m)}
                      aria-label={`${t("reviewed")} · ${t(`method.${m}`)}`} className="size-[18px] accent-rouge" />
                    <span>{t("reviewed")}</span>
                  </label>
                )}
                <span className="min-w-[88px] text-right font-display text-xl text-ink">{money(summary.byMethod[m])}</span>
              </div>
              {isOpen && (
                <ul id={`${id}-${m}`} className="mb-2 space-y-1.5 rounded-xl bg-admin-soft px-3 py-2.5 text-sm text-mute-600">
                  {rows.length === 0 && <li>{t("payments_count", { count: 0 })}</li>}
                  {rows.map((p) => (
                    <li key={p.id} className="flex items-baseline gap-2.5">
                      <span className="tabular-nums">{timeOf(p.at)}</span>
                      <span className="flex min-w-0 flex-1 flex-wrap gap-x-2">
                        {p.orderNumber != null && <span className="font-medium text-ink">#{p.orderNumber}</span>}
                        {p.customerName && <span className="min-w-0 [overflow-wrap:anywhere]">{p.customerName}</span>}
                        <span className="text-mute-500">{t(`kind.${p.kind}`)}</span>
                      </span>
                      <span className={`font-medium ${p.amountCents < 0 ? "text-admin-urgent-ink" : "text-ink"}`}>{money(p.amountCents)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      <div className="flex items-baseline justify-between gap-3 border-t border-ink/15 pt-3">
        <span className="text-[15px] font-bold text-ink">{t("total_collected")}</span>
        <span className="font-display text-[32px] leading-tight text-ink">{money(summary.totalCollectedCents)}</span>
      </div>
      {summary.giftCardRedeemedCents !== 0 && (
        <p className="mt-1 text-[13px] text-mute-500">{t("gift_card_used")}: {money(summary.giftCardRedeemedCents)}</p>
      )}
    </Card>
  );
}
