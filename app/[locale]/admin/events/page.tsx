import DashboardShell from "@/components/admin/dashboard/DashboardShell";
import EventsBoard from "@/components/admin/events/EventsBoard";
import { storageUsage } from "@/lib/event-files";
import { listEvents } from "@/lib/event-storage";
import { shopDateStr } from "@/lib/tv-slots";
import { brandSans } from "./font";

export const dynamic = "force-dynamic";

export default async function AdminEventsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  // The shop's calendar day: the server's own clock may be on UTC, which would
  // archive tonight's event at 7 pm.
  const initial = { events: listEvents(), today: shopDateStr(new Date()), usage: storageUsage() };
  return (
    <DashboardShell locale={locale}>
      <div className={brandSans.className}>
        <EventsBoard locale={locale} initial={initial} />
      </div>
    </DashboardShell>
  );
}
