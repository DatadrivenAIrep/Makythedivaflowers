import { PortalHome } from "@/components/partners/PortalHome";
import { portalPageTitle, requirePortal, type PortalPageProps } from "@/lib/partner-page";
import { portalSummary } from "@/lib/partner-portal-view";

export const dynamic = "force-dynamic";

export const generateMetadata = async ({ params }: PortalPageProps) => portalPageTitle((await params).locale, "home");

export default async function PortalHomePage({ params }: PortalPageProps) {
  const { locale, slug } = await params;
  const { home, today } = await requirePortal(locale, slug, `/${locale}/partners/${slug}`);
  const loadedAt = new Date().toISOString();
  return (
    <PortalHome locale={locale} slug={slug} initial={portalSummary(home, today)} loadedAt={loadedAt} canShare={home.status === "active"} />
  );
}
