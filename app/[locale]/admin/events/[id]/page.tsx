import { notFound } from "next/navigation";
import DashboardShell from "@/components/admin/dashboard/DashboardShell";
import EventSheetView from "@/components/admin/events/EventSheetView";
import { listEventFiles } from "@/lib/event-files";
import { getEvent } from "@/lib/event-storage";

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
      <EventSheetView locale={locale} initial={{ sheet, files: listEventFiles(id) }} />
    </DashboardShell>
  );
}
