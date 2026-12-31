"use client";
import { useTranslations } from "next-intl";

/** Inside the frame, so that a tap on the menu answers before the server does. */
export default function PortalPageLoading() {
  const t = useTranslations("partner_portal.sign_in");
  return <p role="status" className="py-16 text-center text-base text-ink/70">{t("sending")}</p>;
}
