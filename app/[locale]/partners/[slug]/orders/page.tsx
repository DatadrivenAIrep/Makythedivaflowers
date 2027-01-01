import { PortalOrders } from "@/components/partners/PortalOrders";
import { PortalWaiting } from "@/components/partners/PortalWaiting";
import { UnreadNow } from "@/components/partners/unread";
import { portalPageTitle, requirePortal, type PortalPageProps } from "@/lib/partner-page";
import { portalOrders } from "@/lib/partner-portal-view";
import { portalRequests } from "@/lib/partner-request-view";
import { portalOrderFilter } from "@/schemas/partner-portal";

export const dynamic = "force-dynamic";

type Props = PortalPageProps & { searchParams: Promise<Record<string, string | string[] | undefined>> };

export const generateMetadata = async ({ params }: PortalPageProps) => portalPageTitle((await params).locale, "orders");

export default async function PortalOrdersPage({ params, searchParams }: Props) {
  const { locale, slug } = await params;
  const { home, today, unread, owner } = await requirePortal(locale, slug, `/${locale}/partners/${slug}/orders`);
  const query = await searchParams;
  // One by one: a mistyped value is as good as none, and the other still counts.
  const filter = {
    month: portalOrderFilter.shape.month.safeParse(query.month).data,
    status: portalOrderFilter.shape.status.safeParse(query.status).data,
  };
  const active = home.status === "active";
  const loadedAt = new Date().toISOString();
  return (
    <>
      <UnreadNow {...unread} />
      <PortalOrders
        locale={locale}
        slug={slug}
        filter={filter}
        initial={portalOrders(home, today, filter)}
        loadedAt={loadedAt}
        canShare={active}
        unpaid={<PortalWaiting locale={locale} slug={slug} owner={owner} active={active} initial={{ requests: portalRequests(home.id) }} loadedAt={loadedAt} />}
      />
    </>
  );
}
