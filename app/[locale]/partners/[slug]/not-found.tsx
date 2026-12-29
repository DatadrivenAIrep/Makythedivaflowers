"use client";
import { useLocale, useTranslations } from "next-intl";
import { PORTAL_BUTTON, PORTAL_H1 } from "@/components/partners/styles";

/** The site's own page is in English only and sells flowers. The layout gives the <main>, with the frame or without it. */
export default function PortalNotFound() {
  const t = useTranslations("partner_portal.not_found");
  const locale = useLocale();
  return (
    <div className="max-w-md">
      <h1 className={PORTAL_H1}>{t("title")}</h1>
      <p className="mb-8 mt-4 text-base leading-relaxed text-ink/75">{t("about")}</p>
      {/* A whole new page load: moving inside the app can bring back what it already holds. */}
      <a href={`/${locale}/partners`} className={PORTAL_BUTTON}>{t("back")}</a>
    </div>
  );
}
