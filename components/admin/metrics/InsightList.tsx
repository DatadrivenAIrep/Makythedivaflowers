"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowRight, CalendarBlank, CalendarHeart, ChartPieSlice, Clock, CreditCard, Leaf, TrendDown, TrendUp, UserFocus } from "@phosphor-icons/react/dist/ssr";
import { TONE_FILL, type StatusTone } from "@/components/admin/ui/status-tones";
import type { Insight } from "@/lib/metrics-insights";
import { money } from "./format";

export type TabId = "sales" | "operations" | "customers";

/** The server's own `icon` is an emoji, for wherever there are no drawn icons. */
const LOOK: Record<string, { icon: typeof Clock; tone: StatusTone }> = {
  pending_payments: { icon: CreditCard, tone: "attention" },
  upcoming_dates: { icon: CalendarHeart, tone: "brand" },
  holiday_ahead: { icon: CalendarBlank, tone: "brand" },
  at_risk: { icon: UserFocus, tone: "attention" },
  channel_shift: { icon: ChartPieSlice, tone: "neutral" },
  peak_day: { icon: Clock, tone: "neutral" },
};

function look(i: Insight) {
  if (i.key === "insight_revenue_up") return { icon: TrendUp, tone: "good" as const };
  if (i.key === "insight_revenue_down") return { icon: TrendDown, tone: "urgent" as const };
  return LOOK[i.id] ?? { icon: Leaf, tone: "neutral" as const };
}

export default function InsightList({ insights, onTab }: { insights: Insight[]; onTab: (tab: TabId) => void }) {
  const t = useTranslations("admin_metrics");
  const text = (i: Insight) => {
    const v: Record<string, string | number> = { ...i.values };
    if (typeof i.values.amountCents === "number") v.amount = money(i.values.amountCents);
    if (i.refs.holiday) v.holiday = t(`holiday_${i.refs.holiday}`);
    if (i.refs.weekday !== undefined) v.day = t(`weekday_full_${i.refs.weekday}`);
    if (i.refs.channel) v.channel = t(`channel_${i.refs.channel}`);
    return t(i.key, v);
  };
  const row = "flex w-full items-center gap-3 py-2.5 text-left text-[15px] text-ink";
  return (
    <ul className="divide-y divide-admin-line">
      {insights.map((i) => {
        const { icon: Icon, tone } = look(i);
        const body = (
          <>
            <span aria-hidden className={`grid size-9 shrink-0 place-items-center rounded-full ${TONE_FILL[tone]}`}><Icon size={18} /></span>
            <span className="min-w-0 flex-1">{text(i)}</span>
          </>
        );
        if (i.action?.kind === "tab") {
          const tab = i.action.tab;
          return (
            <li key={i.id}>
              <button type="button" onClick={() => onTab(tab)} className={`${row} group focus-visible:outline-2 focus-visible:outline-rouge`}>
                {body}
                <ArrowRight size={18} aria-hidden className="shrink-0 text-rouge transition-transform group-hover:translate-x-0.5" />
              </button>
            </li>
          );
        }
        return (
          <li key={i.id} className={row}>
            {body}
            {i.action?.kind === "link" && (
              <Link href={i.action.href} className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-end font-medium text-rouge underline-offset-2 hover:underline">
                {t("insight_action_view")}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
