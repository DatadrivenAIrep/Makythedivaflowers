"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import OrderDetailDrawer from "@/components/admin/dashboard/OrderDetailDrawer";
import Notice from "@/components/admin/ui/Notice";
import PageHeading from "@/components/admin/ui/PageHeading";
import Result, { type Outcome } from "@/components/admin/ui/Result";
import { money } from "@/components/admin/ui/money";
import type { Adjustment, MonthView } from "@/lib/commission-ledger";
import type { CommissionStatement, Correction } from "@/lib/commission-statements";
import type { PanelRequest, PartnerDetail } from "@/lib/funeral-partner-overview";
import type { NoticeResult } from "@/lib/partner-notices";
import { formatPhoneUS } from "@/lib/format";
import { formatDateOnly } from "@/lib/format-datetime";
import { addDaysStr, shopDateStr } from "@/lib/tv-slots";
import type { PartnerPerson } from "@/types/funeral-partner";
import AdjustmentModal from "./AdjustmentModal";
import ConfirmDialog, { type Ask } from "./ConfirmDialog";
import CorrectionsNotice from "./CorrectionsNotice";
import HomeCard, { type HomePatch } from "./HomeCard";
import LinkCard from "./LinkCard";
import MonthCard, { useReason } from "./MonthCard";
import PartnerStatusTag from "./PartnerStatusTag";
import PayoutModal from "./PayoutModal";
import PeopleCard, { type NewPerson } from "./PeopleCard";
import RequestsCard, { type RequestOutcome } from "./RequestsCard";
import StatementsCard from "./StatementsCard";
import TermsCard, { type StatusAction } from "./TermsCard";
import { useTermsSentence } from "./TermsFields";
import { errorKey } from "./errors";
import { monthName, signedMoney, totalMoney, type Locale } from "./shared";

type Props = { locale: Locale; initial: PartnerDetail };
/** Which block was pressed: what came of it shows there. */
type Place = "requests" | "corrections" | `month:${string}` | "statements" | "people" | "home" | "agreement";
/** `refused`: the server said no, so nothing was written. */
type Result = "done" | "refused" | "unknown";

const firstOfNext = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
};

export default function PartnerDetailView({ locale, initial }: Props) {
  const t = useTranslations("admin_funeral_homes");
  const reason = useReason();
  const [data, setData] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState<(RequestOutcome & { at: Place; unknown?: boolean }) | null>(null);
  const [stale, setStale] = useState(false);
  const [asking, setAsking] = useState<Ask | null>(null);
  const [adjusting, setAdjusting] = useState<{ month: string; card: string; error: string | null; unknown?: boolean } | null>(null);
  const [paying, setPaying] = useState<CommissionStatement | null>(null);
  const [payError, setPayError] = useState<{ text: string; unknown: boolean } | null>(null);
  // Read after a reload, when the state of the render that asked for it is old.
  const payingNow = useRef<CommissionStatement | null>(null);
  const [openOrderId, setOpenOrderId] = useState<string | null>(null);
  const sentence = useTermsSentence();
  const [savedTerms, setSavedTerms] = useState(0);
  const [savedHome, setSavedHome] = useState(0);
  // State arrives a beat late: a second press in the same instant would write twice.
  const inFlight = useRef(false);
  // Only the newest reading counts.
  const readId = useRef(0);

  const { partner } = data;
  const api = `/api/admin/funeral-homes/${partner.id}`;
  const current = shopDateStr(new Date()).slice(0, 7);
  const thisMonth = data.months.find((m) => m.month === current);
  const toClose = data.months.filter((m) => m.month < current && (m.lines.length > 0 || m.adjustments.length > 0));
  const about = { home: partner.name };

  function openPayment(s: CommissionStatement | null) {
    payingNow.current = s;
    setPaying(s);
    setPayError(null);
  }

  /** What was typed for a payment stays while its report is the same one: still open, for the same total. */
  function settlePayment(fresh: PartnerDetail) {
    const s = payingNow.current;
    if (!s || fresh.statements.some((x) => x.id === s.id && x.status === "open" && x.totalCents === s.totalCents)) return;
    openPayment(null);
    setFlash({ at: "statements", ok: false, text: t("payout_changed", { number: s.number }) });
  }

  async function reload(): Promise<boolean> {
    const id = ++readId.current;
    try {
      const res = await fetch(api, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const fresh = (await res.json()) as PartnerDetail;
      if (id !== readId.current) return false;
      setData(fresh);
      setStale(false);
      settlePayment(fresh);
      return true;
    } catch {
      if (id === readId.current) setStale(true);
      return false;
    }
  }

  // The confirmation was written from the figures that have just been replaced:
  // close it, so whoever acts reads the new ones.
  async function reloadAndClose() {
    if (await reload()) setAsking(null);
  }

  /** Every write answers with the home as it now is; any failure reads it again. */
  async function act(
    at: Place, method: string, url: string, body: unknown,
    done: string | ((fresh: PartnerDetail) => string | Outcome), request?: PanelRequest,
  ): Promise<{ result: Result; error: string | null }> {
    if (inFlight.current) return { result: "refused", error: null };
    inFlight.current = true;
    setBusy(true);
    setFlash(null);
    let result: Result = "unknown";
    let error: string | null = null;
    try {
      const res = await fetch(url, {
        method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (res.ok) {
        const fresh = (await res.json()) as PartnerDetail;
        readId.current++;
        setData(fresh);
        setStale(false);
        const said = typeof done === "string" ? done : done(fresh);
        setFlash({ at, request, ...(typeof said === "string" ? { ok: true, text: said } : said) });
        result = "done";
      } else {
        const key = await errorKey(res, at === "requests" ? "request" : undefined);
        // A server error without a reason may have written it before failing.
        result = res.status >= 500 && key === "error_generic" ? "unknown" : "refused";
        // The general message says the phone can be left empty; a person's cannot.
        error = t(result === "unknown" ? "error_unknown" : at === "people" && key === "error_phone_invalid" ? "error_person_phone" : key);
      }
    } catch {
      error = t("error_unknown");
    }
    if (error) {
      setFlash({ at, request, ok: false, text: error, unknown: result === "unknown" });
      await reload();
    }
    inFlight.current = false;
    setBusy(false);
    return { result, error };
  }

  /** A confirmed action: the dialog goes away once it was tried. */
  const confirm = (ask: Omit<Ask, "run">, ...request: Parameters<typeof act>) =>
    setAsking({ ...ask, run: async () => { if (inFlight.current) return; await act(...request); setAsking(null); } });

  function askClose(m: MonthView) {
    const month = monthName(m.month, locale);
    const due = addDaysStr(firstOfNext(m.month), m.terms.payDays - 1);
    const rows: [string, string][] = [
      [t("orders"), String(m.lines.length)],
      [t("sales"), money(m.salesCents)],
      [t("commission"), money(m.commissionCents)],
      [t("adjustments"), totalMoney(m.adjustmentsCents)],
      [t("total"), totalMoney(m.totalCents)],
    ];
    confirm(
      {
        title: t("close_month", { month }),
        confirm: t("close_month", { month }),
        body: (
          <>
            <p>{t("close_about", { ...about, month })}</p>
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 [&>dd]:text-right">
              {rows.map(([label, value]) => <div key={label} className="contents"><dt className="text-mute-600">{label}</dt><dd className="font-bold">{value}</dd></div>)}
            </dl>
            <p>
              {m.totalCents > 0 ? t("close_due", { date: formatDateOnly(due, locale) })
                : m.totalCents < 0 ? t("close_negative", { amount: totalMoney(m.totalCents) })
                : t("close_zero")}
            </p>
          </>
        ),
      },
      `month:${m.month}`, "POST", `${api}/months`, { month: m.month, expectedTotalCents: m.totalCents },
      t("closed_done", { month, total: totalMoney(m.totalCents) }),
    );
  }

  function askResolve(c: Correction, action: "accept" | "dismiss") {
    const values = { ...about, number: c.number, month: monthName(c.month, locale), amount: signedMoney(c.diffCents) };
    confirm(
      {
        title: t(action === "accept" ? "accept_title" : "dismiss_title"),
        confirm: t(action),
        body: (<><p>{t("correction_confirm", values)}</p><p>{t(action === "accept" ? "corrections_accept_about" : "corrections_dismiss_about")}</p></>),
      },
      "corrections", "POST", `${api}/corrections`,
      {
        statementId: c.statementId, action, expectedDiffCents: c.diffCents,
        orders: c.orders.map(({ orderId, nowCents }) => ({ orderId, nowCents })),
      },
      t(action === "accept" ? "accepted_done" : "dismissed_done"),
    );
  }

  function askRemove(a: Adjustment, month: string) {
    confirm(
      {
        title: t("remove_title"),
        confirm: t("remove_confirm"),
        danger: true,
        body: <p>{t("remove_about", { ...about, month: monthName(month, locale), amount: signedMoney(a.amountCents), reason: reason(a) })}</p>,
      },
      `month:${month}`, "DELETE", `${api}/adjustments/${a.id}`, undefined, t("removed_done"),
    );
  }

  function askStatement(s: CommissionStatement, action: "unpay" | "void") {
    const values = { ...about, number: s.number, amount: totalMoney(s.totalCents), month: monthName(s.month, locale) };
    confirm(
      {
        title: `${t(action)} ${s.number}`,
        confirm: `${t(action)} ${s.number}`,
        danger: action === "void",
        body: <p>{t(`${action}_about`, values)}</p>,
      },
      "statements", "PATCH", `/api/admin/funeral-homes/statements/${s.id}`, { action }, t(`${action}_done`, values),
    );
  }

  /** Counts everyone, so that a failure shows beside what did go out. */
  function noticeOutcome(number: string, { sent, skipped, failed, unknown, recent, recentUnconfirmed, gone, dryRun }: NoticeResult): Outcome {
    const unconfirmed = unknown + recentUnconfirmed;
    const counts = { failed, skipped, gone, recent: recent - recentUnconfirmed, ...(dryRun ? {} : { sent }) };
    const parts = (["sent", "failed", "skipped", "recent", "gone"] as const).filter((k) => counts[k]).map((k) => t(`notified_${k}`, { count: counts[k]! }));
    const text = [
      dryRun && t("notified_dry_run", { count: sent }),
      parts.length > 0 && t("notified_done", { number, what: parts.join(", ") }),
      skipped > 0 && t("stop_about", { from: data.textsFrom ? formatPhoneUS(data.textsFrom) : "none" }),
      unconfirmed > 0 && t("notified_unknown", { count: unconfirmed }),
      // Only when nothing asks to wait.
      failed > 0 && unconfirmed === 0 && t("notified_retry"),
    ].filter(Boolean).join(" ");
    return { ok: !dryRun && failed + unconfirmed === 0 && sent + recent > 0, text };
  }

  function askNotify(s: CommissionStatement) {
    const texts = data.noticeTexts[s.id];
    const groups = (["en", "es"] as const)
      .map((lang) => ({ lang, names: data.people.filter((p) => p.locale === lang).map((p) => p.name) }))
      .filter((g) => g.names.length > 0);
    confirm(
      {
        title: t("notify_title", { number: s.number }),
        confirm: t("notify_confirm"),
        body: (
          <>
            <p>{t("notify_about")}</p>
            {groups.map(({ lang, names }) => (
              <div key={lang} className="space-y-1">
                <p><span className="font-bold">{names.join(", ")}</span> <span className="text-mute-600">({t(`language_${lang}`)})</span></p>
                <p lang={lang} className="rounded-xl bg-admin-soft px-3 py-2">{texts[lang]}</p>
              </div>
            ))}
          </>
        ),
      },
      "statements", "POST", `/api/admin/funeral-homes/statements/${s.id}/notify`, { personIds: data.people.map((p) => p.id) },
      (fresh) => noticeOutcome(s.number, (fresh as PartnerDetail & { notified: NoticeResult }).notified),
    );
  }

  /** `sent` is about this very press; what the row says is about the last one that went out. */
  function resendOutcome(fresh: PartnerDetail, name: string): Outcome {
    const { request, sent, smsOff } = fresh as PartnerDetail & { request: PanelRequest; sent: boolean };
    if (!sent) return { ok: false, text: t("request_again_no") };
    if (smsOff) return { ok: false, text: t("request_again_dry_run") };
    if (request.send.outcome !== "sent") return { ok: false, text: t("request_again_unconfirmed") };
    return { ok: true, text: t("request_again_sent", { name }) };
  }

  const resend = (r: PanelRequest) =>
    act("requests", "POST", `${api}/requests/${r.id}/resend`, undefined, (fresh) => resendOutcome(fresh, r.payerName), r);

  function askCancelRequest(r: PanelRequest) {
    confirm(
      {
        title: t("request_cancel"),
        confirm: t("request_cancel_yes"),
        dismiss: t("request_cancel_no"),
        danger: true,
        body: (<><p>{t("request_cancel_about", { name: r.recipientName })}</p><p>{t("request_cancel_silent", { payer: r.payerName })}</p></>),
      },
      "requests", "POST", `${api}/requests/${r.id}/cancel`, undefined, t("request_canceled"), r,
    );
  }

  const addPerson = async (person: NewPerson) =>
    (await act("people", "POST", `${api}/people`, person, t("person_added", { name: person.name }))).result === "done";

  function askRemovePerson(p: PartnerPerson) {
    confirm(
      {
        title: t("person_remove_title", { name: p.name }),
        confirm: t("person_remove_confirm"),
        danger: true,
        body: <p>{t("person_remove_about", { ...about, name: p.name })}</p>,
      },
      "people", "DELETE", `${api}/people/${p.id}`, undefined, t("person_removed", { name: p.name }),
    );
  }

  function askStatus(status: StatusAction, first?: { slug: string; startedOn: string }) {
    const label = t({ active: "activate", paused: "pause", ended: "end_agreement" }[status]);
    confirm(
      {
        title: `${label}: ${partner.name}`,
        confirm: label,
        danger: status === "ended",
        body: (<><p>{t(`${status}_about`)}</p>{first && <p>{t("start_confirm", { date: formatDateOnly(first.startedOn, locale) })}</p>}</>),
      },
      "agreement", "PATCH", api, { status, ...first }, t(`${status}_done`),
    );
  }

  function askTerms(terms: PartnerDetail["terms"]) {
    const month = monthName(data.termsApplyFrom, locale);
    confirm(
      {
        title: t("save_terms"),
        confirm: t("save_terms"),
        body: (<><p>{t("terms_confirm", { ...about, month })}</p><p className="font-bold">{sentence(terms)} {t("pay_within", { days: terms.payDays })}</p></>),
      },
      "agreement", "PATCH", api, { terms },
      (fresh) => { setSavedTerms((n) => n + 1); return t("terms_saved", { month: monthName(fresh.termsApplyFrom, locale) }); },
    );
  }

  const saveHome = (patch: HomePatch) =>
    act("home", "PATCH", api, patch, () => { setSavedHome((n) => n + 1); return t("home_saved"); });

  async function addAdjustment(body: { id: string; amountCents: number; reason: string }) {
    if (!adjusting || inFlight.current) return;
    const { result, error } = await act(`month:${adjusting.card}`, "POST", `${api}/adjustments`, body, t("adjustment_done", { amount: signedMoney(body.amountCents) }));
    // The form stays unless it was done: with no answer, the same id makes sending it again safe.
    setAdjusting((a) => (a && result !== "done" ? { ...a, error, unknown: result === "unknown" } : null));
  }

  async function pay(body: unknown) {
    if (!paying || inFlight.current) return;
    const { result, error } = await act("statements", "PATCH", `/api/admin/funeral-homes/statements/${paying.id}`, body, t("paid_done", { number: paying.number }));
    if (result === "done") openPayment(null);
    // Closed already when the report changed.
    else if (error && payingNow.current) setPayError({ text: error, unknown: result === "unknown" });
  }

  // The server puts a new adjustment in the oldest open month that has orders.
  const adjustMonth = data.months.find((m) => m.lines.length > 0 && m.month <= current)?.month ?? data.months.at(-1)?.month ?? current;
  const retry = <AdminButton onClick={() => void reload()}>{t("retry")}</AdminButton>;
  // What a failed press says depends on whether the page could be read again since.
  const failure = !flash || flash.ok ? null
    : flash.unknown ? t(stale ? "error_unknown_stale" : "error_unknown")
    : stale ? `${flash.text} ${t("list_stale")}` : flash.text;
  const outcome = (at: Place) =>
    flash?.at !== at ? null : failure === null ? flash : { ok: false, text: failure, action: stale ? retry : undefined, request: flash.request };
  const locked = busy || stale;
  // A month card can be gone (closed, or the month turned): then what was pressed there answers at the top.
  const cards = [thisMonth, ...toClose].map((m) => `month:${m?.month}`);
  const orphan = flash && flash.at.startsWith("month:") && !cards.includes(flash.at) ? outcome(flash.at) : undefined;
  const adjustError = !adjusting?.error ? null
    : adjusting.unknown ? t(stale ? "error_unknown_stale" : "adjustment_retry_safe")
    : stale ? `${adjusting.error} ${t("list_stale")}` : adjusting.error;
  const paymentError = !payError ? (stale ? t("list_stale") : null)
    : payError.unknown ? t(stale ? "error_unknown_stale" : "payout_still_open")
    : stale ? `${payError.text} ${t("list_stale")}` : payError.text;
  const monthProps = { locale, buyerIsHome: data.buyerIsHome, busy: locked, onRemoveAdjustment: askRemove, onOpenOrder: setOpenOrderId };

  return (
    <div className="mx-auto max-w-[1152px] pb-8 pt-2 sm:pt-4">
      <Link href={`/${locale}/admin/funeral-homes`} className="mb-1 inline-flex min-h-11 items-center gap-1.5 text-[15px] text-rouge hover:underline">
        <ArrowLeft size={16} weight="bold" aria-hidden /> {t("back_to_list")}
      </Link>
      <div className="[overflow-wrap:anywhere]">
        <PageHeading title={partner.name} description={`${partner.address.street1}, ${partner.address.city}, ${partner.address.state} ${partner.address.zip}`} />
      </div>
      <div className="mt-2"><PartnerStatusTag status={partner.status} /></div>

      <div className="mt-4 flex flex-col gap-4">
        {/* A failed press already says it, with the same button, where it was pressed. */}
        {stale && failure === null && <Notice action={retry}>{t("list_stale")}</Notice>}
        <Result outcome={orphan} className="" />

        <RequestsCard locale={locale} requests={data.requests} active={partner.status === "active"} smsOff={data.smsOff}
          busy={locked} outcome={outcome("requests")} onResend={(r) => void resend(r)} onCancel={askCancelRequest} />

        <CorrectionsNotice locale={locale} corrections={data.corrections} busy={locked} outcome={outcome("corrections")} onResolve={askResolve} />

        {thisMonth && (
          <MonthCard {...monthProps} view={thisMonth} outcome={outcome(`month:${thisMonth.month}`)}
            pending={{ orders: data.pending, terms: data.terms }}
            onAdjust={() => setAdjusting({ month: adjustMonth, card: thisMonth.month, error: null })} />
        )}
        {toClose.map((m, i) => (
          <MonthCard key={m.month} {...monthProps} view={m} outcome={outcome(`month:${m.month}`)}
            close={{ blockedBy: i === 0 ? null : monthName(toClose[0].month, locale), onClose: () => askClose(m) }} />
        ))}

        <StatementsCard locale={locale} statements={data.statements} paidThisYearCents={data.paidThisYearCents} busy={locked}
          notices={data.notices} canNotify={(s) => data.people.length > 0 && !!data.noticeTexts[s.id]} onNotify={askNotify}
          outcome={outcome("statements")} onPay={openPayment} onUnpay={(s) => askStatement(s, "unpay")} onVoid={(s) => askStatement(s, "void")} />

        <PeopleCard locale={locale} partner={partner} people={data.people} portalUrl={data.portalUrl} portalOpen={data.portalOpen}
          optedOut={data.optedOut} smsOff={data.smsOff} textsFrom={data.textsFrom} busy={locked} outcome={outcome("people")} onAdd={addPerson} onRemove={askRemovePerson} />

        <HomeCard partner={partner} busy={locked} outcome={outcome("home")} saved={savedHome} onSave={(patch) => void saveHome(patch)} />

        <TermsCard locale={locale} data={data} busy={locked} outcome={outcome("agreement")} saved={savedTerms}
          onStatus={askStatus} onSaveTerms={askTerms} />

        {data.links && <LinkCard locale={locale} homeId={partner.id} status={partner.status} links={data.links} />}
      </div>

      {asking && <ConfirmDialog ask={asking} busy={busy} stale={stale} onReload={() => void reloadAndClose()} onClose={() => setAsking(null)} />}
      {adjusting && (
        <AdjustmentModal homeName={partner.name} month={monthName(adjusting.month, locale)} busy={busy} stale={stale} error={adjustError}
          onReload={() => void reload()}
          onSubmit={(body) => void addAdjustment(body)} onClose={() => setAdjusting(null)} />
      )}
      {paying && (
        <PayoutModal locale={locale} homeName={partner.name} statement={paying} busy={busy} stale={stale} error={paymentError}
          onReload={() => void reload()} onSubmit={(body) => void pay(body)} onClose={() => openPayment(null)} />
      )}
      {openOrderId && <OrderDetailDrawer orderId={openOrderId} onClose={() => { setOpenOrderId(null); void reload(); }} onChanged={() => void reload()} />}
    </div>
  );
}
