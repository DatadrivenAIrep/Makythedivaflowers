import { PortalChat } from "@/components/partners/PortalChat";
import { UnreadNow } from "@/components/partners/unread";
import { readThread } from "@/lib/partner-chat";
import { portalPageTitle, requirePortal, type PortalPageProps } from "@/lib/partner-page";
import { portalRequests } from "@/lib/partner-request-view";

export const dynamic = "force-dynamic";

export const generateMetadata = async ({ params }: PortalPageProps) => portalPageTitle((await params).locale, "messages");

export default async function PortalMessagesPage({ params }: PortalPageProps) {
  const { locale, slug } = await params;
  const { home, phone, unread, owner } = await requirePortal(locale, slug, `/${locale}/partners/${slug}/messages`);
  const loadedAt = new Date().toISOString();
  const titles = Object.fromEntries(portalRequests(home.id).map(({ code, titles: [first, ...rest] }) =>
    [code, first[locale] + (rest.length > 0 ? ` +${rest.length}` : "")]));
  return (
    <>
      <UnreadNow {...unread} />
      <PortalChat
        key={`${slug} ${owner}`}
        locale={locale}
        slug={slug}
        owner={owner}
        initial={{ messages: readThread({ homeId: home.id, phone }) }}
        loadedAt={loadedAt}
        titles={titles}
      />
    </>
  );
}
