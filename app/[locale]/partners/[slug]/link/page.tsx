import { PortalLink } from "@/components/partners/PortalLink";
import { UnreadNow } from "@/components/partners/unread";
import { portalPageTitle, requirePortal, type PortalPageProps } from "@/lib/partner-page";
import { portalLinks } from "@/lib/partner-portal-view";

export const dynamic = "force-dynamic";

export const generateMetadata = async ({ params }: PortalPageProps) => portalPageTitle((await params).locale, "link");

export default async function PortalLinkPage({ params }: PortalPageProps) {
  const { locale, slug } = await params;
  const { home, unread } = await requirePortal(locale, slug, `/${locale}/partners/${slug}/link`);
  return (
    <>
      <UnreadNow {...unread} />
      <PortalLink locale={locale} slug={slug} links={portalLinks(home)} />
    </>
  );
}
