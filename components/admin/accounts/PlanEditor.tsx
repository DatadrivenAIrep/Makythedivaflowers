"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import { Plus, X } from "@phosphor-icons/react/dist/ssr";
import Field, { FIELD, LABEL, Select, TextArea } from "@/components/admin/ui/Field";
import { offsetToRow, rowToOffset, type ReminderWhen } from "./send-label";
import TaxExemptFields from "@/components/admin/TaxExemptFields";
import { localYmd } from "@/lib/format-datetime";
import type { TaxExemption } from "@/types/tax-exempt";
import type { HouseAccount, AccountCadence, SendChannel, ReminderStep } from "@/types/house-account";

export type PlanPatch = {
  name: string; billingName: string; billingPhone: string; billingEmail: string; locale: "en" | "es";
  cadence: AccountCadence; issueDay: number; termsDays: number; statementChannel: SendChannel;
  reminderPlan: ReminderStep[]; notes: string; taxExemption: TaxExemption;
};
type Props = { account: HouseAccount; busy: boolean; onSave: (patch: PlanPatch) => Promise<boolean>; onCancel?: () => void };
const WHENS: ReminderWhen[] = ["before", "on", "after"];
// Mirrors schemas/house-account.ts: offsetDays is an int in [-60, 120].
const MAX_DAYS: Record<ReminderWhen, number> = { before: 60, on: 0, after: 120 };
/** A reminder row as typed in the editor; days stays a string so it can be empty mid-edit. */
type EditorRow = { when: ReminderWhen; days: string; channel: SendChannel };

function toEditorRow(s: ReminderStep): EditorRow {
  const r = offsetToRow(s.offsetDays);
  return { when: r.when, days: String(r.days), channel: s.channel };
}
/** Clamps a typed day count to what the chosen direction allows (before 1..60, after 1..120). */
function clampDays(when: ReminderWhen, days: string): string {
  if (when === "on") return days;
  const n = Math.min(Math.max(Math.round(Number(days)) || 1, 1), MAX_DAYS[when]);
  return String(n);
}
function toStep(r: EditorRow): ReminderStep {
  const n = Math.min(Math.max(Math.round(Number(r.days)) || 1, 1), MAX_DAYS[r.when] || 1);
  return { offsetDays: rowToOffset({ when: r.when, days: n }), channel: r.channel };
}

const CADENCES: AccountCadence[] = ["weekly", "biweekly", "monthly"];
const CHANNELS: SendChannel[] = ["sms", "email", "both"];

export default function PlanEditor({ account, busy, onSave, onCancel }: Props) {
  const t = useTranslations("admin_accounts");
  const [rows, setRows] = useState<EditorRow[]>(() => account.reminderPlan.map(toEditorRow));
  const [f, setF] = useState<Omit<PlanPatch, "reminderPlan">>({
    name: account.name, billingName: account.billingName ?? "", billingPhone: account.billingPhone ?? "",
    billingEmail: account.billingEmail ?? "", locale: account.locale, cadence: account.cadence, issueDay: account.issueDay,
    termsDays: account.termsDays, statementChannel: account.statementChannel,
    notes: account.notes ?? "", taxExemption: account.taxExemption,
  });
  const [saved, setSaved] = useState(false);

  function set<K extends keyof Omit<PlanPatch, "reminderPlan">>(k: K, v: PlanPatch[K]) {
    setSaved(false);
    setF((p) => ({ ...p, [k]: v }));
  }
  function setCadence(c: AccountCadence) {
    setSaved(false);
    setF((p) => ({ ...p, cadence: c, issueDay: c === "monthly" ? Math.min(Math.max(p.issueDay, 1), 28) : Math.min(p.issueDay, 6) }));
  }
  function setRow(i: number, patch: Partial<EditorRow>) {
    setSaved(false);
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Field label={t("form_name")} value={f.name} onChange={(e) => set("name", e.target.value)} />
      <Field label={t("form_billing_name")} value={f.billingName} onChange={(e) => set("billingName", e.target.value)} />
      <Field label={t("form_billing_phone")} inputMode="tel" value={f.billingPhone} onChange={(e) => set("billingPhone", e.target.value)} />
      <Field label={t("form_billing_email")} inputMode="email" value={f.billingEmail} onChange={(e) => set("billingEmail", e.target.value)} />
      <Select label={t("form_locale")} value={f.locale} onChange={(e) => set("locale", e.target.value as "en" | "es")}>
        <option value="es">Español</option><option value="en">English</option>
      </Select>
      <Select label={t("form_cadence")} value={f.cadence} onChange={(e) => setCadence(e.target.value as AccountCadence)}>
        {CADENCES.map((c) => <option key={c} value={c}>{t(`cadence_${c}`)}</option>)}
      </Select>
      {f.cadence === "monthly" ? (
        <Field label={t("form_issue_day")} type="number" min={1} max={28} value={f.issueDay} onChange={(e) => set("issueDay", Number(e.target.value))} />
      ) : (
        <Select label={t("form_issue_day")} value={f.issueDay} onChange={(e) => set("issueDay", Number(e.target.value))}>
          {[0, 1, 2, 3, 4, 5, 6].map((d) => <option key={d} value={d}>{t(`weekday_${d}`)}</option>)}
        </Select>
      )}
      <Field label={t("form_terms_days")} type="number" min={0} max={120} value={f.termsDays} onChange={(e) => set("termsDays", Number(e.target.value))} />
      <Select label={t("form_statement_channel")} value={f.statementChannel} onChange={(e) => set("statementChannel", e.target.value as SendChannel)}>
        {CHANNELS.map((c) => <option key={c} value={c}>{t(`channel_${c}`)}</option>)}
      </Select>
      <div className="min-w-0 md:col-span-2">
        <div className={LABEL}>{t("form_reminders")}</div>
        <ul className="divide-y divide-admin-line">
          {rows.map((r, i) => (
            <li key={i}>
              <div role="group" aria-label={t("reminder_n", { n: i + 1 })} className="flex flex-wrap items-center gap-2 py-2">
                <input type="number" min={1} max={MAX_DAYS[r.when] || undefined} value={r.days} disabled={r.when === "on"} aria-label={t("reminder_days_aria")}
                  onChange={(e) => setRow(i, { days: e.target.value })}
                  onBlur={() => { const d = clampDays(r.when, r.days); if (d !== r.days) setRow(i, { days: d }); }}
                  className={`${FIELD} max-w-20 disabled:opacity-40`} />
                <span className="text-[13px] text-mute-600">{t("reminder_days_unit")}</span>
                <select value={r.when} aria-label={t("reminder_when_aria")}
                  onChange={(e) => {
                    const when = e.target.value as ReminderWhen;
                    setRow(i, { when, days: clampDays(when, r.days) });
                  }}
                  className={`${FIELD} max-w-60 flex-[1_1_160px]`}>
                  {WHENS.map((w) => <option key={w} value={w}>{t(`reminder_when_${w}`)}</option>)}
                </select>
                <select value={r.channel} aria-label={t("send_channel_pick")} onChange={(e) => setRow(i, { channel: e.target.value as SendChannel })} className={`${FIELD} max-w-40 flex-[1_1_128px]`}>
                  {CHANNELS.map((c) => <option key={c} value={c}>{t(`channel_${c}`)}</option>)}
                </select>
                <button type="button" aria-label={t("remove_reminder", { n: i + 1 })} onClick={() => { setSaved(false); setRows((rs) => rs.filter((_, j) => j !== i)); }}
                  className="grid size-11 shrink-0 place-items-center rounded-full text-mute-600 transition-colors hover:bg-mute-100/60 hover:text-ink focus-visible:outline-2 focus-visible:outline-rouge">
                  <X size={16} weight="bold" aria-hidden />
                </button>
              </div>
            </li>
          ))}
        </ul>
        <AdminButton variant="ghost" icon={Plus} className="-ml-4" onClick={() => { setSaved(false); setRows((rs) => [...rs, { when: "on", days: "0", channel: "sms" }]); }}>{t("add_step")}</AdminButton>
      </div>
      <div className="md:col-span-2">
        <TaxExemptFields value={f.taxExemption} onChange={(v) => set("taxExemption", v)} today={localYmd()} idPrefix="acct" />
      </div>
      <div className="md:col-span-2"><TextArea label={t("form_notes")} value={f.notes} onChange={(e) => set("notes", e.target.value)} rows={2} /></div>
      <div className="flex flex-wrap items-center gap-3 md:col-span-2">
        <AdminButton variant="primary" disabled={busy || f.name.trim().length === 0 || (f.taxExemption.exempt && !f.taxExemption.cert?.trim())} onClick={async () => setSaved(await onSave({ ...f, reminderPlan: rows.map(toStep) }))}>{t("save")}</AdminButton>
        {onCancel && <AdminButton disabled={busy} onClick={onCancel}>{t("cancel")}</AdminButton>}
        {saved && <span role="status" className="text-[15px] font-medium text-admin-good-ink">{t("saved")}</span>}
      </div>
    </div>
  );
}
