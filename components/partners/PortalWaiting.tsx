"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { AskAbout } from "@/components/partners/AskAbout";
import { CopyLink } from "@/components/partners/order/CopyLink";
import { PORTAL_BUTTON, PORTAL_H2, PORTAL_LINK, PORTAL_PRIMARY } from "@/components/partners/styles";
import { usePortalData } from "@/components/partners/usePortalData";
import { useAsk } from "@/components/partners/useAsk";
import { usePortalExit } from "@/components/partners/usePortalExit";
import { formatMoneyCents, formatPhoneUS } from "@/lib/format";
import { draftFromRepeat, isStarted, readDraft, saveDraft } from "@/lib/partner-order-draft";
import { dayAndTime } from "@/lib/partner-order-format";
import type { PortalRequest } from "@/lib/partner-request-view";
import type { Locale } from "@/types/locale";

type Props = {
  locale: Locale;
  slug: string;
  /** Whose half-made order may be in this tab, without saying who. */
  owner: string;
  /** Only an active home sends orders. Any other still sees and cancels its own. */
  active: boolean;
  initial: { requests: PortalRequest[] };
  loadedAt: string;
};

type Action = "resend" | "cancel";
const REFUSALS = ["already_paid", "stripe_unavailable", "not_active", "not_waiting", "rate_limited"] as const;
type Said =
  | "again_sent" | "again_unconfirmed" | "again_no" | "canceled_now"
  | `error_${(typeof REFUSALS)[number]}` | `error_unknown_${Action}`;

/** How the last thing they did to a request went, or what is being done to it now. */
type Doing = { what: Said } | { now: Action };

const GIVE_UP_MS = 45_000;

export function PortalWaiting({ locale, slug, owner, active, initial, loadedAt }: Props) {
  const t = useTranslations("partner_portal.waiting");
  const tFrame = useTranslations("partner_portal.frame");
  const router = useRouter();
  const exit = usePortalExit();
  const { data: { requests }, refresh } = usePortalData(`/api/partners/${slug}/requests`, initial, loadedAt);
  const headingRef = useRef<HTMLHeadingElement>(null);
  /** The codes with something under way: one at a time each. State arrives a beat late for a double tap. */
  const inFlight = useRef(new Set<string>());
  const [doings, setDoings] = useState<Record<string, Doing>>({});

  const waiting = requests.filter((r) => r.state === "waiting");
  const closed = requests.filter((r) => r.state === "canceled" || r.state === "expired");
  const newPage = `/${locale}/partners/${slug}/new`;
  /** Of the rows that are no longer there. */
  const gone = Object.entries(doings).flatMap(([code, doing]) =>
    "what" in doing && !waiting.some((r) => r.code === code) ? [{ code, what: doing.what }] : []);

  async function act(action: Action, { code }: PortalRequest) {
    if (inFlight.current.has(code)) return;
    inFlight.current.add(code);
    // What was said of rows that left has been read by now.
    const old = new Set(gone.map((g) => g.code));
    setDoings((all) => ({ ...Object.fromEntries(Object.entries(all).filter(([c]) => !old.has(c))), [code]: { now: action } }));
    const mine = new AbortController();
    const giveUp = setTimeout(() => mine.abort(), GIVE_UP_MS);
    let what: Said = `error_unknown_${action}`;
    try {
      const res = await fetch(`/api/partners/${slug}/requests/${code}/${action}`, { method: "POST", signal: mine.signal });
      if (exit(res.status)) return;
      const answer = (await res.json()) as { sent?: boolean; request?: PortalRequest; error?: string };
      const refusal = REFUSALS.find((r) => r === answer.error);
      if (refusal) what = `error_${refusal}`;
      else if (res.ok && action === "cancel") what = "canceled_now";
      else if (res.ok && !answer.sent) what = "again_no";
      else if (res.ok) what = answer.request?.send.outcome === "sent" ? "again_sent" : "again_unconfirmed";
    } catch {
      // No answer: it may have been done, and the list read again says how it stands.
    } finally {
      clearTimeout(giveUp);
      inFlight.current.delete(code);
    }
    setDoings((all) => ({ ...all, [code]: { what } }));
    // The row goes away with its buttons. They may be busy in another one: then the focus stays there.
    const focused = document.activeElement?.closest("[data-code]")?.getAttribute("data-code") ?? code;
    if ((what === "canceled_now" || what === "error_already_paid") && focused === code) headingRef.current?.focus();
    refresh();
  }

  const hasDraft = () => {
    const draft = readDraft(slug, owner);
    return draft !== null && isStarted(draft);
  };

  function repeat(request: PortalRequest) {
    saveDraft(slug, owner, draftFromRepeat(request.repeat));
    router.push(newPage);
  }

  return (
    <div className="mb-10 empty:hidden">
      {active && <Link href={newPage} className={`${PORTAL_PRIMARY} max-sm:w-full`}>{tFrame("new")}</Link>}
      {(requests.length > 0 || gone.length > 0) && (
        <section aria-labelledby="waiting-title" className={active ? "mt-8" : undefined}>
          <h2 id="waiting-title" ref={headingRef} tabIndex={-1} className={`${PORTAL_H2} outline-none`}>{t("title")}</h2>
          <div role="status">
            {gone.map(({ code, what }) => {
              const name = gone.length > 1 && requests.find((r) => r.code === code)?.recipientName;
              return (
                <div key={code} className="mt-3 text-lg leading-relaxed">
                  {name && <p className="font-medium">{t("for", { name })}</p>}
                  <p>{t(what)}</p>
                </div>
              );
            })}
          </div>
          {waiting.length > 0 ? (
            <ul className="mt-4 border-t border-ink/10">
              {waiting.map((r) => (
                <WaitingRow
                  key={r.code}
                  locale={locale}
                  slug={slug}
                  request={r}
                  active={active}
                  loadedAt={loadedAt}
                  doing={doings[r.code]}
                  onAct={(action) => void act(action, r)}
                />
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-base text-ink/75">{t("none")}</p>
          )}
          {closed.length > 0 && (
            <details className="mt-2">
              <summary className="min-h-11 w-fit cursor-pointer py-2.5 text-base underline underline-offset-4">{t("closed", { count: closed.length })}</summary>
              <ul className="mt-2 border-t border-ink/10">
                {closed.map((r) => (
                  <ClosedRow key={r.code} locale={locale} request={r} active={active} hasDraft={hasDraft} onRepeat={() => repeat(r)} />
                ))}
              </ul>
            </details>
          )}
        </section>
      )}
    </div>
  );
}

type ClosedRowProps = {
  locale: Locale;
  request: PortalRequest;
  active: boolean;
  hasDraft: () => boolean;
  onRepeat: () => void;
};

function ClosedRow({ locale, request: r, active, hasDraft, onRepeat }: ClosedRowProps) {
  const t = useTranslations("partner_portal.waiting");
  const { asking, ask, buttonRef, questionRef } = useAsk();
  return (
    <li data-code={r.code} className="border-b border-ink/10 py-5">
      <Facts locale={locale} request={r} />
      <p className="mt-2 text-base">{t(r.state === "canceled" ? "state_canceled" : "state_expired")}</p>
      {active && !asking && (
        <button
          ref={buttonRef}
          type="button"
          aria-label={t("repeat_order", { name: r.recipientName })}
          onClick={() => (hasDraft() ? ask(true) : onRepeat())}
          className={`${PORTAL_BUTTON} mt-3`}
        >
          {t("repeat")}
        </button>
      )}
      {active && asking && (
        <Question questionRef={questionRef} text={t("repeat_ask")} yes={t("repeat_yes")} no={t("repeat_no")} onYes={onRepeat} onNo={() => ask(false)} />
      )}
    </li>
  );
}

type QuestionProps = {
  questionRef: React.Ref<HTMLParagraphElement>;
  text: string;
  yes: string;
  no: string;
  /** Why it cannot be done yet: the id of the text that says it. */
  waitId?: string;
  onYes: () => void;
  onNo: () => void;
};

function Question({ questionRef, text, yes, no, waitId, onYes, onNo }: QuestionProps) {
  return (
    <div className="mt-3 rounded-2xl border border-ink/25 px-5 py-4">
      <p ref={questionRef} tabIndex={-1} className="text-lg leading-relaxed outline-none [overflow-wrap:anywhere]">{text}</p>
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="button" aria-disabled={waitId !== undefined} aria-describedby={waitId} onClick={() => !waitId && onYes()} className={PORTAL_BUTTON}>{yes}</button>
        <button type="button" onClick={onNo} className={PORTAL_LINK}>{no}</button>
      </div>
    </div>
  );
}

function Facts({ locale, request: r }: { locale: Locale; request: PortalRequest }) {
  const t = useTranslations("partner_portal.waiting");
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1">
      <div className="min-w-0 flex-[1_1_12rem] [overflow-wrap:anywhere]">
        {r.titles.map((title, i) => (
          <p key={i} className="text-lg font-medium leading-snug">{title.qty > 1 && `${title.qty} × `}{title[locale]}</p>
        ))}
      </div>
      <p className="whitespace-nowrap text-lg font-medium leading-snug">{formatMoneyCents(r.totalCents, locale)}</p>
      <div className="basis-full text-base leading-relaxed text-ink/75 [overflow-wrap:anywhere]">
        <p className="text-ink">{t("for", { name: r.recipientName })}</p>
        <p>{dayAndTime(r.dueDate, r.dueTime, locale)}</p>
        <p>{t("payer", { name: r.payerName, phone: formatPhoneUS(r.payerPhone) })}</p>
        {r.sentBy && <p>{t("sent_by", { name: r.sentBy })}</p>}
      </div>
    </div>
  );
}

/** From the page's own clock at first, so that the server and the browser draw the same. */
function useHasCome(at: string | null, loadedAt: string): boolean {
  const [now, setNow] = useState(() => Date.parse(loadedAt));
  useEffect(() => {
    if (!at) return;
    const wait = Date.parse(at) - Date.now();
    const timer = setTimeout(() => setNow(Date.now()), Math.max(0, wait) + 500);
    return () => clearTimeout(timer);
  }, [at]);
  return !at || Date.parse(at) <= now;
}

type RowProps = {
  locale: Locale;
  slug: string;
  request: PortalRequest;
  active: boolean;
  loadedAt: string;
  doing: Doing | undefined;
  onAct: (action: Action) => void;
};

function WaitingRow({ locale, slug, request: r, active, loadedAt, doing, onAct }: RowProps) {
  const t = useTranslations("partner_portal.waiting");
  const { asking, ask, buttonRef, questionRef } = useAsk();
  const { outcome, resendsLeft, canResendAt } = r.send;
  const hasCome = useHasCome(canResendAt, loadedAt);
  const reasonId = `resend-${r.code}`;

  const wait = doing && "now" in doing ? t(`wait_${doing.now}`) : "";
  let reason = "";
  if (wait) reason = wait;
  else if (!active) reason = t("resend_inactive");
  // Before the time: without resends left there is no time to wait for.
  else if (resendsLeft === 0) reason = t("resend_none");
  else if (canResendAt && !hasCome) {
    const time = new Date(canResendAt).toLocaleTimeString(locale === "es" ? "es-US" : "en-US", {
      hour: "numeric", minute: "2-digit", timeZone: "America/New_York",
    });
    // «A la 1:05», «a las 2:05».
    reason = t("resend_at", { time, isOne: String(/^1:/.test(time)) });
  }

  const shareFirst = outcome === "blocked" || outcome === "failed" || outcome === "not_sent";
  const copy = r.payUrl && <CopyLink url={r.payUrl} primary={shareFirst} />;
  return (
    <li data-code={r.code} className="border-b border-ink/10 py-5">
      <Facts locale={locale} request={r} />
      <p className="mt-2 text-base font-medium leading-relaxed">{t(`send_${outcome}`)}</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {shareFirst && copy}
        <button
          type="button"
          aria-disabled={reason !== ""}
          aria-describedby={reason ? reasonId : undefined}
          onClick={() => reason === "" && onAct("resend")}
          className={PORTAL_BUTTON}
        >
          {t("resend", { left: resendsLeft })}
        </button>
        {!shareFirst && copy}
        {!asking && (
          <button
            ref={buttonRef}
            type="button"
            aria-label={t("cancel_order", { name: r.recipientName })}
            aria-disabled={wait !== ""}
            aria-describedby={wait ? reasonId : undefined}
            onClick={() => wait === "" && ask(true)}
            className={PORTAL_LINK}
          >
            {t("cancel")}
          </button>
        )}
        <AskAbout locale={locale} slug={slug} about={{ requestCode: r.code }} name={t("for", { name: r.recipientName })} />
      </div>
      {reason && <p id={reasonId} className="mt-2 text-base leading-relaxed text-ink/75">{reason}</p>}
      <div role="status">{doing && <p className="mt-2 text-base font-medium leading-relaxed">{t("what" in doing ? doing.what : "working")}</p>}</div>
      {asking && (
        <Question
          questionRef={questionRef}
          text={t("cancel_ask", { name: r.payerName })}
          yes={t("cancel_yes")}
          no={t("cancel_no")}
          waitId={wait ? reasonId : undefined}
          onYes={() => {
            ask(false);
            onAct("cancel");
          }}
          onNo={() => ask(false)}
        />
      )}
    </li>
  );
}
