import { useTranslations } from "next-intl";
import { Phone } from "@phosphor-icons/react/dist/ssr";
import { PORTAL_BUTTON, PORTAL_NOTE } from "@/components/partners/styles";
import { SITE } from "@/data/site";

/** For a delivery today, a text that waits to be paid is not enough notice for the shop. */
export function CallToday() {
  const t = useTranslations("partner_portal.order");
  return (
    <div className={`${PORTAL_NOTE} space-y-3`}>
      <p>{t("today", { phone: SITE.phoneDisplay })}</p>
      <a href={SITE.phoneHref} className={PORTAL_BUTTON}>
        <Phone aria-hidden size={20} />
        {t("call")}
      </a>
    </div>
  );
}
