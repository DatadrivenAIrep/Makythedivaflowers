import { useTranslations } from "next-intl";
import Card from "@/components/admin/ui/Card";
import EmptyState from "@/components/admin/ui/EmptyState";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import type { FeedEvent } from "./useDashboardPolling";

type Props = { events: FeedEvent[]; loaded: boolean; timeOf: (iso: string) => string; onOpen: (orderId: string) => void };

export default function ActivityFeed({ events, loaded, timeOf, onOpen }: Props) {
  const t = useTranslations("admin_dashboard");
  return (
    <section>
      <Card className="space-y-1">
        <SectionTitle title={t("feed")} note={loaded ? `${events.length} ${t("events")}` : undefined} />
        {events.length === 0 ? <EmptyState loaded={loaded}>{t("no_recent_activity")}</EmptyState> : (
          <ul className="divide-y divide-admin-line">
            {events.map((e, i) => (
              <li key={`${e.orderId}-${e.kind}-${i}`}>
                <button type="button" onClick={() => onOpen(e.orderId)}
                  className="flex min-h-11 w-full items-baseline gap-3 rounded-lg py-2.5 text-left text-sm text-mute-600 transition-colors hover:bg-admin-soft">
                  <span className="w-11 shrink-0 tabular-nums text-mute-500">{timeOf(e.at)}</span>
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{e.label}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  );
}
