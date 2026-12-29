import { notFound } from "next/navigation";
import DashboardShell from "@/components/admin/dashboard/DashboardShell";
import PartnerDetailView from "@/components/admin/funeral-homes/PartnerDetailView";
import { getPartnerDetail } from "@/lib/funeral-partner-overview";
import { shopDateStr } from "@/lib/tv-slots";

export const dynamic = "force-dynamic";

export default async function AdminFuneralHomePage({ params }: { params: Promise<{ locale: "en" | "es"; id: string }> }) {
  const { locale, id } = await params;
  const detail = getPartnerDetail(id, shopDateStr(new Date()));
  if (!detail) notFound();
  return (
    <DashboardShell locale={locale}>
      <PartnerDetailView locale={locale} initial={detail} />
    </DashboardShell>
  );
}
