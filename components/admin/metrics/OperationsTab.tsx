import { useTranslations } from "next-intl";
import type { MetricsPayload } from "@/lib/metrics-storage";
import { peakDay } from "@/lib/metrics/operations";
import Card from "@/components/admin/ui/Card";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import HeatmapGrid from "./Heatmap";
import UpcomingLoad from "./UpcomingLoad";

export default function OperationsTab({ data, locale }: { data: MetricsPayload; locale: string }) {
  const t = useTranslations("admin_metrics");
  const peak = peakDay(data.operations.heatmap);
  return (
    <div className="grid items-start gap-4 lg:grid-cols-3">
      <div className="min-w-0 lg:col-span-2">
        <Card>
          <SectionTitle title={t("heatmap_title")} />
          <div className="-mx-1 mt-3 overflow-x-auto"><HeatmapGrid heatmap={data.operations.heatmap} /></div>
          {peak && <p className="mt-3 text-[15px] text-mute-600">{t("heatmap_peak", { day: t(`weekday_full_${peak.weekday}`) })}</p>}
        </Card>
      </div>
      <Card>
        <SectionTitle title={t("upcoming_title")} />
        <div className="mt-3"><UpcomingLoad days={data.operations.upcoming} locale={locale} /></div>
      </Card>
    </div>
  );
}
