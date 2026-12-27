"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { formatDateOnly } from "@/lib/format-datetime";
import { shopDateStr } from "@/lib/tv-slots";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import type { ScheduledSend } from "@/types/house-account";
import EmptyState from "@/components/admin/ui/EmptyState";
import { FIELD } from "@/components/admin/ui/Field";
import StatusTag from "@/components/admin/ui/StatusTag";
import { SEND_TONE } from "@/components/admin/ui/status-tones";
import { sendLabel, type Translate } from "./send-label";

type StatementRef = { number: string; dueDate: string };
type Props = {
  locale: string; sends: ScheduledSend[]; statements: Record<string, StatementRef>; busy: boolean;
  onAction: (id: string, action: "sendNow" | "skip" | "reschedule", date?: string) => Promise<boolean>;
};
const PENDING = new Set(["scheduled", "sending"]);
// One grid definition shared by the header and every row (from `lg` up; stacked blocks below).
// Every track is fixed or fr, never `auto`: the header and each row are separate grids, so a
// content-sized track would resolve differently in each and the columns would drift apart.
const COLS = "lg:grid lg:grid-cols-[7rem_minmax(0,1fr)_7rem_8rem_21rem] lg:items-center lg:gap-x-3";

export default function SendsQueue({ locale, sends, statements, busy, onAction }: Props) {
  const t = useTranslations("admin_accounts");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [date, setDate] = useState("");
  if (sends.length === 0) return <EmptyState>{t("queue_empty")}</EmptyState>;

  const today = shopDateStr(new Date());
  const upcoming = sends.filter((s) => PENDING.has(s.status)).sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor));
  const history = sends.filter((s) => !PENDING.has(s.status)).sort((a, b) => b.scheduledFor.localeCompare(a.scheduledFor));

  function row(s: ScheduledSend) {
    const st = statements[s.statementId];
    const label = sendLabel(s.kind, s.scheduledFor, st?.dueDate, t as unknown as Translate);
    const due = s.scheduledFor <= today;
    const detail = s.error ?? s.smsSid ?? "";
    return (
      <li key={s.id} className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 py-3 ${COLS}`}>
        <span className="w-full whitespace-nowrap font-medium lg:w-auto lg:font-normal">{formatDateOnly(s.scheduledFor, locale)}</span>
        <span id={`queue-${s.id}`} className="w-full min-w-0 lg:w-auto">
          {label} · {st?.number ?? s.statementId}
          {detail && <span className={`block text-[13px] text-mute-600 ${s.error ? "break-words" : "truncate"}`} title={s.error ?? s.body ?? ""}>{detail}</span>}
        </span>
        <span><span className="sr-only">{t("queue_channel")}: </span>{t(`channel_${s.channel}`)}</span>
        <span><span className="sr-only">{t("queue_status")}: </span><StatusTag tone={SEND_TONE[s.status]}>{t(`send_status_${s.status}`)}</StatusTag></span>
        <div className="mt-1 w-full lg:mt-0 lg:w-auto">
          {s.status === "scheduled" && (editingId === s.id ? (
            <div className="flex flex-wrap items-center gap-2">
              <input type="date" aria-label={t("reschedule_date")} min={today} value={date} onChange={(e) => setDate(e.target.value)}
                className={`${FIELD} max-w-44`} />
              <AdminButton variant="primary" disabled={busy || !date || date < today}
                onClick={async () => { if (await onAction(s.id, "reschedule", date)) setEditingId(null); }}>{t("reschedule_apply")}</AdminButton>
              <AdminButton variant="secondary" onClick={() => setEditingId(null)}>{t("cancel")}</AdminButton>
            </div>
          ) : (
            <div className="flex flex-wrap gap-1">
              <AdminButton variant={due ? "outline" : "secondary"} disabled={busy} aria-describedby={`queue-${s.id}`} onClick={() => onAction(s.id, "sendNow")}>{t("send_now")}</AdminButton>
              <AdminButton variant="ghost" disabled={busy} aria-describedby={`queue-${s.id}`} onClick={() => onAction(s.id, "skip")}>{t("skip")}</AdminButton>
              <AdminButton variant="ghost" disabled={busy} aria-describedby={`queue-${s.id}`} onClick={() => { setEditingId(s.id); setDate(s.scheduledFor < today ? today : s.scheduledFor); }}>{t("reschedule")}</AdminButton>
            </div>
          ))}
        </div>
      </li>
    );
  }

  function group(title: string, rows: ScheduledSend[]) {
    if (rows.length === 0) return null;
    return (
      <div className="mb-4 last:mb-0">
        <h3 className="text-[15px] font-bold text-ink">{title}</h3>
        <div aria-hidden="true" className={`hidden border-b border-admin-line py-2 text-left text-[13px] font-medium text-mute-600 ${COLS}`}>
          <span>{t("queue_when")}</span><span>{t("queue_what")}</span><span>{t("queue_channel")}</span>
          <span>{t("queue_status")}</span><span />
        </div>
        <ul role="list" className="divide-y divide-admin-line text-[15px]">{rows.map(row)}</ul>
      </div>
    );
  }

  return <>{group(t("queue_upcoming"), upcoming)}{group(t("queue_history"), history)}</>;
}
