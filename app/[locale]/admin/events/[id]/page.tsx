import { notFound } from "next/navigation";
import DashboardShell from "@/components/admin/dashboard/DashboardShell";
import EventSheetView from "@/components/admin/events/EventSheetView";
import { listEventFiles } from "@/lib/event-files";
import { getEvent } from "@/lib/event-storage";
import { shopDateStr } from "@/lib/tv-slots";
import { brandSans } from "../font";

export const dynamic = "force-dynamic";

export default async function AdminEventSheetPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  const sheet = getEvent(id);
  if (!sheet) notFound();
  return (
    <DashboardShell locale={locale}>
      <div className={brandSans.className}>
        <EventSheetView locale={locale} today={shopDateStr(new Date())} initial={{ sheet, files: listEventFiles(id) }} />
      </div>
    </DashboardShell>
  );
}
