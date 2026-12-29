import { PortalOrders } from "@/components/partners/PortalOrders";
import { portalPageTitle, requirePortal, type PortalPageProps } from "@/lib/partner-page";
import { portalOrders } from "@/lib/partner-portal-view";
import { portalOrderFilter } from "@/schemas/partner-portal";

export const dynamic = "force-dynamic";

type Props = PortalPageProps & { searchParams: Promise<Record<string, string | string[] | undefined>> };

export const generateMetadata = async ({ params }: PortalPageProps) => portalPageTitle((await params).locale, "orders");

export default async function PortalOrdersPage({ params, searchParams }: Props) {
  const { locale, slug } = await params;
  const { home, today } = await requirePortal(locale, slug, `/${locale}/partners/${slug}/orders`);
  const query = await searchParams;
  // One by one: a mistyped value is as good as none, and the other still counts.
  const filter = {
    month: portalOrderFilter.shape.month.safeParse(query.month).data,
    status: portalOrderFilter.shape.status.safeParse(query.status).data,
  };
  const loadedAt = new Date().toISOString();
  return (
    <PortalOrders
      locale={locale}
      slug={slug}
      filter={filter}
      initial={portalOrders(home, today, filter)}
      loadedAt={loadedAt}
      canShare={home.status === "active"}
    />
  );
}
