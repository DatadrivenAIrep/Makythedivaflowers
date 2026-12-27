"use client";
import { useTranslations } from "next-intl";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import { cn } from "@/lib/cn";
import { FIELD } from "@/components/admin/ui/Field";
import ProfileCard from "./ProfileCard";

type Props = { value: string; onChange: (v: string) => void; saving: boolean; saved: boolean; failed: boolean; onSave: () => void };

export default function CustomerNotes({ value, onChange, saving, saved, failed, onSave }: Props) {
  const t = useTranslations("admin_customers");
  return (
    <ProfileCard title={t("notes")} error={failed && t("error_save")}>
      <textarea aria-label={t("notes")} value={value} onChange={(e) => onChange(e.target.value)} placeholder={t("notes_placeholder")} rows={4}
        className={cn(FIELD, "block py-2.5")} />
      <div className="mt-3 flex items-center gap-3">
        <AdminButton variant="primary" disabled={saving} onClick={onSave}>{t("save_notes")}</AdminButton>
        <span role="status" className="text-sm font-medium text-admin-good-ink">{saved && t("notes_saved")}</span>
      </div>
    </ProfileCard>
  );
}
