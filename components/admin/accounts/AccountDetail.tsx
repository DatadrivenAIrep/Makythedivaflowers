"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft, PencilSimple } from "@phosphor-icons/react/dist/ssr";
import { shopDateStr } from "@/lib/tv-slots";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import OrderDetailDrawer from "@/components/admin/dashboard/OrderDetailDrawer";
import type { AccountDetailData } from "@/lib/house-account-detail";
import type { AccountStatus, ScheduledSend, SendChannel } from "@/types/house-account";
import Card from "@/components/admin/ui/Card";
import { FIELD } from "@/components/admin/ui/Field";
import Notice from "@/components/admin/ui/Notice";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import AccountHeader from "./AccountHeader";
import { sendOutcome } from "./send-outcome";
import Result, { type Outcome } from "@/components/admin/ui/Result";
import PlanEditor, { type PlanPatch } from "./PlanEditor";
import StatementsTable from "./StatementsTable";
import LedgerTable from "./LedgerTable";
import ContactsList from "./ContactsList";
import SendsQueue from "./SendsQueue";
import PaymentModal from "./PaymentModal";
import EntryModal from "./EntryModal";

type Props = { locale: string; initial: AccountDetailData };
/** Which block was pressed: what came of it shows there. */
type Place = "header" | "issued" | "plan" | "statements" | "queue";

function Section({ title, action, outcome, children }: { title: string; action?: React.ReactNode; outcome?: Outcome | null; children: React.ReactNode }) {
  return (
    <section aria-label={title}>
      <Card>
        <SectionTitle title={title}>{action}</SectionTitle>
        {/* Above the list: under a long one, nobody would see it. */}
        <Result outcome={outcome} />
        <div className="mt-2">{children}</div>
      </Card>
    </section>
  );
}

export default function AccountDetail({ locale, initial }: Props) {
  const t = useTranslations("admin_accounts");
  const [data, setData] = useState<AccountDetailData>(initial);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState<(Outcome & { at: Place }) | null>(null);
  /** The account could not be read again: what is on screen is old. `saved` only when something was surely written. */
  const [stale, setStale] = useState<"saved" | "old" | null>(null);
  // Only the newest reading counts: an older one would hide a queued send, and it would go out twice.
  const readId = useRef(0);
  const [payOpen, setPayOpen] = useState(false);
  const [entryOpen, setEntryOpen] = useState(false);
  const [openOrderId, setOpenOrderId] = useState<string | null>(null);
  const [editingPlan, setEditingPlan] = useState(false);
  const [issued, setIssued] = useState<{ id: string; number: string; channel: SendChannel } | null>(null);
  // Always holds the latest fetched data so follow-up actions never read a stale closure.
  const dataRef = useRef<AccountDetailData>(initial);
  const sendInFlight = useRef(false);
  const { account } = data;
  const today = shopDateStr(new Date());
  const overdue = data.statements.some((s) => s.status === "open" && s.dueCents > 0 && s.dueDate < today);

  async function refresh(after: "saved" | "old"): Promise<void> {
    const id = ++readId.current;
    try {
      const res = await fetch(`/api/admin/accounts/${account.id}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const fresh = (await res.json()) as AccountDetailData;
      if (id !== readId.current) return;
      dataRef.current = fresh;
      setData(fresh);
      setStale(null);
    } catch {
      if (id === readId.current) setStale((was) => (was === "saved" ? was : after));
    }
  }

  function errorText(json: { error?: string; reason?: string; send?: { error?: string } }): string {
    switch (json.error) {
      case "no_channel": return t("send_error_no_channel", { reason: json.reason ?? "" });
      case "send_failed": return t("send_failed", { reason: json.send?.error ?? "" });
      case "statement_paid": return t("void_error_paid");
      case "not_latest": return t("void_error_not_latest");
      default: return t("error_generic");
    }
  }

  /** `quiet` skips the error flash so the caller can show a more specific message. `sending`: with no answer, it may have gone out. */
  async function call(at: Place, method: string, url: string, body?: unknown, { quiet = false, sending = false } = {}): Promise<Record<string, unknown> | null> {
    setBusy(true); setFlash(null);
    try {
      const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
      const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      // Cut off before our own server answered: same as no answer.
      if (sending && res.status >= 500 && !json.error) throw new Error(String(res.status));
      if (!res.ok) { if (!quiet) setFlash({ at, ok: false, text: errorText(json as { error?: string }) }); return null; }
      // The write already happened: a failed re-read must not look like a failed write (the user could resend).
      await refresh("saved");
      return json;
    } catch {
      if (!quiet) setFlash({ at, ok: false, text: t(sending ? "send_unknown" : "error_generic") });
      if (sending) await refresh("old");
      return null;
    } finally { setBusy(false); }
  }

  async function savePlan(patch: PlanPatch): Promise<boolean> {
    const ok = (await call("plan", "PATCH", `/api/admin/accounts/${account.id}`, patch)) !== null;
    if (ok) { setFlash({ at: "plan", ok: true, text: t("saved") }); setEditingPlan(false); }
    return ok;
  }
  async function setStatus(status: AccountStatus) {
    if (status === "closed" && !window.confirm(t("close_confirm"))) return;
    await call("header", "PATCH", `/api/admin/accounts/${account.id}`, { status });
  }
  async function issueNow() {
    const r = await call("header", "POST", `/api/admin/accounts/${account.id}/statements`);
    if (!r) return;
    const st = r.statement as { id: string; number: string } | null | undefined;
    if (st) setIssued({ id: st.id, number: st.number, channel: account.statementChannel });
    else if (st === null) {
      // One statement per closing day: say so instead of claiming there is nothing pending.
      const issuedToday = dataRef.current.statements.some((s) => s.status !== "void" && s.periodEnd >= shopDateStr(new Date()));
      setFlash({ at: "header", ok: true, text: t(issuedToday ? "already_issued_today" : "nothing_to_issue") });
    }
  }
  /** Dispatches an already-queued row now; true only when it actually went out. */
  async function dispatchQueuedNow(id: string, at: Place): Promise<boolean> {
    const r = await call(at, "PATCH", `/api/admin/accounts/sends/${id}`, { sendNow: true }, { sending: true });
    if (!r) return false;
    const { wentOut, ...outcome } = sendOutcome(t, r.send as ScheduledSend | undefined);
    setFlash({ at, ...outcome });
    return wentOut;
  }
  /** Guarded entry point for the queue's "Enviar ya": a same-tick double click would otherwise 409 over the success flash. */
  async function dispatchQueued(id: string): Promise<boolean> {
    if (sendInFlight.current) return false;
    sendInFlight.current = true;
    try { return await dispatchQueuedNow(id, "queue"); } finally { sendInFlight.current = false; }
  }
  async function sendStatement(sid: string, channel: SendChannel, at: Place) {
    if (sendInFlight.current) return;
    sendInFlight.current = true;
    try {
      // Issuing already queued this statement; reuse that row instead of sending a second copy.
      const queued = dataRef.current.sends.find((x) => x.statementId === sid && x.kind === "statement" && x.status === "scheduled");
      if (queued && queued.channel === channel) { await dispatchQueuedNow(queued.id, at); return; }
      const r = await call(at, "POST", `/api/admin/accounts/statements/${sid}/send`, { channel }, { sending: true });
      if (!r) return;
      const { wentOut, ...outcome } = sendOutcome(t, r.send as ScheduledSend | undefined);
      if (wentOut && queued && (await call(at, "PATCH", `/api/admin/accounts/sends/${queued.id}`, { skip: true }, { quiet: true })) === null) {
        // The statement went out but its queued copy is still scheduled and would go out again.
        setFlash({ at, ok: false, text: t("sent_but_still_queued") });
        return;
      }
      setFlash({ at, ...outcome });
    } finally { sendInFlight.current = false; }
  }
  async function voidStatement(sid: string) {
    await call("statements", "PATCH", `/api/admin/accounts/statements/${sid}`, { void: true });
  }
  async function sendAction(id: string, action: "sendNow" | "skip" | "reschedule", date?: string): Promise<boolean> {
    if (action === "sendNow") return dispatchQueued(id);
    const body = action === "skip" ? { skip: true } : { scheduledFor: date };
    return (await call("queue", "PATCH", `/api/admin/accounts/sends/${id}`, body)) !== null;
  }

  const statementRefs = Object.fromEntries(data.statements.map((s) => [s.id, { number: s.number, dueDate: s.dueDate }]));
  const weekday = (d: number) => (locale === "es" ? t(`weekday_${d}`).toLowerCase() : t(`weekday_${d}`));
  const cadenceText = account.cadence === "monthly"
    ? t("plan_summary_monthly", { day: account.issueDay })
    : t(`plan_summary_${account.cadence}`, { day: weekday(account.issueDay) });
  const billing = [account.billingName, account.billingPhone, account.billingEmail].filter(Boolean).join(" · ");
  const summary = [
    cadenceText,
    t("plan_summary_terms", { days: account.termsDays }),
    t("plan_summary_channel", { channel: t(`channel_${account.statementChannel}`) }),
    t("plan_summary_reminders", { count: account.reminderPlan.length }),
    billing,
  ].filter(Boolean).join(" · ");

  const outcome = (at: Place) => (flash?.at === at ? flash : null);

  return (
    <div className="mx-auto max-w-[1152px] pb-8 pt-2 sm:pt-4">
      <Link href={`/${locale}/admin/accounts`} className="mb-1 inline-flex min-h-11 items-center gap-1.5 text-[15px] text-rouge hover:underline">
        <ArrowLeft size={16} weight="bold" aria-hidden /> {t("back_to_accounts")}
      </Link>

      <div className="flex flex-col gap-4">
        <AccountHeader account={account} balanceCents={data.balanceCents} overdue={overdue} busy={busy} outcome={outcome("header")}
          onPay={() => setPayOpen(true)} onEntry={() => setEntryOpen(true)} onIssue={() => void issueNow()} onStatus={(s) => void setStatus(s)} />

        {stale && <Notice action={<AdminButton onClick={() => void refresh("old")}>{t("retry")}</AdminButton>}>{t(stale === "saved" ? "saved_not_refreshed" : "not_refreshed")}</Notice>}

        {issued && (
          <Card>
            <div className="flex flex-wrap items-center gap-3 text-[15px]">
              <span className="min-w-0 flex-[1_1_300px] font-medium">{t("issued_prompt", { number: issued.number })}</span>
              <select aria-label={t("send_channel_pick")} value={issued.channel} onChange={(e) => setIssued({ ...issued, channel: e.target.value as SendChannel })} className={`${FIELD} max-w-44`}>
                {(["sms", "email", "both"] as SendChannel[]).map((c) => <option key={c} value={c}>{t(`channel_${c}`)}</option>)}
              </select>
              <AdminButton variant="primary" disabled={busy} onClick={async () => { const { id, channel } = issued; setIssued(null); await sendStatement(id, channel, "issued"); }}>{t("send_now_long")}</AdminButton>
              <AdminButton disabled={busy} onClick={() => setIssued(null)}>{t("issued_later")}</AdminButton>
            </div>
          </Card>
        )}

        {!issued && outcome("issued") && <Card><Result outcome={outcome("issued")} className="" /></Card>}

        <Section title={t("section_plan")} outcome={outcome("plan")}
          action={!editingPlan && <AdminButton icon={PencilSimple} disabled={busy} onClick={() => { setFlash(null); setEditingPlan(true); }}>{t("plan_edit")}</AdminButton>}>
          {editingPlan
            ? <PlanEditor key={account.updatedAt} account={account} busy={busy} onSave={savePlan} onCancel={() => setEditingPlan(false)} />
            : <p className="text-[15px] text-mute-600 [overflow-wrap:anywhere]">{summary}</p>}
        </Section>
        <Section title={t("section_statements")} outcome={outcome("statements")}>
          <StatementsTable locale={locale} statements={data.statements} defaultChannel={account.statementChannel} busy={busy}
            onSend={(sid, channel) => void sendStatement(sid, channel, "statements")} onVoid={voidStatement} />
        </Section>
        <Section title={t("section_queue")} outcome={outcome("queue")}><SendsQueue locale={locale} sends={data.sends} statements={statementRefs} busy={busy} onAction={sendAction} /></Section>
        <Section title={t("section_ledger")}><LedgerTable locale={locale} entries={data.entries} onOpenOrder={setOpenOrderId} /></Section>
        <Section title={t("section_contacts")}>
          <ContactsList locale={locale} accountId={account.id} contacts={data.contacts} busy={busy} onChanged={() => void refresh("saved")} />
        </Section>
      </div>

      {/* Closing them reads the account again: one whose answer never came may have been recorded. */}
      {payOpen && <PaymentModal accountId={account.id} onClose={() => { setPayOpen(false); void refresh("old"); }} onDone={() => { setPayOpen(false); void refresh("saved"); }} />}
      {entryOpen && <EntryModal accountId={account.id} onClose={() => { setEntryOpen(false); void refresh("old"); }} onDone={() => { setEntryOpen(false); void refresh("saved"); }} />}
      {openOrderId && <OrderDetailDrawer orderId={openOrderId} onClose={() => setOpenOrderId(null)} onChanged={() => void refresh("old")} />}
    </div>
  );
}
