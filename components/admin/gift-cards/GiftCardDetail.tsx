"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowBendUpLeft, Check, Copy, PaperPlaneTilt, Prohibit, ShoppingBag } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import EmptyState from "@/components/admin/ui/EmptyState";
import Notice from "@/components/admin/ui/Notice";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import { money } from "@/components/admin/ui/money";
import { formatDate } from "@/lib/format-datetime";
import type { GiftCard, GiftCardRedemption } from "@/types/gift-card";
import BalanceBar from "./BalanceBar";

/** What went out and what didn't: the email and the text can end differently. */
type Result = { done: string[]; failed: string[] };

export default function GiftCardDetail({ id, usable, onVoided }: { id: string; usable?: boolean; onVoided: () => void }) {
  const t = useTranslations("admin_gift_cards");
  const locale = useLocale();
  const [data, setData] = useState<{ card: GiftCard; redemptions: GiftCardRedemption[] } | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [copied, setCopied] = useState(false);
  // State arrives a beat late: a second press in the same instant would send the card twice.
  const inFlight = useRef(false);

  const load = useCallback(async () => {
    setLoadFailed(false);
    try {
      const res = await fetch(`/api/admin/gift-cards/${id}`);
      if (!res.ok) throw new Error(String(res.status));
      const d = (await res.json()) as { card: GiftCard; redemptions?: GiftCardRedemption[] };
      setData({ card: d.card, redemptions: d.redemptions ?? [] });
    } catch {
      setLoadFailed(true);
    }
  }, [id]);
  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!copied) return;
    const h = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(h);
  }, [copied]);

  if (loadFailed) return <Notice action={<AdminButton onClick={() => void load()}>{t("retry")}</AdminButton>}>{t("detail_load_error")}</Notice>;
  if (!data) return <EmptyState loaded={false}>{null}</EmptyState>;
  const { card, redemptions } = data;

  async function run(action: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setResult(null);
    try { await action(); } finally { inFlight.current = false; setBusy(false); }
  }

  const voidCard = () => run(async () => {
    try {
      const res = await fetch(`/api/admin/gift-cards/${id}/void`, { method: "POST" });
      if (!res.ok) throw new Error(String(res.status));
      onVoided();
    } catch {
      setResult({ done: [], failed: [t("void_error")] });
    }
  });

  const resend = () => run(async () => {
    try {
      const res = await fetch(`/api/admin/gift-cards/${id}/resend`, { method: "POST" });
      if (!res.ok) throw new Error(String(res.status));
      const r = (await res.json()) as { ok: boolean; smsSent?: boolean };
      const next: Result = { done: [], failed: [] };
      (r.ok ? next.done : next.failed).push(t(r.ok ? "email_sent" : "email_failed"));
      if (card.recipientPhone) (r.smsSent ? next.done : next.failed).push(t(r.smsSent ? "sms_sent" : "sms_failed"));
      setResult(next);
    } catch {
      setResult({ done: [], failed: [t("resend_error")] });
    }
  });

  async function copy() {
    try {
      await navigator.clipboard.writeText(card.code);
      setCopied(true);
      setResult(null);
    } catch {
      setResult({ done: [], failed: [t("copy_error")] });
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="font-display text-[28px] leading-tight text-ink">{money(card.balanceCents)} <span className="font-sans text-[15px] text-mute-600">/ {money(card.initialCents)}</span></p>
        <BalanceBar balanceCents={card.balanceCents} initialCents={card.initialCents} usable={usable} className="mt-2" />
        <div className="mt-4 text-[15px] text-ink [overflow-wrap:anywhere]">
          {card.recipientName && <p className="font-bold">{card.recipientName}</p>}
          <p>{card.recipientEmail}</p>
          {card.recipientPhone && <p>{card.recipientPhone}</p>}
        </div>
      </div>

      <div>
        <div className="flex flex-wrap gap-2">
          <AdminButton icon={PaperPlaneTilt} disabled={busy} onClick={() => void resend()}>{t(card.recipientPhone ? "detail_resend_both" : "detail_resend")}</AdminButton>
          <AdminButton icon={copied ? Check : Copy} onClick={() => void copy()}>{t(copied ? "copied" : "detail_copy")}</AdminButton>
          {card.status !== "void" && (
            <AdminButton variant="danger" icon={Prohibit} disabled={busy}
              onClick={() => { if (window.confirm(t("void_confirm", { code: card.code, amount: money(card.balanceCents) }))) void voidCard(); }}>
              {t("detail_void")}
            </AdminButton>
          )}
        </div>
        {result && result.done.length > 0 && <p role="status" className="mt-3 text-[15px] font-medium text-admin-good-ink">{result.done.join(" ")}</p>}
        {result && result.failed.length > 0 && <div className="mt-3"><Notice>{result.failed.join(" ")}</Notice></div>}
      </div>

      <div>
        <SectionTitle title={t("detail_history")} />
        {redemptions.length === 0 ? <div className="mt-2"><EmptyState>{t("detail_history_empty")}</EmptyState></div> : (
          <ul className="mt-1 divide-y divide-admin-line text-[15px]">
            {redemptions.map((h) => {
              const refund = h.type === "refund";
              const Icon = refund ? ArrowBendUpLeft : ShoppingBag;
              return (
                <li key={h.id} className="flex items-center gap-3 py-3">
                  <Icon size={18} aria-hidden className="shrink-0 text-mute-500" />
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{t(refund ? "history_refund" : "history_redeem")}</span>
                    <span className="block text-[13px] text-mute-600">{h.orderId && <><span>#{h.orderId.slice(-6)}</span> · </>}{formatDate(h.createdAt, locale)}</span>
                  </span>
                  <span className="whitespace-nowrap font-display text-lg">{refund ? "+" : "−"}{money(Math.abs(h.amountCents))}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
