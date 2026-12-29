import { useTranslations } from "next-intl";
import type { Locale } from "@/types/locale";

/** Always there, so that a screen reader hears it once when it fills, and nothing on an ordinary update. */
export function PortalStale({ locale, stale, updatedAt }: { locale: Locale; stale: boolean; updatedAt: Date }) {
  const t = useTranslations("partner_portal.updating");
  const when = () =>
    updatedAt.toLocaleString(locale === "es" ? "es-US" : "en-US", {
      month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York",
    });
  return (
    <div role="status">
      {stale && (
        <p className="mb-6 rounded-2xl bg-mute-100 px-5 py-4 text-base leading-relaxed text-mute-700">{t("stale", { when: when() })}</p>
      )}
    </div>
  );
}
