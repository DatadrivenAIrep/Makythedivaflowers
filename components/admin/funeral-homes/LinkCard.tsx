"use client";
import { useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Copy, DownloadSimple } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Card from "@/components/admin/ui/Card";
import Choices from "@/components/admin/ui/Choices";
import { FIELD, LABEL } from "@/components/admin/ui/Field";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import type { PartnerDetail } from "@/lib/funeral-partner-overview";
import type { PartnerStatus } from "@/types/funeral-partner";
import type { Locale } from "./shared";

type Props = { locale: Locale; homeId: string; status: PartnerStatus; links: NonNullable<PartnerDetail["links"]> };
type What = "link" | "button";

export default function LinkCard({ locale, homeId, status, links }: Props) {
  const t = useTranslations("admin_funeral_homes");
  const [lang, setLang] = useState<Locale>("en");
  const [said, setSaid] = useState("");
  const linkRef = useRef<HTMLTextAreaElement>(null);
  const codeRef = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const snippet = lang === "es" ? links.snippetEs : links.snippetEn;

  async function copy(what: What) {
    setSaid("");
    try {
      await navigator.clipboard.writeText(what === "link" ? links.url : snippet);
      setSaid(t(`copied_${what}`));
    } catch {
      // No clipboard (an old browser, or not a secure page): leave it ready to copy by hand.
      const field = (what === "link" ? linkRef : codeRef).current;
      field?.focus();
      field?.setSelectionRange(0, field.value.length);
      setSaid(t("copy_by_hand"));
    }
  }

  const field = (label: string, value: string, ref: React.Ref<HTMLTextAreaElement>, name: string, rows: number) => (
    <div>
      <label htmlFor={`${id}-${name}`} className={LABEL}>{label}</label>
      <textarea id={`${id}-${name}`} ref={ref} readOnly rows={rows} value={value} onFocus={(e) => e.target.select()}
        className={`${FIELD} block resize-none py-2.5 [overflow-wrap:anywhere]`} />
    </div>
  );

  return (
    <section aria-label={t("link_title")}>
      <Card className="space-y-3">
        <SectionTitle title={t("link_title")} />
        {status !== "active" && <p className="rounded-xl bg-admin-attention px-3 py-2 text-[15px] text-admin-attention-ink">{t("link_off")}</p>}
        {field(t("link_label"), links.url, linkRef, "link", 2)}
        <AdminButton icon={Copy} onClick={() => void copy("link")}>{t("copy_link")}</AdminButton>

        <div className="space-y-3 border-t border-admin-line pt-3">
          <p className="text-[15px] text-mute-600">{t("button_about")}</p>
          <Choices label={t("button_language")} value={lang} onChange={setLang}
            options={(["en", "es"] as const).map((l) => ({ id: l, label: t(`language_${l}`) }))} />
          {/* Built by our server from the slug; inert so that looking at it never leaves the page. */}
          <div data-testid="button-preview" inert className="pointer-events-none" dangerouslySetInnerHTML={{ __html: snippet }} />
          {field(t("button_code"), snippet, codeRef, "code", 4)}
          <AdminButton icon={Copy} onClick={() => void copy("button")}>{t("copy_button")}</AdminButton>
        </div>

        <p aria-live="polite" className="text-[15px] font-medium text-admin-good-ink">{said}</p>

        <div className="space-y-2 border-t border-admin-line pt-3">
          <p className="text-[15px] text-mute-600">{t("qr_about")}</p>
          <div className="flex flex-wrap gap-2">
            {(["png", "svg"] as const).map((format) => (
              <AdminButton key={format} icon={DownloadSimple} download href={`/api/admin/funeral-homes/${homeId}/qr?format=${format}`}>
                {t(`qr_${format}`)}
              </AdminButton>
            ))}
          </div>
        </div>
      </Card>
    </section>
  );
}
