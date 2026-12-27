"use client";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { METRICS_RANGES, type Delta, type MetricsRange } from "@/lib/metrics/period";
import type { MetricsPayload } from "@/lib/metrics-storage";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Card from "@/components/admin/ui/Card";
import Choices from "@/components/admin/ui/Choices";
import Notice from "@/components/admin/ui/Notice";
import PageHeading from "@/components/admin/ui/PageHeading";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import StatBand from "@/components/admin/ui/StatBand";
import DeltaNote from "./DeltaNote";
import SalesTrendChart from "./SalesTrendChart";
import InsightList, { type TabId } from "./InsightList";
import SalesTab from "./SalesTab";
import OperationsTab from "./OperationsTab";
import CustomersTab from "./CustomersTab";
import { money } from "./format";

type Props = { locale: string; initial: MetricsPayload };

const TABS: { id: TabId; key: string }[] = [
  { id: "sales", key: "tab_sales" },
  { id: "operations", key: "tab_operations" },
  { id: "customers", key: "tab_customers" },
];

export default function MetricsView({ locale, initial }: Props) {
  const t = useTranslations("admin_metrics");
  const [data, setData] = useState<MetricsPayload>(initial);
  const [range, setRange] = useState<MetricsRange>(initial.range);
  const [tab, setTab] = useState<TabId>("sales");
  const [loading, setLoading] = useState(false);
  /** The period that could not be loaded, so «try again» asks for that one. */
  const [failed, setFailed] = useState<MetricsRange | null>(null);
  const latest = useRef(0);

  async function pick(r: MetricsRange) {
    const id = ++latest.current;
    const shownRange = data.range; // the period of the data on screen when this request starts
    setRange(r);
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/metrics?range=${r}&locale=${locale}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const next = (await res.json()) as MetricsPayload;
      if (id !== latest.current) return; // a newer request superseded this one
      setData(next);
      setFailed(null);
      setLoading(false);
    } catch {
      if (id !== latest.current) return;
      setRange(shownRange); // pills must match the data actually shown
      setFailed(r);
      setLoading(false);
    }
  }

  function openTab(id: TabId) {
    setTab(id);
    document.getElementById("metrics-tabs")?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  }

  const k = data.kpis;
  const panelId = (id: TabId) => `panel-${id}`;
  const vsPrev = (d: Delta) => <><DeltaNote delta={d} />{d.kind === "pct" && ` ${t("delta_vs_prev")}`}</>;
  return (
    <div className="mx-auto max-w-[1152px] pb-8 pt-2 sm:pt-4">
      <PageHeading wide title={t("title")} actions={
        <Choices look="segmented" label={t("range_label")} value={range} onChange={(r) => void pick(r)}
          options={METRICS_RANGES.map((r) => ({ id: r, label: t(`range_${r}`) }))} />
      } />

      {failed && (
        <div className="mt-5">
          <Notice action={<AdminButton onClick={() => void pick(failed)}>{t("retry")}</AdminButton>}>{t("load_error")}</Notice>
        </div>
      )}

      <div className={`mt-5 flex flex-col gap-4 transition-opacity ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
        <StatBand items={[
          { id: "revenue", label: t("kpi_revenue"), value: money(k.revenue.value), note: vsPrev(k.revenue.delta) },
          { id: "orders", label: t("kpi_orders"), value: String(k.orders.value), note: vsPrev(k.orders.delta) },
          { id: "aov", label: t("kpi_aov"), value: money(k.aov.value), note: vsPrev(k.aov.delta) },
          { id: "new_customers", label: t("kpi_new_customers"), value: String(k.newCustomers.value), note: vsPrev(k.newCustomers.delta) },
          { id: "pending", label: t("kpi_pending"), value: money(k.pendingCents + k.houseAccountsCents), href: `/${locale}/admin/accounts`,
            note: t("kpi_pending_sub", { n: k.pendingCount, amount: money(k.houseAccountsCents) }) },
        ]} />

        <div className="grid items-start gap-4 lg:grid-cols-[1.7fr_1fr]">
          <Card><SalesTrendChart points={data.trend} granularity={data.period.granularity} locale={locale} /></Card>
          <Card>
            <SectionTitle title={t("insights_title")} />
            <InsightList insights={data.insights} onTab={openTab} />
          </Card>
        </div>

        <div id="metrics-tabs" className="scroll-mt-24 pt-2">
          <Choices look="segmented" as="tabs" label={t("title")} value={tab} onChange={setTab} panelId={panelId}
            options={TABS.map((x) => ({ id: x.id, label: t(x.key) }))} />
        </div>
        <div id={panelId(tab)} role="tabpanel" aria-labelledby={`${panelId(tab)}-tab`}>
          {tab === "sales" && <SalesTab data={data} locale={locale} />}
          {tab === "operations" && <OperationsTab data={data} locale={locale} />}
          {tab === "customers" && <CustomersTab data={data} locale={locale} />}
        </div>
      </div>
    </div>
  );
}
