"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { formatDateOnly } from "@/lib/format-datetime";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Card from "@/components/admin/ui/Card";
import EmptyState from "@/components/admin/ui/EmptyState";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import type { UpcomingSend } from "@/lib/house-account-sends";
import Result, { type Outcome } from "@/components/admin/ui/Result";
import { sendLabel, type Translate } from "./send-label";

type Props = {
  locale: string;
  rows: UpcomingSend[];
  busy: boolean;
  outcome: Outcome | null;
  onAction: (id: string, action: "sendNow" | "skip") => void;
};

export default function UpcomingSends({ locale, rows, busy, outcome, onAction }: Props) {
  const t = useTranslations("admin_accounts");
  return (
    <Card>
      <SectionTitle title={t("upcoming_title")} />
      <Result outcome={outcome} />
      {rows.length === 0 ? <div className="mt-2"><EmptyState>{t("upcoming_empty")}</EmptyState></div> : (
        <ul className="divide-y divide-admin-line text-[15px]">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5">
              <div id={`send-${r.id}`} className="min-w-0 flex-[1_1_260px]">
                <Link href={`/${locale}/admin/accounts/${r.accountId}`} className="-mb-2.5 inline-flex min-h-11 min-w-11 items-center font-bold text-ink underline decoration-ink/25 underline-offset-[3px] [overflow-wrap:anywhere] hover:decoration-ink">
                  {r.accountName}
                </Link>
                <p className="text-[13px] text-mute-600"><b className="font-medium text-ink">{formatDateOnly(r.scheduledFor, locale)}</b> · <span>{sendLabel(r.kind, r.scheduledFor, r.dueDate, t as unknown as Translate)} · {r.statementNumber} · {t(`channel_${r.channel}`)}</span></p>
              </div>
              <span className="flex gap-1">
                <AdminButton disabled={busy} aria-describedby={`send-${r.id}`} onClick={() => onAction(r.id, "sendNow")}>{t("send_now")}</AdminButton>
                <AdminButton variant="ghost" disabled={busy} aria-describedby={`send-${r.id}`} onClick={() => onAction(r.id, "skip")}>{t("skip")}</AdminButton>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
