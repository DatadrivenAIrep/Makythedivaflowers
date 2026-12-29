import { getTranslations } from "next-intl/server";
import { requirePortal } from "@/lib/partner-page";
import type { Locale } from "@/types/locale";

export const dynamic = "force-dynamic";

export default async function PortalHomePage({ params }: { params: Promise<{ locale: Locale; slug: string }> }) {
  const { locale, slug } = await params;
  await requirePortal(locale, slug, `/${locale}/partners/${slug}`);
  const t = await getTranslations({ locale, namespace: "partner_portal.frame" });
  return <h1 className="font-display text-4xl leading-[1.05] tracking-tighter md:text-5xl">{t("home")}</h1>;
}
