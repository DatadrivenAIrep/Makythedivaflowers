"use client";
import { useTranslations } from "next-intl";
import Card from "@/components/admin/ui/Card";
import Field, { TextArea } from "@/components/admin/ui/Field";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import { money } from "@/components/admin/ui/money";
import { TONE_FILL, differenceTone } from "@/components/admin/ui/status-tones";
import type { DaySummary } from "@/lib/cash-close";
import AdminButton from "./AdminButton";
import AmountRow from "./AmountRow";

export type CashForm = {
  opening: string;
  cashOut: string;
  cashOutNote: string;
  counted: string;
  /** null = follows the opening float until Maky types something. */
  floatLeft: string | null;
  note: string;
};

/** The typed amounts in cents; null where the text is not an amount. */
export type CashAmounts = {
  opening: number | null;
  cashOut: number | null;
  counted: number | null;
  floatLeft: number | null;
  expected: number | null;
  difference: number | null;
};

type Props = {
  form: CashForm;
  onChange: (patch: Partial<CashForm>) => void;
  amounts: CashAmounts;
  summary: DaySummary;
  canSave: boolean;
  onSave: () => void;
  savedTime?: string;
  saveError: boolean;
};

export default function CashCount({ form, onChange, amounts, summary, canSave, onSave, savedTime, saveError }: Props) {
  const t = useTranslations("admin_cash_close");
  const { expected, difference } = amounts;
  const amount = (label: string, value: string, set: (v: string) => void, invalid: boolean) => (
    <Field label={label} type="text" inputMode="decimal" autoComplete="off" value={value}
      onChange={(e) => set(e.target.value)} error={invalid ? t("invalid_amount") : undefined} />
  );
  const tone = difference === null ? "neutral" : differenceTone(difference);

  return (
    <Card>
      <SectionTitle large title={t("cuadre_title")} />
      <div className="mt-3 space-y-3.5">
        {amount(t("opening_float"), form.opening, (v) => onChange({ opening: v }), amounts.opening === null)}
        <div>
          <AmountRow label={t("cash_collected")} value={money(summary.cashInCents)} />
          <AmountRow label={t("cash_refunds")} value={money(-summary.cashRefundsCents)} />
        </div>
        <div className="grid gap-3 sm:grid-cols-[1fr_1.4fr]">
          {amount(t("cash_out"), form.cashOut, (v) => onChange({ cashOut: v }), amounts.cashOut === null)}
          <Field label={t("cash_out_note")} type="text" maxLength={200} value={form.cashOutNote} onChange={(e) => onChange({ cashOutNote: e.target.value })} />
        </div>
        <AmountRow testId="expected-row" label={t("expected")} value={expected === null ? "—" : money(expected)} strong />
        {amount(t("counted"), form.counted, (v) => onChange({ counted: v }), form.counted.trim() !== "" && amounts.counted === null)}
        <div data-testid="difference-row" data-tone={tone} className={`flex flex-wrap items-center justify-between gap-x-3 rounded-2xl px-4 py-3 ${TONE_FILL[tone]}`}>
          <span className="text-[15px] font-bold">{t("difference")}</span>
          <span className="ml-auto flex items-baseline gap-2">
            {difference !== null && difference !== 0 && <span className="text-[15px] font-medium">{difference < 0 ? t("short") : t("over")}</span>}
            <span className="font-display text-[26px] leading-tight">{difference === null ? "—" : money(difference)}</span>
          </span>
        </div>
        {amount(t("float_left"), form.floatLeft ?? form.opening, (v) => onChange({ floatLeft: v }), amounts.floatLeft === null)}
        <TextArea label={t("note")} rows={2} maxLength={500} value={form.note} onChange={(e) => onChange({ note: e.target.value })} />
        <div className="flex flex-wrap items-center gap-3">
          <AdminButton variant="primary" className="w-full sm:w-auto" onClick={onSave} disabled={!canSave}>{t("save")}</AdminButton>
          {savedTime && <span role="status" className="text-sm font-medium text-admin-good-ink">{t("saved", { time: savedTime })}</span>}
          {saveError && <span role="alert" className="text-sm font-medium text-admin-urgent-ink">{t("save_error")}</span>}
        </div>
      </div>
    </Card>
  );
}
