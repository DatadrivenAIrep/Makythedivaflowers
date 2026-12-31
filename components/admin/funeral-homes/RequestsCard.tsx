"use client";
import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useTranslations } from "next-intl";
import { Copy, PaperPlaneTilt } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Card from "@/components/admin/ui/Card";
import { FIELD } from "@/components/admin/ui/Field";
import Result, { type Outcome } from "@/components/admin/ui/Result";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import StatusTag from "@/components/admin/ui/StatusTag";
import { money } from "@/components/admin/ui/money";
import { formatPhoneUS } from "@/lib/format";
import type { PanelRequest } from "@/lib/funeral-partner-overview";
import { dayAndTime } from "@/lib/partner-order-format";
import { SHOP_TZ } from "@/lib/tv-slots";
import type { Locale } from "./shared";

/** What came of a press, and on which request. */
export type RequestOutcome = Outcome & { request?: PanelRequest };

type Props = {
  locale: Locale;
  requests: PanelRequest[];
  /** Only an active home's links are texted again. */
  active: boolean;
  smsOff: boolean;
  busy: boolean;
  outcome: RequestOutcome | null;
  onResend: (r: PanelRequest) => void;
  onCancel: (r: PanelRequest) => void;
};

/** What the home's directors sent to families: the same they see, with what the shop can do about it. */
export default function RequestsCard({ locale, requests, active, smsOff, busy, outcome, onResend, onCancel }: Props) {
  const t = useTranslations("admin_funeral_homes");
  const waiting = requests.filter((r) => r.state === "waiting");
  const closed = requests.filter((r) => r.state !== "waiting");
  const topRef = useRef<HTMLDivElement>(null);
  const said = outcome?.text;
  const about = outcome?.request;
  // It shows in its row, which may be far down the list. With the row gone it goes on top, and says whose order it was.
  const onTop = !!said && !waiting.some((r) => r.id === about?.id);
  useEffect(() => {
    if (onTop) topRef.current?.scrollIntoView?.({ block: "center" });
  }, [onTop, said, about?.id]);
  if (requests.length === 0 && !outcome) return null;

  return (
    <section aria-label={t("requests_title")}>
      <Card>
        <SectionTitle title={t("requests_title")} note={waiting.length > 0 ? waiting.length : undefined} />
        <div ref={topRef}><Result outcome={onTop && outcome ? { ...outcome, text: about ? `${t("request_for", { name: about.recipientName })}. ${said}` : said } : null} /></div>
        {smsOff && waiting.length > 0 && (
          <p className="mt-3 rounded-xl bg-admin-attention px-3 py-2 text-[15px] text-admin-attention-ink">{t("requests_sms_off")}</p>
        )}
        {waiting.length === 0 ? <p className="mt-2 text-[15px] text-mute-600">{t("requests_none")}</p> : (
          <ul className="divide-y divide-admin-line text-[15px]">
            {waiting.map((r) => (
              <WaitingRow key={r.id} locale={locale} request={r} active={active} busy={busy} outcome={r.id === about?.id ? outcome : null}
                onResend={() => onResend(r)} onCancel={() => onCancel(r)} />
            ))}
          </ul>
        )}
        {closed.length > 0 && (
          <details className="border-t border-admin-line text-[15px]">
            <summary className="min-h-11 w-fit cursor-pointer py-2.5 text-mute-600">{t("requests_closed", { count: closed.length })}</summary>
            <ul className="divide-y divide-admin-line">
              {closed.map((r) => (
                <li key={r.id} className="space-y-1 py-3">
                  <Facts locale={locale} request={r} />
                  <p className="font-medium text-ink">{t(r.state === "canceled" ? "request_state_canceled" : "request_state_expired")}</p>
                </li>
              ))}
            </ul>
          </details>
        )}
      </Card>
    </section>
  );
}

function Facts({ locale, request: r }: { locale: Locale; request: PanelRequest }) {
  const t = useTranslations("admin_funeral_homes");
  return (
    <div className="flex items-start gap-x-4">
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <p className="font-bold text-ink">{t("request_for", { name: r.recipientName })}</p>
        {r.titles.map((title, i) => <p key={i} className="text-ink">{title.qty > 1 && `${title.qty} × `}{title[locale]}</p>)}
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-mute-600">
          {dayAndTime(r.dueDate, r.dueTime, locale)}
          {r.soon && <StatusTag tone={r.soon === "today" ? "urgent" : "attention"}>{t(`request_${r.soon}`)}</StatusTag>}
        </p>
        <p className="text-mute-600">{t("request_payer", { name: r.payerName })} · <span className="whitespace-nowrap">{formatPhoneUS(r.payerPhone)}</span></p>
        {r.sentBy && <p className="text-mute-600">{t("request_sent_by", { name: r.sentBy })}</p>}
      </div>
      <span className="whitespace-nowrap font-display text-lg text-ink">{money(r.totalCents)}</span>
    </div>
  );
}

/** False until the browser has looked at its own clock, so that the server draws the same. */
function useHasCome(at: string | null): boolean {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!at) return;
    const wait = Date.parse(at) - Date.now();
    if (wait <= 0) {
      setNow(Date.now());
      return;
    }
    const timer = setTimeout(() => setNow(Date.now()), wait + 500);
    return () => clearTimeout(timer);
  }, [at]);
  return !at || Date.parse(at) <= now;
}

type RowProps = { locale: Locale; request: PanelRequest; active: boolean; busy: boolean; outcome: Outcome | null; onResend: () => void; onCancel: () => void };

function WaitingRow({ locale, request: r, active, busy, outcome: said, onResend, onCancel }: RowProps) {
  const t = useTranslations("admin_funeral_homes");
  const { outcome, resendsLeft, canResendAt } = r.send;
  const hasCome = useHasCome(canResendAt);
  const reasonId = useId();
  const about = (label: string) => `${label} · ${r.recipientName}`;
  const resend = t("request_resend", { left: resendsLeft });

  let reason = "";
  if (!active) reason = t("request_resend_inactive");
  // Before the time: without resends left there is no time to wait for.
  else if (resendsLeft === 0) reason = t("request_resend_none");
  else if (canResendAt && !hasCome) {
    reason = t("request_resend_at", {
      time: new Date(canResendAt).toLocaleTimeString(locale === "es" ? "es-US" : "en-US", { hour: "numeric", minute: "2-digit", timeZone: SHOP_TZ }),
    });
  }

  return (
    <li className="space-y-2 py-3">
      <Facts locale={locale} request={r} />
      <p className={`font-medium ${outcome === "sent" ? "text-admin-good-ink" : "text-admin-urgent-ink"}`}>{t(`request_send_${outcome}`)}</p>
      <div className="flex flex-wrap items-center gap-2">
        <AdminButton icon={PaperPlaneTilt} disabled={busy || reason !== ""} aria-label={about(resend)} aria-describedby={reason ? reasonId : undefined} onClick={onResend}>{resend}</AdminButton>
        {r.payUrl && <CopyPayLink url={r.payUrl} label={about(t("copy_link"))} />}
        <AdminButton variant="danger" className="sm:order-1 sm:ml-auto" disabled={busy} aria-label={about(t("request_cancel"))} onClick={onCancel}>{t("request_cancel")}</AdminButton>
      </div>
      {/* The server and the browser may write the time with different spaces. */}
      {reason && <p id={reasonId} suppressHydrationWarning className="text-[13px] text-mute-600">{reason}</p>}
      <Result outcome={said} className="" />
    </li>
  );
}

function CopyPayLink({ url, label }: { url: string; label: string }) {
  const t = useTranslations("admin_funeral_homes");
  const [said, setSaid] = useState<"" | "copied_link" | "copy_by_hand">("");
  const ref = useRef<HTMLTextAreaElement>(null);

  async function copy() {
    setSaid("");
    try {
      await navigator.clipboard.writeText(url);
      setSaid("copied_link");
    } catch {
      // No clipboard (an old browser, or not a secure page): leave it ready to copy by hand.
      flushSync(() => setSaid("copy_by_hand"));
      ref.current?.focus();
      ref.current?.select();
    }
  }

  return (
    <>
      <AdminButton icon={Copy} aria-label={label} onClick={() => void copy()}>{t("copy_link")}</AdminButton>
      {/* Always there, so that a screen reader hears what is put in it. */}
      <p aria-live="polite" className={said ? `order-2 basis-full font-medium ${said === "copied_link" ? "text-admin-good-ink" : "text-admin-urgent-ink"}` : "sr-only"}>{said && t(said)}</p>
      {said === "copy_by_hand" && (
        <textarea ref={ref} readOnly rows={2} value={url} aria-label={t("request_link")} className={`${FIELD} order-2 block resize-none py-2.5 [overflow-wrap:anywhere]`} />
      )}
    </>
  );
}
