"use client";
import { useTranslations } from "next-intl";
import Field from "@/components/admin/ui/Field";
import { isRequestExempt } from "@/lib/tax-exempt";
import type { DefaultExemption, TaxExemptRequest } from "@/types/tax-exempt";

type Props = {
  /** What applies without staff action (account/customer certificate, or the order's own snapshot when editing). */
  fallback: DefaultExemption | null;
  /** A certificate on file exists but is expired. */
  expired?: boolean;
  /** Staff's explicit choice; undefined = follow the fallback. */
  value: TaxExemptRequest | undefined;
  onChange: (v: TaxExemptRequest | undefined) => void;
};

export default function TaxExemptToggle({ fallback, expired, value, onChange }: Props) {
  const t = useTranslations("admin_tax_exempt");
  const on = isRequestExempt(fallback, value);
  function toggle(next: boolean) {
    // Matching the default again means "follow the default" — no stale override.
    if (next === (fallback !== null) && !value?.cert) onChange(undefined);
    else onChange({ taxExempt: next, ...(value?.cert ? { cert: value.cert } : {}) });
  }
  const needsCert = on && !fallback;
  return (
    <div>
      <label className="flex min-h-11 w-fit cursor-pointer select-none items-center gap-3 text-[15px] text-ink">
        <input type="checkbox" checked={on} onChange={(e) => toggle(e.target.checked)} className="size-5 shrink-0 accent-rouge" />
        <span>
          {on && fallback && !value?.cert
            ? t("intake_on", { cert: fallback.cert, source: t(`source_${fallback.source}`) })
            : t("toggle")}
        </span>
      </label>
      {needsCert && (
        <Field label={t("cert")} value={value?.cert ?? ""} maxLength={60} className="mt-1"
          onChange={(e) => onChange({ taxExempt: true, cert: e.target.value })} />
      )}
      {!on && expired && <p className="pl-8 text-[13px] text-admin-attention-ink">{t("intake_expired_note")}</p>}
    </div>
  );
}
