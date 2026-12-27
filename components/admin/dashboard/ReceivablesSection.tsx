"use client";
import { useCallback, useEffect, useState } from "react";
import { ChatCircleText, Check, ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { useTranslations } from "next-intl";
import Card from "@/components/admin/ui/Card";
import EmptyState from "@/components/admin/ui/EmptyState";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import AdminButton from "./AdminButton";

type Receivable = {
  orderId: string;
  orderNumber: number | null;
  buyerName: string;
  phone: string;
  method: "delivery" | "pickup" | "in-store";
  dueDate: string;
  daysOverdue: number;
  balanceCents: number;
  canRemind: boolean;
  lastReminderAt?: string;
};
type Resp = { items: Receivable[]; totalCents: number };
type RowMsg = { ok: boolean; text: string };

const COLLAPSED = 5;
const METHODS = ["cash", "zelle", "card-terminal", "ach", "check"] as const;
const METHOD_KEY: Record<(typeof METHODS)[number], string> = {
  cash: "cash", zelle: "zelle", "card-terminal": "card_terminal", ach: "ach", check: "settle_method_check",
};
// Marking a pending order paid takes no cheque (markPaidManual's methods);
// settling the leftover of a paid order does, same as the order drawer.
const PAY_METHODS = METHODS.filter((m) => m !== "check");

function money(c: number) { return `$${(c / 100).toFixed(2)}`; }

type Props = {
  locale: string;
  /** Bumped by the parent after anything that may change balances (drawer edits, refresh). */
  version: number;
  onOpen: (orderId: string) => void;
  /** Called after every successful load. */
  onTotal?: (totalCents: number) => void;
};

/** "Por cobrar": past orders that still owe money, with one-tap collection actions. */
export default function ReceivablesSection({ locale, version, onOpen, onTotal }: Props) {
  const t = useTranslations("admin_dashboard");
  const to = useTranslations("admin_orders");
  const [data, setData] = useState<Resp | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Record<string, RowMsg>>({});

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/orders/receivables", { cache: "no-store" });
    if (!res.ok) return;
    const loaded = (await res.json()) as Resp;
    setData(loaded);
    onTotal?.(loaded.totalCents);
  }, [onTotal]);

  useEffect(() => { void load(); }, [load, version]);

  const dateFmt = (iso: string) =>
    new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString(locale === "es" ? "es-MX" : "en-US", { month: "short", day: "numeric" });

  function reason(r: string): string {
    switch (r) {
      case "already_sent": return t("remind_already_sent");
      case "opted_out": return t("remind_opted_out");
      case "link_failed": return t("remind_link_failed");
      case "sms_disabled": return t("remind_sms_off");
      default: return t("remind_failed");
    }
  }

  async function remind(id: string) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/orders/${id}/remind`, { method: "POST" });
      const d = (await res.json().catch(() => ({ ok: false, reason: "" }))) as { ok: boolean; reason?: string };
      setMsgs((m) => ({ ...m, [id]: d.ok ? { ok: true, text: t("remind_sent") } : { ok: false, text: reason(d.reason ?? "") } }));
      if (d.ok) await load();
    } finally {
      setBusyId(null);
    }
  }

  async function markPaid(r: Receivable, method: (typeof METHODS)[number]) {
    setBusyId(r.orderId);
    try {
      // A pending order is paid with a method; one already marked paid has its leftover settled, still recording how it was paid.
      const body = r.canRemind ? { method } : { settleBalance: true, method };
      const res = await fetch(`/api/admin/orders/${r.orderId}/payment`, {
        method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
      });
      if (res.ok) {
        setPayingId(null);
        await load();
      } else {
        setMsgs((m) => ({ ...m, [r.orderId]: { ok: false, text: t("remind_failed") } }));
      }
    } finally {
      setBusyId(null);
    }
  }

  if (!data) return null;
  const shown = expanded ? data.items : data.items.slice(0, COLLAPSED);

  return (
    <section>
      <Card className="space-y-1">
        <SectionTitle title={t("receivables")} note={data.items.length}>
          {data.totalCents > 0 && <span className="font-display text-[22px] text-ink">{money(data.totalCents)}</span>}
        </SectionTitle>
        {data.items.length === 0 ? <EmptyState>{t("receivables_none")}</EmptyState> : (
          <ul className="divide-y divide-admin-line">
            {shown.map((r) => {
              const busy = busyId === r.orderId;
              const msg = msgs[r.orderId];
              return (
                <li key={r.orderId} className="py-3 text-[15px] last:pb-0">
                  <div className="flex items-baseline justify-between gap-3">
                    <button type="button" onClick={() => onOpen(r.orderId)} className="-my-2.5 min-h-11 min-w-0 text-left font-bold text-ink [overflow-wrap:anywhere] hover:underline">
                      {r.buyerName}{r.orderNumber != null && <span className="font-normal text-mute-500"> · #{r.orderNumber}</span>}
                    </button>
                    <span className="font-bold text-admin-attention-ink">{money(r.balanceCents)}</span>
                  </div>
                  <div className="text-[13px] text-mute-500">
                    {dateFmt(r.dueDate)} · {t("receivables_days", { days: r.daysOverdue })}
                    {r.lastReminderAt && <> · {t("receivables_reminded", { date: dateFmt(r.lastReminderAt) })}</>}
                    {!r.canRemind && <> · {t("receivables_collect_by_hand")}</>}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {r.canRemind && (
                      <AdminButton variant="secondary" icon={ChatCircleText} disabled={busy} onClick={() => remind(r.orderId)}>
                        {t("receivables_remind")}
                      </AdminButton>
                    )}
                    <AdminButton variant="secondary" icon={Check} disabled={busy} aria-expanded={payingId === r.orderId}
                      onClick={() => setPayingId(payingId === r.orderId ? null : r.orderId)}>
                      {t("action_mark_paid")}
                    </AdminButton>
                    <AdminButton variant="secondary" icon={ArrowRight} onClick={() => onOpen(r.orderId)}>{t("action_open_detail")}</AdminButton>
                  </div>
                  {payingId === r.orderId && (
                    <div className="mt-2 flex flex-wrap gap-2 rounded-xl bg-admin-attention p-2" role="group" aria-label={t("action_mark_paid")}>
                      {(r.canRemind ? PAY_METHODS : METHODS).map((m) => (
                        <AdminButton key={m} variant="secondary" disabled={busy} onClick={() => markPaid(r, m)}>{to(METHOD_KEY[m])}</AdminButton>
                      ))}
                    </div>
                  )}
                  {msg && <p role="status" className={`mt-2 text-[13px] ${msg.ok ? "text-admin-good-ink" : "text-admin-urgent-ink"}`}>{msg.text}</p>}
                </li>
              );
            })}
          </ul>
        )}
        {data.items.length > COLLAPSED && (
          <AdminButton variant="ghost" className="-ml-4" onClick={() => setExpanded((v) => !v)}>
            {expanded ? t("receivables_show_less") : t("receivables_show_all", { count: data.items.length })}
          </AdminButton>
        )}
      </Card>
    </section>
  );
}
