import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import type { MetricsPayload } from "@/lib/metrics-storage";
import { buttonClass } from "@/components/admin/dashboard/AdminButton";
import { DATE_ICONS } from "@/components/admin/customers/date-icons";
import { intakeHrefFor } from "@/components/admin/customers/RecipientList";
import Avatar from "@/components/admin/ui/Avatar";
import Card from "@/components/admin/ui/Card";
import EmptyState from "@/components/admin/ui/EmptyState";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import { CHART, money } from "./format";

const NAME = "inline-flex min-h-11 min-w-11 items-center font-bold text-ink [overflow-wrap:anywhere]";
const LINK = `${NAME} underline decoration-ink/25 underline-offset-[3px] hover:decoration-ink`;

export default function CustomersTab({ data, locale }: { data: MetricsPayload; locale: string }) {
  const t = useTranslations("admin_metrics");
  const c = data.customers;
  const total = c.split.newCents + c.split.returningCents || 1;
  const empty = <div className="mt-2"><EmptyState>{t("empty")}</EmptyState></div>;
  const profile = (id: string) => `/${locale}/admin/customers/${id}`;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-3">
      <Card>
        <SectionTitle title={t("split_title")} />
        <div aria-hidden className="mt-3 flex h-4 gap-0.5 overflow-hidden rounded-full bg-admin-neutral">
          <div style={{ flex: c.split.newCents / total, background: CHART.now }} />
          <div style={{ flex: c.split.returningCents / total, background: CHART.before }} />
        </div>
        <ul className="mt-3 space-y-2 text-[15px]">
          <li className="flex items-center gap-2.5"><span aria-hidden className="size-3 shrink-0 rounded-[4px]" style={{ background: CHART.now }} />{t("split_new")}: {t("split_value", { n: c.split.newBuyers, amount: money(c.split.newCents) })}</li>
          <li className="flex items-center gap-2.5"><span aria-hidden className="size-3 shrink-0 rounded-[4px]" style={{ background: CHART.before }} />{t("split_returning")}: {t("split_value", { n: c.split.returningBuyers, amount: money(c.split.returningCents) })}</li>
        </ul>
      </Card>
      <Card>
        <SectionTitle title={t("top_customers_title")} />
        {c.top.length === 0 ? empty : (
          <ol className="mt-1 divide-y divide-admin-line text-[15px]">
            {c.top.map((x) => (
              <li key={x.key} className="flex items-center gap-3 py-1">
                <Avatar name={x.name} />
                <span className="min-w-0 flex-1">{x.customerId ? <Link href={profile(x.customerId)} className={LINK}>{x.name}</Link> : <span className={NAME}>{x.name}</span>}</span>
                <span className="font-display text-lg">{money(x.cents)}</span>
              </li>
            ))}
          </ol>
        )}
      </Card>
      <Card>
        <SectionTitle title={t("at_risk_title")} />
        {c.atRisk.length === 0 ? empty : (
          <ul className="mt-1 divide-y divide-admin-line text-[15px]">
            {c.atRisk.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-3 py-1">
                <Link href={profile(x.id)} className={LINK}>{x.name}</Link>
                <span className="text-right text-[13px] text-mute-600">{t("at_risk_meta", { n: x.orderCount, amount: money(x.ltvCents) })}</span>
              </li>
            ))}
          </ul>
        )}
        {c.atRiskCount > c.atRisk.length && <p className="mt-1 text-[13px] text-mute-600">{t("at_risk_more", { n: c.atRiskCount - c.atRisk.length })}</p>}
        {c.atRiskCount > 0 && (
          <Link href={`/${locale}/admin/campaigns`} className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-[15px] font-medium text-rouge underline-offset-2 hover:underline">
            {t("at_risk_cta")} <ArrowRight size={16} weight="bold" aria-hidden />
          </Link>
        )}
      </Card>
      <div className="min-w-0 lg:col-span-3">
        <Card>
          <SectionTitle title={t("upcoming_dates_title")} />
          {c.upcomingDates.length === 0 ? empty : (
            <ul className="mt-1 divide-y divide-admin-line text-[15px]">
              {c.upcomingDates.map((d) => {
                const Icon = DATE_ICONS[d.kind];
                return (
                  <li key={d.dateId} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
                    <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-admin-brand text-admin-brand-ink"><Icon size={18} /></span>
                    <span className="min-w-0 flex-[1_1_220px]">
                      <span className="block font-bold [overflow-wrap:anywhere]">{t(`kind_${d.kind}`)}{d.label ? ` · ${d.label}` : ""}</span>
                      <span className="block text-[13px] text-mute-600">{t("date_from", { name: d.customerName })} · {d.daysUntil === 0 ? t("date_today") : t("date_in_days", { n: d.daysUntil })}</span>
                    </span>
                    <Link
                      href={intakeHrefFor(locale, d.phone, {
                        name: d.label ?? "", phone: d.recipientPhone ?? "", addresses: [], days: [],
                        orderCount: 0, lastDate: d.date, lastOrderId: "",
                      })}
                      className={buttonClass("secondary")}
                    >
                      {t("new_order")}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
