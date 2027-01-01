import Link from "next/link";
import { useTranslations } from "next-intl";
import { PORTAL_LINK } from "@/components/partners/styles";
import type { About } from "@/lib/partner-chat";
import { aboutHash } from "@/lib/partner-chat-draft";
import type { Locale } from "@/types/locale";

/** `name`: which order, for who hears the links one after another. */
export function AskAbout({ locale, slug, about, name }: { locale: Locale; slug: string; about: About; name: string }) {
  const t = useTranslations("partner_portal.chat");
  return (
    <Link href={`/${locale}/partners/${slug}/messages${aboutHash(about)}`} aria-label={`${t("ask")}: ${name}`} className={PORTAL_LINK}>
      {t("ask")}
    </Link>
  );
}
