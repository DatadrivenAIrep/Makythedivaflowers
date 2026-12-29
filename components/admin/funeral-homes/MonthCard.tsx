"use client";
import { useTranslations } from "next-intl";
import { Plus } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Card from "@/components/admin/ui/Card";
import EmptyState from "@/components/admin/ui/EmptyState";
import Result, { type Outcome } from "@/components/admin/ui/Result";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import StatusTag from "@/components/admin/ui/StatusTag";
import { money } from "@/components/admin/ui/money";
import { TONE_FILL } from "@/components/admin/ui/status-tones";
import { commissionOn } from "@/lib/commission";
import type { Adjustment, MonthView, ReferredOrder } from "@/lib/commission-ledger";
import { formatDateOnly } from "@/lib/format-datetime";
import { shopDateStr } from "@/lib/tv-slots";
import type { Terms } from "@/types/funeral-partner";
import { monthName, orderRef, signedMoney, totalMoney, type Locale } from "./shared";

type Props = {
  locale: Locale;
  view: MonthView;
  /** Only the current month: what is referred and not yet earned. */
  pending?: { orders: ReferredOrder[]; terms: Terms };
  /** Only a month that is over. `blockedBy` names the month that has to be closed first. */
  close?: { blockedBy: string | null; onClose: () => void };
  /** Orders the home may have bought itself. */
  buyerIsHome: string[];
  busy: boolean;
  outcome?: Outcome | null;
  onAdjust?: () => void;
  onRemoveAdjustment: (a: Adjustment, month: string) => void;
  onOpenOrder: (orderId: string) => void;
};

const ROW = "flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-admin-line py-2 last:border-0";
const ORDER_BUTTON = "inline-flex min-h-11 min-w-0 items-center text-left font-bold text-ink underline decoration-ink/25 underline-offset-[3px] [overflow-wrap:anywhere] hover:decoration-ink";

/** The system writes its own reasons in Spanish; a person's own stay as typed. */
export function useReason() {
  const t = useTranslations("admin_funeral_homes");
  return (a: Adjustment) => {
    const number = /FC-\d+/.exec(a.reason)?.[0];
    return a.kind === "manual" || !number ? a.reason : t(`reason_${a.kind}`, { number });
  };
}

export default function MonthCard({ locale, view, pending, close, buyerIsHome, busy, outcome, onAdjust, onRemoveAdjustment, onOpenOrder }: Props) {
  const t = useTranslations("admin_funeral_homes");
  const tr = useTranslations("admin_order_referral");
  const reason = useReason();
  const name = monthName(view.month, locale);
  const title = pending ? t("month_current", { month: name }) : t("month_over", { month: name });
  // Always at the base rate, like the estimate the list shows.
  const estimate = pending
    ? commissionOn(pending.orders.reduce((sum, o) => sum + o.baseCents, 0), { ...pending.terms, thresholdCents: null })
    : 0;
  const who = (o: ReferredOrder) => o.recipientName ?? t(`kind_${o.method}`);
  const orderButton = (o: ReferredOrder) => (
    <button type="button" className={ORDER_BUTTON} onClick={() => onOpenOrder(o.orderId)}>{orderRef(o)} · {who(o)}</button>
  );
  const selfWarning = (o: ReferredOrder) => buyerIsHome.includes(o.orderId) && (
    <p className={`mb-1 rounded-xl px-3 py-2 text-[13px] font-bold ${TONE_FILL.attention}`}>{tr("buyer_is_home")}</p>
  );
  const figures: [string, string][] = [
    [t("sales"), money(view.salesCents)],
    [t("commission"), money(view.commissionCents)],
    ...(view.adjustments.length > 0
      ? [[t("adjustments"), totalMoney(view.adjustmentsCents)], [t("total"), totalMoney(view.totalCents)]] as [string, string][]
      : []),
  ];

  return (
    <section aria-label={title}>
      <Card>
        <SectionTitle title={title} />
        <Result outcome={outcome} />
        <dl className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {figures.map(([label, value]) => (
            <div key={label}>
              <dt className="text-[13px] text-mute-500">{label}</dt>
              <dd className="font-display text-xl text-ink">{value}</dd>
            </div>
          ))}
        </dl>

        {pending && (
          <div className="mt-3 rounded-xl bg-admin-soft px-3 py-2.5 text-[15px]">
            <p className="text-ink">{t("pending_label", { count: pending.orders.length })} <span className="font-display text-lg">~{money(estimate)}</span></p>
            <p className="text-[13px] text-mute-600">{t("pending_why")}</p>
          </div>
        )}

        {view.lines.length === 0 && view.adjustments.length === 0 && !pending?.orders.length
          ? <div className="mt-3"><EmptyState>{t("month_empty")}</EmptyState></div>
          : (
            <ul className="mt-2 text-[15px]">
              {view.lines.map((l) => (
                <li key={l.orderId} className={ROW}>
                  <div className="min-w-0 flex-[1_1_220px]">
                    {orderButton(l)}
                    <p className="flex flex-wrap items-center gap-2 text-[13px] text-mute-600">
                      {t("line_confirmed", { date: formatDateOnly(shopDateStr(new Date(l.confirmedAt as string)), locale) })} · {t(`via_${l.via}`)}
                      {l.late && <StatusTag tone="attention">{t("line_late")}</StatusTag>}
                    </p>
                    {selfWarning(l)}
                  </div>
                  <p className="ml-auto text-right text-mute-600">
                    {t("line_base", { amount: money(l.baseCents) })}<br />
                    <span className="font-bold text-ink">{t("line_commission", { amount: money(l.commissionCents) })}</span>
                  </p>
                </li>
              ))}
              {pending?.orders.map((o) => (
                <li key={o.orderId} className={ROW}>
                  <div className="min-w-0 flex-[1_1_220px]">
                    {orderButton(o)}
                    <p className="text-[13px] text-mute-600">
                      {t(o.hasBalance ? (o.delivered ? "waiting_payment" : "waiting_both") : "waiting_delivery")} · {t(`via_${o.via}`)}
                    </p>
                    {selfWarning(o)}
                  </div>
                  <p className="ml-auto text-right text-mute-600">{t("line_base", { amount: money(o.baseCents) })}</p>
                </li>
              ))}
              {view.adjustments.map((a) => (
                <li key={a.id} className={ROW}>
                  <p className="min-w-0 flex-[1_1_220px] text-ink [overflow-wrap:anywhere]">{reason(a)}</p>
                  <span className="ml-auto whitespace-nowrap font-bold">{signedMoney(a.amountCents)}</span>
                  {/* The others are the system's: a carried balance or a correction. */}
                  {a.kind === "manual" && (
                    <AdminButton variant="ghost" disabled={busy} aria-label={`${t("remove")} ${a.reason}`} onClick={() => onRemoveAdjustment(a, view.month)}>{t("remove")}</AdminButton>
                  )}
                </li>
              ))}
            </ul>
          )}

        {(onAdjust || close) && (
          <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
            {close?.blockedBy && <p className="mr-auto text-[13px] text-mute-600">{t("close_first", { month: close.blockedBy })}</p>}
            {onAdjust && <AdminButton icon={Plus} disabled={busy} onClick={onAdjust}>{t("add_adjustment")}</AdminButton>}
            {close && <AdminButton variant="primary" disabled={busy || !!close.blockedBy} onClick={close.onClose}>{t("close_month", { month: name })}</AdminButton>}
          </div>
        )}
      </Card>
    </section>
  );
}
