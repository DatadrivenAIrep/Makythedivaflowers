import DashboardShell from "@/components/admin/dashboard/DashboardShell";
import PartnersView from "@/components/admin/funeral-homes/PartnersView";
import { getOverview } from "@/lib/funeral-partner-overview";
import { shopDateStr } from "@/lib/tv-slots";

export const dynamic = "force-dynamic";

export default async function AdminFuneralHomesPage({ params }: { params: Promise<{ locale: "en" | "es" }> }) {
  const { locale } = await params;
  return (
    <DashboardShell locale={locale}>
      <PartnersView locale={locale} initial={getOverview(shopDateStr(new Date()))} />
    </DashboardShell>
  );
}
