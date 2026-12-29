"use client";
import { useTranslations } from "next-intl";

/** In place of the shop's home skeleton, which `[locale]/loading` would show here. */
export default function PortalLoading() {
  const t = useTranslations("partner_portal.sign_in");
  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-bone text-base text-ink/70">
      <p role="status">{t("sending")}</p>
    </main>
  );
}
