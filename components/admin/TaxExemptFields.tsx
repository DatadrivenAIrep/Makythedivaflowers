"use client";
import { useTranslations } from "next-intl";
import Field from "@/components/admin/ui/Field";
import StatusTag from "@/components/admin/ui/StatusTag";
import { exemptionStatus } from "@/lib/tax-exempt";
import type { TaxExemption } from "@/types/tax-exempt";

type Props = {
  value: TaxExemption;
  onChange: (v: TaxExemption) => void;
  /** YYYY-MM-DD — `localYmd()` on the client. */
  today: string;
  /** Keeps input ids unique when two editors are on one page. */
  idPrefix: string;
};

/** Sales-tax exemption editor shared by the customer profile and house accounts. */
export default function TaxExemptFields({ value, onChange, today, idPrefix }: Props) {
  const t = useTranslations("admin_tax_exempt");
  const status = exemptionStatus(value, today);
  return (
    <div className="@container space-y-2">
      <div className="flex flex-wrap items-center gap-x-3">
        <label htmlFor={`${idPrefix}-te`} className="inline-flex min-h-11 cursor-pointer items-center gap-3 text-[15px] text-ink">
          <input id={`${idPrefix}-te`} type="checkbox" checked={value.exempt}
            onChange={(e) => onChange({ ...value, exempt: e.target.checked })} className="size-[18px] accent-rouge" />
          {t("toggle")}
        </label>
        {status === "active" && <StatusTag tone="good">{t("status_active")}</StatusTag>}
        {status === "expired" && <StatusTag tone="urgent">{t("status_expired")}</StatusTag>}
        {status === "missing_cert" && <StatusTag tone="attention">{t("status_missing_cert")}</StatusTag>}
      </div>
      {value.exempt && (
        <div className="grid gap-3 @xs:grid-cols-2">
          <Field id={`${idPrefix}-cert`} label={t("cert")} value={value.cert ?? ""} maxLength={60}
            onChange={(e) => onChange({ ...value, cert: e.target.value })} />
          <Field id={`${idPrefix}-exp`} label={t("expires")} type="date" value={value.expires ?? ""}
            onChange={(e) => onChange({ ...value, expires: e.target.value || null })} />
        </div>
      )}
    </div>
  );
}
