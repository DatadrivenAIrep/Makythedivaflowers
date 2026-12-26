import DashboardShell from "@/components/admin/dashboard/DashboardShell";
import MaterialsManager from "@/components/admin/events/MaterialsManager";
import { listMaterialsWithUsage } from "@/lib/material-storage";

export const dynamic = "force-dynamic";

export default async function AdminMaterialsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return (
    <DashboardShell locale={locale}>
      <MaterialsManager locale={locale} initial={listMaterialsWithUsage()} />
    </DashboardShell>
  );
}
