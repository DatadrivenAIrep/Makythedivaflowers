import { PortalHome } from "@/components/partners/PortalHome";
import { PortalWaiting } from "@/components/partners/PortalWaiting";
import { UnreadNow } from "@/components/partners/unread";
import { portalPageTitle, requirePortal, type PortalPageProps } from "@/lib/partner-page";
import { portalSummary } from "@/lib/partner-portal-view";
import { portalRequests } from "@/lib/partner-request-view";

export const dynamic = "force-dynamic";

export const generateMetadata = async ({ params }: PortalPageProps) => portalPageTitle((await params).locale, "home");

export default async function PortalHomePage({ params }: PortalPageProps) {
  const { locale, slug } = await params;
  const { home, today, phone, unread, owner } = await requirePortal(locale, slug, `/${locale}/partners/${slug}`);
  const active = home.status === "active";
  const loadedAt = new Date().toISOString();
  return (
    <>
      <UnreadNow {...unread} />
      <PortalHome
        locale={locale}
        slug={slug}
        initial={portalSummary(home, today, phone)}
        loadedAt={loadedAt}
        canShare={active}
        unpaid={<PortalWaiting locale={locale} slug={slug} owner={owner} active={active} initial={{ requests: portalRequests(home.id) }} loadedAt={loadedAt} />}
      />
    </>
  );
}
