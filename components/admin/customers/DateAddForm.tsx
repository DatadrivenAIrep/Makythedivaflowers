"use client";
import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Plus } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Field, { FIELD, LABEL } from "@/components/admin/ui/Field";
import { DAYS_IN_MONTH, isValidMonthDay, type DateKind } from "@/lib/customer-dates";

export type NewDate = { kind: DateKind; month: number; day: number; year?: number; label?: string };

const KINDS: DateKind[] = ["birthday", "anniversary", "custom"];
const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

function monthName(m: number, locale: string): string {
  return new Date(Date.UTC(2000, m - 1, 1)).toLocaleDateString(locale === "es" ? "es-ES" : "en-US", { month: "long", timeZone: "UTC" });
}

function Select({ label, value, onChange, children }: { label: string; value: string | number; onChange: (v: string) => void; children: React.ReactNode }) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className={LABEL}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={FIELD}>{children}</select>
    </div>
  );
}

/** `onAdd` answers whether it was saved: who it is for and the year go away only then. */
export default function DateAddForm({ locale, onAdd }: { locale: string; onAdd: (d: NewDate) => Promise<boolean> }) {
  const t = useTranslations("admin_customers");
  const [kind, setKind] = useState<DateKind>("birthday");
  const [month, setMonth] = useState(1);
  const [day, setDay] = useState(1);
  const [year, setYear] = useState("");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);

  function onMonth(m: number) {
    setMonth(m);
    setDay((d) => Math.min(d, DAYS_IN_MONTH[m - 1]));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!isValidMonthDay(month, day)) return;
    setBusy(true);
    if (await onAdd({ kind, month, day, year: year ? Number(year) : undefined, label: label.trim() || undefined })) {
      setLabel("");
      setYear("");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="@container">
      <div className="grid grid-cols-2 gap-3 @md:grid-cols-4">
        <Select label={t("date_kind_label")} value={kind} onChange={(v) => setKind(v as DateKind)}>
          {KINDS.map((k) => <option key={k} value={k}>{t(`date_kind_${k}`)}</option>)}
        </Select>
        <Select label={t("date_month")} value={month} onChange={(v) => onMonth(Number(v))}>
          {MONTHS.map((m) => <option key={m} value={m}>{monthName(m, locale)}</option>)}
        </Select>
        <Select label={t("date_day")} value={day} onChange={(v) => setDay(Number(v))}>
          {Array.from({ length: DAYS_IN_MONTH[month - 1] }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d}</option>)}
        </Select>
        <Field label={t("date_year")} value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" />
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <Field label={t("date_label_label")} value={label} onChange={(e) => setLabel(e.target.value)} placeholder={t("date_label_placeholder")} className="flex-[1_1_200px]" />
        <AdminButton type="submit" icon={Plus} disabled={busy}>{t("date_add")}</AdminButton>
      </div>
    </form>
  );
}
