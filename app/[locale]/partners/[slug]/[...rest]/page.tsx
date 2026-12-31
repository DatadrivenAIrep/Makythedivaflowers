import { notFound } from "next/navigation";
import { requirePortal, type PortalPageProps } from "@/lib/partner-page";

export const dynamic = "force-dynamic";

/** Any other address inside a home: the portal's own not-found page, not the shop's. */
export default async function PortalUnknownPage({ params }: PortalPageProps) {
  const { locale, slug } = await params;
  // After signing in there is nothing to come back to here, so it leads to the home.
  await requirePortal(locale, slug, `/${locale}/partners/${slug}`);
  notFound();
}
