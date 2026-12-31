"use client";
import { useTranslations } from "next-intl";
import { ArrowSquareOut, PaperPlaneTilt } from "@phosphor-icons/react/dist/ssr";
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
import type { NoticeSummary } from "@/lib/partner-notices";
import { monthName, shopDateTime, totalMoney, type Locale } from "./shared";

type Props = {
  locale: Locale;
  statements: CommissionStatement[];
  paidThisYearCents: number;
  /** Who was already told about each report. */
  notices: NoticeSummary[];
  /** Whether there is someone to tell about this one. */
  canNotify: (s: CommissionStatement) => boolean;
  busy: boolean;
  outcome: Outcome | null;
  onNotify: (s: CommissionStatement) => void;
  onPay: (s: CommissionStatement) => void;
  onUnpay: (s: CommissionStatement) => void;
  onVoid: (s: CommissionStatement) => void;
};

const TONE: Record<StatementStatus, StatusTone> = { open: "attention", paid: "good", settled: "neutral", void: "neutral" };

export default function StatementsCard({ locale, statements, paidThisYearCents, notices, canNotify, busy, outcome, onNotify, onPay, onUnpay, onVoid }: Props) {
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

  /** Names only when someone was not told: the usual case stays one short line. */
  function told(s: CommissionStatement) {
    const people = notices.find((n) => n.statementId === s.id)?.people ?? [];
    const names = (outcome: (typeof people)[number]["outcome"]) =>
      people.filter((p) => p.outcome === outcome && (outcome === "sent" || p.hasAccess)).map((p) => p.name);
    // Nothing left to do about a notice they did not get.
    const gone = people.filter((p) => p.outcome !== "sent" && !p.hasAccess).map((p) => p.name);
    const sent = people.filter((p) => p.outcome === "sent");
    const when = sent.length > 0 && shopDateTime(sent.map((p) => p.at).sort().at(-1)!, locale);
    const rest = (["unconfirmed", "failed", "skipped"] as const)
      .filter((o) => names(o).length > 0).map((o) => t(`notice_${o}`, { count: names(o).length, names: names(o).join(", ") })).join(" · ");
    return (
      <>
        {/* The server and the browser may write the time with different spaces. */}
        {when && (
          <p suppressHydrationWarning className="text-[13px] text-mute-600 [overflow-wrap:anywhere]">
            {rest || gone.length > 0 ? t("notice_sent", { names: names("sent").join(", "), when }) : t("notified_line", { count: sent.length, when })}
          </p>
        )}
        {rest && <p className="text-[13px] font-medium text-admin-urgent-ink [overflow-wrap:anywhere]">{rest}</p>}
        {gone.length > 0 && <p className="text-[13px] text-mute-600 [overflow-wrap:anywhere]">{t("notice_gone", { count: gone.length, names: gone.join(", ") })}</p>}
      </>
    );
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
                {told(s)}
                <div className="flex flex-wrap items-center gap-2">
                  {(["en", "es"] as const).map((lang) => (
                    <AdminButton key={lang} variant="ghost" icon={ArrowSquareOut} target="_blank" rel="noreferrer"
                      href={`/api/admin/funeral-homes/statements/${s.id}/document?locale=${lang}`}
                      aria-label={t(`view_${lang}_label`, { number: s.number })}>{t(`view_${lang}`)}</AdminButton>
                  ))}
                  {canNotify(s) && (
                    <AdminButton icon={PaperPlaneTilt} disabled={busy} aria-label={`${t("notify")} ${s.number}`} onClick={() => onNotify(s)}>{t("notify")}</AdminButton>
                  )}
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
