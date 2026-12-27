"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft, Plus } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Avatar from "@/components/admin/ui/Avatar";
import Card from "@/components/admin/ui/Card";
import EmptyState from "@/components/admin/ui/EmptyState";
import Notice from "@/components/admin/ui/Notice";
import PageHeading from "@/components/admin/ui/PageHeading";
import SidePanel from "@/components/admin/ui/SidePanel";
import StatBand from "@/components/admin/ui/StatBand";
import StatusTag from "@/components/admin/ui/StatusTag";
import { money } from "@/components/admin/ui/money";
import { GIFT_CARD_TONE } from "@/components/admin/ui/status-tones";
import type { GiftCardListItem, GiftCardStats } from "@/lib/gift-card-storage";
import { formatDate } from "@/lib/format-datetime";
import BalanceBar from "./BalanceBar";
import GiftCardDetail from "./GiftCardDetail";
import IssueGiftCardForm, { type IssueResult } from "./IssueGiftCardForm";

type Props = { initialCards: GiftCardListItem[]; initialStats: GiftCardStats; locale: "en" | "es" };

export default function GiftCardsView({ initialCards, initialStats, locale }: Props) {
  const t = useTranslations("admin_gift_cards");
  const [cards, setCards] = useState(initialCards);
  const [stats, setStats] = useState(initialStats);
  const [stale, setStale] = useState(false);
  const [issuing, setIssuing] = useState(false);
  const [sending, setSending] = useState(false);
  const [issued, setIssued] = useState<IssueResult | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const seqRef = useRef(0);
  const open = cards.find((c) => c.id === openId);

  async function refresh() {
    const seq = ++seqRef.current;
    try {
      const res = await fetch("/api/admin/gift-cards");
      if (!res.ok) throw new Error(String(res.status));
      const d = (await res.json()) as { cards: GiftCardListItem[]; stats: GiftCardStats };
      if (seq !== seqRef.current) return;
      setCards(d.cards);
      setStats(d.stats);
      setStale(false);
    } catch {
      if (seq === seqRef.current) setStale(true);
    }
  }

  const smsFailed = issued !== null && Boolean(issued.card.recipientPhone) && !issued.smsSent;

  return (
    <div className="mx-auto max-w-[1152px] pb-8 pt-2 sm:pt-4">
      <Link href={`/${locale}/admin/dashboard`} className="mb-1 inline-flex min-h-11 items-center gap-1.5 text-[15px] text-rouge hover:underline">
        <ArrowLeft size={16} weight="bold" aria-hidden /> {t("back_to_dashboard")}
      </Link>
      <PageHeading wide title={t("title")} description={t("subtitle")}
        actions={<AdminButton variant="outline" icon={Plus} onClick={() => { setIssued(null); setIssuing(true); }}>{t("issue_cta")}</AdminButton>} />

      <div className="mt-5 flex flex-col gap-4">
        <StatBand items={[
          { id: "active", label: t("stat_active"), value: String(stats.activeCount) },
          { id: "pending", label: t("stat_pending"), value: money(stats.pendingCents) },
          { id: "issued", label: t("stat_issued"), value: money(stats.issuedCents) },
          { id: "redeemed", label: t("stat_redeemed"), value: money(stats.redeemedCents) },
        ]} />

        {issued?.emailSent && <p role="status" className="rounded-admin-card bg-admin-good px-4 py-3 text-[15px] font-medium text-admin-good-ink">{t("issued_ok")}</p>}
        {issued && (!issued.emailSent || smsFailed) && (
          <Notice>{[!issued.emailSent && t("issued_no_email"), smsFailed && t("sms_failed")].filter(Boolean).join(" ")}</Notice>
        )}
        {stale && <Notice action={<AdminButton onClick={() => void refresh()}>{t("retry")}</AdminButton>}>{t("list_stale")}</Notice>}

        <Card className={cards.length === 0 ? undefined : "@container p-0 sm:px-0"}>
          {cards.length === 0 ? <EmptyState>{t("empty")}</EmptyState> : (
            <table className="w-full text-[15px]">
              <thead>
                <tr className="border-b border-admin-line text-left text-[13px] text-mute-600 [&>th]:px-4 [&>th]:py-3 [&>th]:font-medium @3xl:[&>th]:px-5">
                  <th scope="col">{t("col_code")}</th>
                  <th scope="col" className="hidden @3xl:table-cell">{t("col_recipient")}</th>
                  <th scope="col">{t("col_balance")}</th>
                  <th scope="col" className="hidden @3xl:table-cell">{t("col_status")}</th>
                  <th scope="col" className="hidden @3xl:table-cell">{t("col_expires")}</th>
                  <th scope="col" className="hidden @5xl:table-cell">{t("col_reason")}</th>
                </tr>
              </thead>
              <tbody>
                {cards.map((c) => {
                  const tag = <StatusTag tone={GIFT_CARD_TONE[c.display]}>{t(`status_${c.display}`)}</StatusTag>;
                  const expires = c.expiresAt ? formatDate(c.expiresAt, locale) : "–";
                  return (
                    <tr key={c.id} onClick={() => setOpenId(c.id)}
                      className="cursor-pointer border-b border-admin-line align-top transition-colors last:border-0 hover:bg-admin-soft @3xl:align-middle [&>td]:px-4 [&>td]:py-2.5 @3xl:[&>td]:px-5">
                      <td>
                        <button type="button" onClick={(e) => { e.stopPropagation(); setOpenId(c.id); }}
                          className="min-h-11 whitespace-nowrap font-mono text-sm font-semibold text-ink underline decoration-ink/25 underline-offset-[3px] hover:decoration-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rouge">
                          {c.code}
                        </button>
                        {/* Narrow cards have no room for these columns. */}
                        <div className="pb-1 text-[13px] text-mute-600 [overflow-wrap:anywhere] @3xl:hidden">
                          {c.recipientName || c.recipientEmail}
                          {c.expiresAt && <span className="block">{t("col_expires")}: {expires}</span>}
                        </div>
                      </td>
                      <td className="hidden @3xl:table-cell">
                        <div className="flex items-center gap-3">
                          <span className="hidden @5xl:block"><Avatar name={c.recipientName?.trim() || c.recipientEmail} /></span>
                          <div className="min-w-0">
                            {c.recipientName && <div className="font-bold text-ink [overflow-wrap:anywhere]">{c.recipientName}</div>}
                            <div className="text-[13px] text-mute-600 [overflow-wrap:anywhere]">{c.recipientEmail}</div>
                          </div>
                        </div>
                      </td>
                      <td className="w-[152px] @3xl:w-[180px]">
                        <div className="pt-2.5 @3xl:pt-0"><b>{money(c.balanceCents)}</b> <span className="whitespace-nowrap text-mute-600">/ {money(c.initialCents)}</span></div>
                        <BalanceBar balanceCents={c.balanceCents} initialCents={c.initialCents} usable={c.display !== "void" && c.display !== "expired"} className="mt-1.5" />
                        <div className="mt-2 @3xl:hidden">{tag}</div>
                      </td>
                      <td className="hidden whitespace-nowrap @3xl:table-cell">{tag}</td>
                      <td className="hidden whitespace-nowrap text-mute-600 @3xl:table-cell">{expires}</td>
                      <td className="hidden text-mute-600 @5xl:table-cell">{c.reason ? t(`reason_${c.reason}`) : "–"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Card>
      </div>

      {issuing && (
        // Closing asks for the list again: a card whose answer never came may be there.
        <SidePanel title={t("issue_cta")} closeLabel={t("close")} dismissible={!sending} onClose={() => { setIssuing(false); void refresh(); }}>
          <IssueGiftCardForm onBusy={setSending} onIssued={(r) => { setIssuing(false); setIssued(r); void refresh(); }} />
        </SidePanel>
      )}
      {open && (
        <SidePanel title={<span className="font-mono text-xl">{open.code}</span>} closeLabel={t("close")} onClose={() => setOpenId(null)}
          headerExtra={
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[13px] text-mute-600">
              <StatusTag tone={GIFT_CARD_TONE[open.display]}>{t(`status_${open.display}`)}</StatusTag>
              {open.reason && <span>{t(`reason_${open.reason}`)}</span>}
              {open.expiresAt && <span>{t("col_expires")}: {formatDate(open.expiresAt, locale)}</span>}
            </div>
          }>
          <GiftCardDetail id={open.id} usable={open.display !== "void" && open.display !== "expired"} onVoided={() => {
            setOpenId(null);
            setCards((all) => all.map((c) => (c.id === open.id ? { ...c, status: "void", display: "void" } : c)));
            void refresh();
          }} />
        </SidePanel>
      )}
    </div>
  );
}
