"use client";
import { useTranslations } from "next-intl";
import { ArrowSquareOut } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Card from "@/components/admin/ui/Card";
import EmptyState from "@/components/admin/ui/EmptyState";
import Result, { type Outcome } from "@/components/admin/ui/Result";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import StatusTag from "@/components/admin/ui/StatusTag";
import { money } from "@/components/admin/ui/money";
import type { StatusTone } from "@/components/admin/ui/status-tones";
import type { CommissionStatement, StatementStatus } from "@/lib/commission-statements";
import { formatDateOnly } from "@/lib/format-datetime";
import { monthName, totalMoney, type Locale } from "./shared";

type Props = {
  locale: Locale;
  statements: CommissionStatement[];
  paidThisYearCents: number;
  busy: boolean;
  outcome: Outcome | null;
  onPay: (s: CommissionStatement) => void;
  onUnpay: (s: CommissionStatement) => void;
  onVoid: (s: CommissionStatement) => void;
};

const TONE: Record<StatementStatus, StatusTone> = { open: "attention", paid: "good", settled: "neutral", void: "neutral" };

export default function StatementsCard({ locale, statements, paidThisYearCents, busy, outcome, onPay, onUnpay, onVoid }: Props) {
  const t = useTranslations("admin_funeral_homes");
  // The server only voids the latest one that stands, and not while it is paid.
  const latest = statements.find((s) => s.status !== "void");
  const older = statements.some((s) => s.status !== "void" && s !== latest);
  const date = (day: string) => formatDateOnly(day, locale);

  function when(s: CommissionStatement): string | null {
    if (s.status === "open") return t("pay_by", { date: date(s.dueDate) });
    if (s.status !== "paid" || !s.paidOn) return null;
    return [t("paid_on", { date: date(s.paidOn) }), s.paidMethod && t(`method_${s.paidMethod}`), s.paidReference].filter(Boolean).join(" · ");
  }

  return (
    <section aria-label={t("statements_title")}>
      <Card>
        <SectionTitle title={t("statements_title")} note={paidThisYearCents !== 0 ? t("paid_this_year", { amount: money(paidThisYearCents) }) : undefined} />
        <Result outcome={outcome} />
        {statements.length === 0 ? <div className="mt-2"><EmptyState>{t("statements_empty")}</EmptyState></div> : (
          <ul className="divide-y divide-admin-line text-[15px]">
            {statements.map((s) => (
              <li key={s.id} className="space-y-1.5 py-3">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-bold text-ink">{s.number}</span>
                  <span className="text-mute-600">{monthName(s.month, locale)}</span>
                  <StatusTag tone={TONE[s.status]}>{t(`statement_${s.status}`)}</StatusTag>
                  <span className="ml-auto whitespace-nowrap font-display text-lg text-ink">{totalMoney(s.totalCents)}</span>
                </div>
                {when(s) && <p className="text-mute-600 [overflow-wrap:anywhere]">{when(s)}</p>}
                {s.status !== "void" && s.totalCents < 0 && <p className="text-[13px] text-mute-600">{t("statement_carried")}</p>}
                <div className="flex flex-wrap items-center gap-2">
                  {(["en", "es"] as const).map((lang) => (
                    <AdminButton key={lang} variant="ghost" icon={ArrowSquareOut} target="_blank" rel="noreferrer"
                      href={`/api/admin/funeral-homes/statements/${s.id}/document?locale=${lang}`}
                      aria-label={t(`view_${lang}_label`, { number: s.number })}>{t(`view_${lang}`)}</AdminButton>
                  ))}
                  {s.status === "open" && (
                    <AdminButton disabled={busy} aria-label={`${t("mark_paid")} ${s.number}`} onClick={() => onPay(s)}>{t("mark_paid")}</AdminButton>
                  )}
                  {s.status === "paid" && (
                    <AdminButton disabled={busy} aria-label={`${t("unpay")} ${s.number}`} onClick={() => onUnpay(s)}>{t("unpay")}</AdminButton>
                  )}
                  {s === latest && s.status !== "paid" && (
                    <AdminButton variant="danger" disabled={busy} className="sm:ml-auto" aria-label={`${t("void")} ${s.number}`} onClick={() => onVoid(s)}>{t("void")}</AdminButton>
                  )}
                </div>
                {s === latest && s.status === "paid" && <p className="text-[13px] text-mute-600">{t("void_needs_unpay")}</p>}
              </li>
            ))}
          </ul>
        )}
        {older && <p className="text-[13px] text-mute-600">{t("void_only_latest")}</p>}
      </Card>
    </section>
  );
}
