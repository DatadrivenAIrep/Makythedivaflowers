"use client";
import { useTranslations } from "next-intl";
import { FloppyDisk } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Card from "@/components/admin/ui/Card";
import { TextArea } from "@/components/admin/ui/Field";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import type { CampaignTemplate } from "@/data/campaign-templates";
import { smsSegments } from "@/lib/sms-segments";
import CampaignTemplates from "./CampaignTemplates";

type Props = {
  locale: string;
  bodyEs: string;
  bodyEn: string;
  onBodyEs: (text: string) => void;
  onBodyEn: (text: string) => void;
  onPick: (template: CampaignTemplate) => void;
  onSave: () => void;
  hasDraft: boolean;
  /** Saving is the next thing to do: there is no draft, or it no longer says what is on screen. */
  saveNext: boolean;
  saving: boolean;
  busy: boolean;
  /** The campaign is going out: what is written stays put. */
  locked: boolean;
  children?: React.ReactNode;
};

export default function CampaignComposer(p: Props) {
  const t = useTranslations("admin_campaigns");
  return (
    <Card className="space-y-5 sm:py-5">
      <SectionTitle title={t("compose_section")} />
      <CampaignTemplates locale={p.locale} disabled={p.busy} onPick={p.onPick} />
      <div className="space-y-4 border-t border-admin-line pt-5">
        <Message label={t("body_es_label")} value={p.bodyEs} readOnly={p.locked} onChange={p.onBodyEs} />
        <Message label={t("body_en_label")} value={p.bodyEn} readOnly={p.locked} onChange={p.onBodyEn} />
        <p className="text-[13px] text-mute-600">{t("name_hint")}</p>
        {p.children}
        <div className="flex justify-end">
          <AdminButton variant={p.saveNext ? "primary" : "secondary"} icon={FloppyDisk} onClick={p.onSave} disabled={!p.bodyEs.trim() || p.busy}>
            {p.saving ? t("saving") : p.hasDraft ? t("update_draft") : t("save_draft")}
          </AdminButton>
        </div>
      </div>
    </Card>
  );
}

function Message({ label, value, readOnly, onChange }: { label: string; value: string; readOnly: boolean; onChange: (v: string) => void }) {
  const t = useTranslations("admin_campaigns");
  const sms = value.trim() ? smsSegments(value) : 0;
  return (
    <div>
      <TextArea label={label} rows={5} maxLength={1000} value={value} readOnly={readOnly} onChange={(e) => onChange(e.target.value)} />
      <div className="mt-1 flex justify-between text-[13px] text-mute-600">
        <span>{t("chars", { count: [...value].length })}</span>
        <span className={sms > 1 ? "font-medium text-admin-attention-ink" : undefined}>{t("sms_count", { count: sms })}</span>
      </div>
    </div>
  );
}
