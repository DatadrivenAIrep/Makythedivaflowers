"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { PaperPlaneTilt } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Result, { type Outcome } from "@/components/admin/accounts/Result";
import Card from "@/components/admin/ui/Card";
import Choices from "@/components/admin/ui/Choices";
import Field from "@/components/admin/ui/Field";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import StatusTag from "@/components/admin/ui/StatusTag";

export type Preview = { recipientCount: number; previewEs: string; previewEn: string; segmentsEs: number; segmentsEn: number };

type Props = {
  preview: Preview;
  hasEnglish: boolean;
  /** What is stored is not what is on screen: nothing goes out until it is saved. */
  dirty: boolean;
  /** Sent without an answer: it can't be pressed again. */
  unsure: boolean;
  sending: boolean;
  busy: boolean;
  testing: boolean;
  testOutcome: Outcome | null;
  onTest: (to: string, locale: "es" | "en") => void;
  onSend: () => void;
  children?: React.ReactNode;
};

export default function CampaignSend(p: Props) {
  const t = useTranslations("admin_campaigns");
  const [to, setTo] = useState("");
  const [language, setLanguage] = useState<"es" | "en">("es");
  const { preview } = p;
  const off = p.dirty || p.busy || p.testing;
  return (
    <Card className="space-y-5 sm:py-5">
      <SectionTitle title={t("preview_section")} />
      {p.dirty && <p role="status" className="rounded-xl bg-admin-attention px-3.5 py-2.5 text-[15px] text-admin-attention-ink">{t("dirty")}</p>}
      <div className={`space-y-4 transition-opacity ${p.dirty ? "opacity-60" : ""}`}>
        <p className="flex items-baseline gap-2">
          <span className="font-display text-[40px] leading-none text-ink">{preview.recipientCount}</span>
          <span className="text-[15px] text-mute-600">{t("recipients_label").toLowerCase()}</span>
        </p>
        <Bubble lang={t("preview_es")} body={preview.previewEs} sms={preview.segmentsEs} />
        {p.hasEnglish
          ? <Bubble lang={t("preview_en")} body={preview.previewEn} sms={preview.segmentsEn} />
          : <p className="rounded-xl bg-admin-neutral px-3.5 py-2.5 text-[15px] text-admin-neutral-ink">{t("preview_en_fallback")}</p>}
        <p className="text-[13px] text-mute-600">{t("preview_hint")} {t("sample_name_note")}</p>
      </div>

      <div className="space-y-3 border-t border-admin-line pt-5">
        <SectionTitle title={t("test_section")} />
        <div className="flex flex-wrap items-end gap-3">
          <Field label={t("test_to_placeholder")} type="tel" inputMode="tel" className="min-w-56 flex-1" value={to} onChange={(e) => setTo(e.target.value)} />
          <Choices look="segmented" as="radio" showLabel label={t("test_language")} value={language} onChange={setLanguage}
            options={[{ id: "es", label: "ES" }, { id: "en", label: "EN" }]} />
        </div>
        <p className="text-[13px] text-mute-600">{t("test_hint")}</p>
        <AdminButton icon={PaperPlaneTilt} disabled={off} onClick={() => p.onTest(to, language)}>{p.testing ? t("sending") : t("test_send")}</AdminButton>
        <Result outcome={p.testOutcome} />
      </div>

      <div className="space-y-3 border-t border-admin-line pt-5">
        {p.children}
        <AdminButton variant={p.dirty ? "secondary" : "primary"} icon={PaperPlaneTilt} className="w-full" onClick={p.onSend}
          disabled={off || p.unsure || preview.recipientCount === 0}>
          {p.sending ? t("sending") : t("send_all", { count: preview.recipientCount })}
        </AdminButton>
      </div>
    </Card>
  );
}

function Bubble({ lang, body, sms }: { lang: string; body: string; sms: number }) {
  const t = useTranslations("admin_campaigns");
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-mute-600">{lang}</span>
        <StatusTag tone={sms > 1 ? "attention" : "neutral"}>{t("sms_count", { count: sms })}</StatusTag>
      </div>
      <p className="max-w-[92%] whitespace-pre-line rounded-2xl rounded-tl-sm border border-admin-line bg-admin-soft px-4 py-3 text-[15px] leading-relaxed text-ink [overflow-wrap:anywhere]">{body}</p>
    </div>
  );
}
