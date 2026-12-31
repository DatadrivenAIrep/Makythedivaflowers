import Link from "next/link";
import { useTranslations } from "next-intl";
import { PORTAL_LINK } from "@/components/partners/styles";
import type { Locale } from "@/types/locale";

/** `canShare`: only an active home earns from its link. */
export function PortalNoOrders({ locale, slug, canShare }: { locale: Locale; slug: string; canShare: boolean }) {
  const t = useTranslations("partner_portal.orders");
  return (
    <div className="border-t border-ink/10 py-8">
      <p className="max-w-prose text-base leading-relaxed text-ink/75">{t(canShare ? "none_share" : "none")}</p>
      {canShare && <Link href={`/${locale}/partners/${slug}/link`} className={PORTAL_LINK}>{t("go_to_link")}</Link>}
    </div>
  );
}
