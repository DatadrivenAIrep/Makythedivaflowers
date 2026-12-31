"use client";
import { useTranslations } from "next-intl";
import Field from "@/components/admin/ui/Field";
import Notice from "@/components/admin/ui/Notice";
import { money } from "@/components/admin/ui/money";
import type { Terms } from "@/types/funeral-partner";

export type TermsDraft = { base: string; top: string; threshold: string; payDays: string };

export const draftOf = (t: Terms): TermsDraft => ({
  base: String(t.basePct), top: String(t.topPct), payDays: String(t.payDays),
  threshold: t.thresholdCents === null ? "" : (t.thresholdCents / 100).toFixed(2),
});

/** What the terms mean, in one sentence. */
export function useTermsSentence() {
  const t = useTranslations("admin_funeral_homes");
  return (terms: Terms) => (terms.thresholdCents === null
    ? t("threshold_none", { base: terms.basePct })
    : t("threshold_some", { amount: money(terms.thresholdCents), base: terms.basePct, top: terms.topPct }));
}

/** `terms` is what the draft reads as: null when the server would not take it. */
export default function TermsFields({ draft, terms, onChange }: { draft: TermsDraft; terms: Terms | null; onChange: (next: TermsDraft) => void }) {
  const t = useTranslations("admin_funeral_homes");
  const sentence = useTermsSentence();
  const set = (patch: Partial<TermsDraft>) => onChange({ ...draft, ...patch });
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("form_base")} inputMode="numeric" value={draft.base} onChange={(e) => set({ base: e.target.value })} />
        <Field label={t("form_top")} inputMode="numeric" value={draft.top} onChange={(e) => set({ top: e.target.value })} />
      </div>
      <Field label={t("form_threshold")} sign="$" inputMode="decimal" value={draft.threshold} onChange={(e) => set({ threshold: e.target.value })} />
      <Field label={t("form_pay_days")} inputMode="numeric" value={draft.payDays} onChange={(e) => set({ payDays: e.target.value })} />
      {terms === null ? <Notice>{t("error_terms_invalid")}</Notice> : <p className="text-[15px] text-mute-600">{sentence(terms)}</p>}
    </>
  );
}
