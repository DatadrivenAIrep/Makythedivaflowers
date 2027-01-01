import { redirect } from "next/navigation";
import { NewOrder } from "@/components/partners/order/NewOrder";
import { UnreadNow } from "@/components/partners/unread";
import { draftAddress } from "@/lib/partner-order-draft";
import { portalPageTitle, requirePortal, type PortalPageProps } from "@/lib/partner-page";
import { portalCatalog } from "@/lib/partner-request-view";

export const dynamic = "force-dynamic";

export const generateMetadata = async ({ params }: PortalPageProps) => portalPageTitle((await params).locale, "new");

export default async function PortalNewOrderPage({ params }: PortalPageProps) {
  const { locale, slug } = await params;
  const { home, unread, owner } = await requirePortal(locale, slug, `/${locale}/partners/${slug}/new`);
  // Paused or ended: Home says so, and nothing can be sent.
  if (home.status !== "active") redirect(`/${locale}/partners/${slug}`);
  const loadedAt = new Date().toISOString();
  return (
    <>
      <UnreadNow {...unread} />
      <NewOrder
        key={`${slug} ${owner}`}
        locale={locale}
        slug={slug}
        owner={owner}
        address={draftAddress(home.address, home.name)}
        initial={{ items: portalCatalog() }}
        loadedAt={loadedAt}
      />
    </>
  );
}
