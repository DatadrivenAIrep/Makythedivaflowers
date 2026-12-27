"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowSquareOut, Check, Copy } from "@phosphor-icons/react/dist/ssr";
import { formatDateOnly } from "@/lib/format-datetime";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import EmptyState from "@/components/admin/ui/EmptyState";
import { FIELD } from "@/components/admin/ui/Field";
import Notice from "@/components/admin/ui/Notice";
import StatusTag from "@/components/admin/ui/StatusTag";
import { money } from "@/components/admin/ui/money";
import { STATEMENT_TONE } from "@/components/admin/ui/status-tones";
import type { StatementView } from "@/lib/house-account-detail";
import type { SendChannel } from "@/types/house-account";

type Props = {
  locale: string; statements: StatementView[]; defaultChannel: SendChannel; busy: boolean;
  onSend: (sid: string, channel: SendChannel) => void; onVoid: (sid: string) => void;
};
const COLS = "sm:grid-cols-[6.5rem_7rem_minmax(0,1.6fr)_7rem_7rem_7rem] sm:items-center";

export default function StatementsTable({ locale, statements, defaultChannel, busy, onSend, onVoid }: Props) {
  const t = useTranslations("admin_accounts");
  const [channel, setChannel] = useState<Record<string, SendChannel>>({});
  const [copy, setCopy] = useState<{ id: string; ok: boolean } | null>(null);
  useEffect(() => {
    if (!copy?.ok) return;
    const h = setTimeout(() => setCopy(null), 1500);
    return () => clearTimeout(h);
  }, [copy]);

  async function copyLink(s: StatementView) {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/s/${s.code}`);
      setCopy({ id: s.id, ok: true });
    } catch {
      setCopy({ id: s.id, ok: false });
    }
  }

  if (statements.length === 0) return <EmptyState>{t("st_empty")}</EmptyState>;
  return (
    <div className="text-[15px]">
      <div aria-hidden="true" className={`hidden gap-x-3 border-b border-admin-line py-2 text-left text-[13px] font-medium text-mute-600 sm:grid ${COLS}`}>
        <span>{t("st_number")}</span><span>{t("st_status")}</span><span>{t("st_period")}</span><span>{t("st_due")}</span>
        <span className="text-right">{t("st_closing")}</span><span className="text-right">{t("st_due_amount")}</span>
      </div>
      <ul role="list" className="divide-y divide-admin-line">
        {statements.map((s) => {
          const copied = copy?.id === s.id && copy.ok;
          const pick = channel[s.id] ?? defaultChannel;
          return (
            <li key={s.id} className={`grid grid-cols-2 gap-x-3 gap-y-1.5 py-3 ${COLS}`}>
              <span className="font-bold">{s.number}</span>
              <span className="justify-self-end sm:justify-self-start"><span className="sr-only">{t("st_status")}: </span><StatusTag tone={STATEMENT_TONE[s.status]}>{t(`st_${s.status}`)}</StatusTag></span>
              <span className="col-span-2 sm:col-span-1"><span className="sr-only">{t("st_period")}: </span>{formatDateOnly(s.periodStart, locale)} – {formatDateOnly(s.periodEnd, locale)}</span>
              <span className="col-span-2 sm:col-span-1 sm:whitespace-nowrap"><span className="text-[13px] text-mute-600 sm:sr-only">{t("st_due")}: </span>{formatDateOnly(s.dueDate, locale)}</span>
              <span className="sm:text-right"><span className="block text-[13px] text-mute-600 sm:sr-only">{t("st_closing")}</span><span className="font-display text-lg">{money(s.closingCents)}</span></span>
              <span className="text-right"><span className="block text-[13px] text-mute-600 sm:sr-only">{t("st_due_amount")}</span><span className="font-display text-lg">{money(s.dueCents)}</span></span>
              <div className="col-span-2 flex flex-wrap items-center gap-2 sm:col-span-full">
                <AdminButton variant="ghost" icon={ArrowSquareOut} href={`/s/${s.code}`} target="_blank" rel="noreferrer" className="-ml-4" aria-label={`${t("view")} ${s.number}`}>{t("view")}</AdminButton>
                <AdminButton variant="ghost" icon={copied ? Check : Copy} aria-label={`${t(copied ? "link_copied" : "copy_link")} ${s.number}`} onClick={() => void copyLink(s)}>{t(copied ? "link_copied" : "copy_link")}</AdminButton>
                {s.status !== "void" && (
                  <span className="flex items-center gap-2">
                    <select aria-label={`${t("send_channel_pick")} · ${s.number}`} value={pick}
                      onChange={(e) => setChannel((c) => ({ ...c, [s.id]: e.target.value as SendChannel }))} className={`${FIELD} max-w-40`}>
                      {(["sms", "email", "both"] as SendChannel[]).map((c) => <option key={c} value={c}>{t(`channel_${c}`)}</option>)}
                    </select>
                    <AdminButton disabled={busy} aria-label={`${t("send_short")} ${s.number}`} onClick={() => onSend(s.id, pick)}>{t("send_short")}</AdminButton>
                  </span>
                )}
                {s.status === "open" && (
                  <AdminButton variant="danger" disabled={busy} className="sm:ml-auto" aria-label={`${t("void")} ${s.number}`}
                    onClick={() => { if (window.confirm(t("void_confirm"))) onVoid(s.id); }}>{t("void")}</AdminButton>
                )}
              </div>
              {copy?.id === s.id && !copy.ok && <div className="col-span-full"><Notice>{t("copy_error")}</Notice></div>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
