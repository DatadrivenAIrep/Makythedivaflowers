import { PortalReports } from "@/components/partners/PortalReports";
import { UnreadNow } from "@/components/partners/unread";
import { portalPageTitle, requirePortal, type PortalPageProps } from "@/lib/partner-page";
import { portalStatements } from "@/lib/partner-portal-view";

export const dynamic = "force-dynamic";

export const generateMetadata = async ({ params }: PortalPageProps) => portalPageTitle((await params).locale, "reports");

export default async function PortalReportsPage({ params }: PortalPageProps) {
  const { locale, slug } = await params;
  const { home, unread } = await requirePortal(locale, slug, `/${locale}/partners/${slug}/reports`);
  const loadedAt = new Date().toISOString();
  return (
    <>
      <UnreadNow {...unread} />
      <PortalReports locale={locale} slug={slug} initial={{ statements: portalStatements(home) }} loadedAt={loadedAt} />
    </>
  );
}
