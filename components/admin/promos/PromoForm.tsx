"use client";
import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Plus } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Card from "@/components/admin/ui/Card";
import Field, { FIELD, LABEL } from "@/components/admin/ui/Field";
import Notice from "@/components/admin/ui/Notice";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import type { PromoKind } from "@/lib/promo";

export const KIND_LABEL: Record<PromoKind, { en: string; es: string }> = {
  percent: { en: "% off", es: "% de descuento" },
  fixed: { en: "$ off", es: "$ de descuento" },
  free_delivery: { en: "Free delivery", es: "Envío gratis" },
};

export type NewPromo = {
  code: string; kind: PromoKind; value: number;
  minSubtotalCents?: number; maxRedemptions?: number; firstOrderOnly?: true; note?: string;
};

type Props = { locale: "en" | "es"; onCreate: (body: NewPromo) => Promise<"ok" | "duplicate" | "error"> };

/** Amounts are typed in dollars and turned into cents here, so the owner never types cents. */
export default function PromoForm({ locale, onCreate }: Props) {
  const t = useTranslations("admin_promos");
  const kindId = useId();
  const [code, setCode] = useState("");
  const [kind, setKind] = useState<PromoKind>("percent");
  const [value, setValue] = useState("10");
  const [minSubtotal, setMinSubtotal] = useState("");
  const [maxRedemptions, setMaxRedemptions] = useState("");
  const [firstOrderOnly, setFirstOrderOnly] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"duplicate" | "error" | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await onCreate({
      code,
      kind,
      value: kind === "percent" ? Number(value) : kind === "fixed" ? Math.round(Number(value) * 100) : 0,
      ...(minSubtotal ? { minSubtotalCents: Math.round(Number(minSubtotal) * 100) } : {}),
      ...(maxRedemptions ? { maxRedemptions: Number(maxRedemptions) } : {}),
      ...(firstOrderOnly ? { firstOrderOnly: true as const } : {}),
      ...(note ? { note } : {}),
    });
    if (result === "ok") { setCode(""); setNote(""); } else setError(result);
    setBusy(false);
  }

  return (
    <Card>
      <form onSubmit={(e) => void submit(e)}>
        <SectionTitle title={t("form_title")} />
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <Field label={t("field_code")} value={code} onChange={(e) => setCode(e.target.value)} required autoCapitalize="characters" autoComplete="off" spellCheck={false} style={{ textTransform: "uppercase" }} />
          <div className="min-w-0">
            <label htmlFor={kindId} className={LABEL}>{t("field_kind")}</label>
            <select id={kindId} value={kind} onChange={(e) => setKind(e.target.value as PromoKind)} className={FIELD}>
              {(Object.keys(KIND_LABEL) as PromoKind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k][locale]}</option>)}
            </select>
          </div>
          <Field label={kind === "percent" ? t("field_percent") : t("field_amount")} type="number" min={kind === "percent" ? 1 : 0} max={kind === "percent" ? 100 : undefined}
            step={kind === "percent" ? 1 : 0.01} value={value} onChange={(e) => setValue(e.target.value)} disabled={kind === "free_delivery"} />
          <Field label={t("field_min_subtotal")} type="number" min={0} step={0.01} value={minSubtotal} onChange={(e) => setMinSubtotal(e.target.value)} placeholder={t("placeholder_optional")} />
          <Field label={t("field_max_redemptions")} type="number" min={1} step={1} value={maxRedemptions} onChange={(e) => setMaxRedemptions(e.target.value)} placeholder={t("placeholder_unlimited")} />
          <Field label={t("field_note")} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("placeholder_note")} />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <label className="flex min-h-11 items-center gap-2.5 text-[15px] text-ink">
            <input type="checkbox" checked={firstOrderOnly} onChange={(e) => setFirstOrderOnly(e.target.checked)} className="size-[18px] accent-rouge" />
            {t("field_first_order_only")}
          </label>
          <AdminButton type="submit" variant="primary" icon={Plus} disabled={busy}>{t("create_cta")}</AdminButton>
        </div>
        {error && <div className="mt-3"><Notice>{t(error === "duplicate" ? "error_duplicate" : "error_generic")}</Notice></div>}
      </form>
    </Card>
  );
}
