import DashboardShell from "@/components/admin/dashboard/DashboardShell";
import SettingsPage from "@/components/admin/settings/SettingsPage";

export default async function AdminSettingsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return (
    <DashboardShell locale={locale}>
      <SettingsPage />
    </DashboardShell>
  );
}
