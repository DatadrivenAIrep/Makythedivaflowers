"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  WhatsappLogo, ArrowsClockwise, Check, CheckCircle,
  Package, Truck, XCircle, X, Pencil, Eye, Printer, FileText, Storefront, Star, HandCoins, Buildings, PaperPlaneTilt,
} from "@phosphor-icons/react/dist/ssr";
import { useTranslations, useLocale } from "next-intl";
import { FLOWERS } from "@/lib/date-preference-options";
import { formatDateTime } from "@/lib/format-datetime";
import { formatClock } from "@/lib/format";
import { resolveLine } from "./product-lookup";
import AdminButton from "./AdminButton";
import OrderEditForm from "./OrderEditForm";
import OrderHistoryList from "./OrderHistoryList";
import DigitalCardSection from "./DigitalCardSection";
import DeliverSheet from "./DeliverSheet";
import InvoiceSendPanel from "./InvoiceSendPanel";
import AccountSearch from "@/components/admin/accounts/AccountSearch";
import { hasDigitalCard } from "@/lib/digital-card-offer";
import type { Order, OrderChange } from "@/types/order";
import type { OrderEditPatch } from "@/lib/order-edit";
import type { DigitalCardView } from "@/types/digital-card";

type Message = {
  id: string; channel: string; template: string; locale: string;
  to_phone?: string | null; to_email?: string | null;
  status: string; created_at: string;
};
type DetailResp = {
  order: Order;
  customer: { id: string; name: string; phone: string; email?: string | null } | null;
  messages: Message[];
  history?: OrderChange[];
  balanceCents?: number;
  digitalCard?: DigitalCardView | null;
  houseAccount?: { id: string; name: string; billed: boolean } | null;
  deliveryPhoto?: { url: string; createdAt: string } | null;
  recipientAvoid?: string[];
};

type Props = {
  orderId: string;
  onClose: () => void;
  onChanged: () => void; // parent refreshes lists
};

function money(c: number) { return `$${(c / 100).toFixed(2)}`; }

const DEPOSIT_METHODS = ["cash", "zelle", "card-terminal", "ach"] as const;
type DepositMethod = (typeof DEPOSIT_METHODS)[number];
const DEPOSIT_METHOD_LABEL: Record<DepositMethod, string> = {
  cash: "cash", zelle: "zelle", "card-terminal": "card_terminal", ach: "ach",
};

const SETTLE_METHODS = ["cash", "zelle", "card-terminal", "ach", "check"] as const;
type SettleMethod = (typeof SETTLE_METHODS)[number];
const SETTLE_METHOD_LABEL: Record<SettleMethod, string> = {
  cash: "settle_method_cash", zelle: "settle_method_zelle", "card-terminal": "settle_method_card-terminal",
  ach: "settle_method_ach", check: "settle_method_check",
};

const FLOWER_CODES: readonly string[] = FLOWERS;
const FULFILLMENT_STEP_IDS = ["pending", "preparing", "out-for-delivery", "delivered"] as const;

export default function OrderDetailDrawer({ orderId, onClose, onChanged }: Props) {
  const t = useTranslations("admin_orders");
  const td = useTranslations("admin_deliver");
  const tp = useTranslations("date_prefs");
  const locale = useLocale();
  const [data, setData] = useState<DetailResp | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [refundChecked, setRefundChecked] = useState(false);
  const [editing, setEditing] = useState(false);
  const [reviewMsg, setReviewMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [depositOpen, setDepositOpen] = useState(false);
  const [depositText, setDepositText] = useState("");
  const [depositMethod, setDepositMethod] = useState<DepositMethod>("zelle");
  const [depositErr, setDepositErr] = useState<string | null>(null);
  const [settleOpen, setSettleOpen] = useState(false);
  const [accountPickOpen, setAccountPickOpen] = useState(false);
  const [accountErr, setAccountErr] = useState<string | null>(null);
  const [delivering, setDelivering] = useState(false);
  const [invoiceSendOpen, setInvoiceSendOpen] = useState(false);
  // Mirrors `delivering` for the document-level Escape handler (which must not close the drawer under the sheet).
  const deliveringRef = useRef(false);
  useEffect(() => { deliveringRef.current = delivering; }, [delivering]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const res = await fetch(`/api/admin/orders/${orderId}`, { cache: "no-store" });
      const body = (await res.json()) as DetailResp;
      if (!cancelled) setData(body);
      if (!cancelled && body.order.source === "web") {
        void fetch(`/api/admin/orders/${orderId}/ack`, { method: "POST" });
      }
    })();
    function onKey(e: KeyboardEvent) { if (e.key === "Escape" && !deliveringRef.current) onClose(); }
    document.addEventListener("keydown", onKey);
    return () => { cancelled = true; document.removeEventListener("keydown", onKey); };
  }, [orderId, onClose]);

  async function reload() {
    const refreshed = await fetch(`/api/admin/orders/${orderId}`, { cache: "no-store" });
    setData((await refreshed.json()) as DetailResp);
    onChanged();
  }

  async function call(method: string, url: string, body?: unknown) {
    setBusy(true);
    try {
      const res = await fetch(url, {
        method, headers: { "content-type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (res.ok) await reload();
    } finally { setBusy(false); }
  }

  function reviewErr(reason: string): string {
    switch (reason) {
      case "no_review_url": return t("review_no_url");
      case "opted_out": return t("review_opted_out");
      case "already_sent": return t("review_already_sent");
      default: return t("review_failed");
    }
  }

  async function requestReview() {
    setBusy(true);
    setReviewMsg(null);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/request-review`, { method: "POST" });
      const d = (await res.json().catch(() => ({ ok: false }))) as { ok: boolean; reason?: string; error?: string };
      if (d.ok) {
        setReviewMsg({ ok: true, text: t("review_sent") });
        await reload();
      } else {
        setReviewMsg({ ok: false, text: reviewErr(String(d.reason ?? d.error ?? "")) });
      }
    } finally {
      setBusy(false);
    }
  }

  async function saveDeposit() {
    const amountCents = Math.round(parseFloat(depositText) * 100);
    if (!Number.isFinite(amountCents) || amountCents <= 0) return;
    setBusy(true);
    setDepositErr(null);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/payment`, {
        method: "PATCH", headers: { "content-type": "application/json" },
        body: JSON.stringify({ deposit: { amountCents, method: depositMethod } }),
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        setDepositErr(d.error === "deposit_exceeds_balance" ? t("deposit_error_exceeds") : t("deposit_error_generic"));
        return;
      }
      const refreshed = await fetch(`/api/admin/orders/${orderId}`, { cache: "no-store" });
      setData((await refreshed.json()) as DetailResp);
      onChanged();
      setDepositOpen(false);
      setDepositText("");
    } finally { setBusy(false); }
  }

  async function accountCall(body: unknown): Promise<boolean> {
    setBusy(true); setAccountErr(null);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/payment`, {
        method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
      });
      if (!res.ok) { setAccountErr(t("account_error")); return false; }
      const refreshed = await fetch(`/api/admin/orders/${orderId}`, { cache: "no-store" });
      setData((await refreshed.json()) as DetailResp);
      onChanged();
      return true;
    } finally { setBusy(false); }
  }

  async function saveEdit(patch: OrderEditPatch) {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH", headers: { "content-type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        const refreshed = await fetch(`/api/admin/orders/${orderId}`, { cache: "no-store" });
        setData((await refreshed.json()) as DetailResp);
        onChanged();
        setEditing(false);
      }
    } finally { setBusy(false); }
  }

  async function reprint() {
    if (!window.confirm(t("reprint_confirm"))) return;
    await call("POST", `/api/admin/orders/${orderId}/reprint`);
  }

  if (!data) {
    return (
      <div className="fixed inset-0 z-20 flex" onClick={onClose}>
        <div className="ml-auto h-full w-full max-w-xl animate-pulse bg-white p-4 shadow-xl text-sm text-ink/40">
          {t("loading")}
        </div>
      </div>
    );
  }

  const { order, customer, messages } = data;
  const f = order.fulfillment;
  const addrLink = f.method === "delivery"
    ? `https://maps.google.com/?q=${encodeURIComponent(`${f.address.street1}, ${f.address.city}, ${f.address.state} ${f.address.zip}`)}`
    : null;
  const currentStepIdx = FULFILLMENT_STEP_IDS.findIndex((id) => id === order.status);
  const amountPaid = order.amountPaidCents ?? 0;
  const balance = data.balanceCents ?? order.totals.totalCents - amountPaid;
  // A pending order with money already collected carries a deposit.
  const hasDeposit = order.paymentStatus === "pending" && amountPaid > 0;
  const onAccount = !!order.houseAccountId;
  const avoidText = (data.recipientAvoid ?? [])
    .map((c) => (FLOWER_CODES.includes(c) ? tp(`flowers.${c}`) : tp(`avoid.${c}`)))
    .join(", ");

  return (
    <div className="fixed inset-0 z-20 flex" onClick={onClose}>
      <div className="ml-auto h-full w-full max-w-xl overflow-y-auto bg-white p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <header className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold">{f.recipient.name} · #{order.id.slice(-6)}</h2>
          <div className="flex flex-wrap items-center gap-2">
            {!editing && (
              <>
                <AdminButton variant="secondary" icon={Pencil} disabled={busy} onClick={() => setEditing(true)}>{t("edit")}</AdminButton>
                <AdminButton variant="secondary" icon={Eye} href={`/api/admin/orders/${order.id}/sheet`} target="_blank" rel="noreferrer">{t("preview")}</AdminButton>
                <AdminButton variant="secondary" icon={FileText} href={`/api/admin/orders/${order.id}/invoice`} target="_blank" rel="noreferrer">{t("invoice")}</AdminButton>
                <AdminButton variant="secondary" icon={PaperPlaneTilt} aria-pressed={invoiceSendOpen}
                  onClick={() => setInvoiceSendOpen((v) => !v)}>{t("invoice_send")}</AdminButton>
                <AdminButton variant="secondary" icon={Printer} disabled={busy} onClick={reprint}>{t("reprint")}</AdminButton>
                <AdminButton variant="secondary" icon={ArrowsClockwise} href={`/${locale}/admin/intake?repeat=${encodeURIComponent(order.id)}`}>{t("repeat_order")}</AdminButton>
              </>
            )}
            <AdminButton variant="secondary" icon={X} onClick={onClose} aria-label={t("close")}>{t("close")}</AdminButton>
          </div>
        </header>

        {!editing && invoiceSendOpen && (
          <InvoiceSendPanel
            orderId={order.id}
            defaultPhone={order.contact.phone ?? ""}
            defaultEmail={order.contact.email ?? ""}
            onClose={() => setInvoiceSendOpen(false)}
            onSent={() => void reload()}
          />
        )}

        {!editing && onAccount && data.houseAccount && (
          <div className="mb-3 flex items-center justify-between gap-2 rounded bg-sky-50 px-3 py-2 text-sm font-semibold text-sky-800">
            <span>{t("on_account", { name: data.houseAccount.name })}{balance > 0 && ` · ${money(balance)}`}</span>
            <Link href={`/${locale}/admin/accounts/${data.houseAccount.id}`} className="underline">{t("view_account")}</Link>
          </div>
        )}

        {!editing && !onAccount && (order.amountPaidCents ?? 0) > 0 && (data.balanceCents ?? 0) !== 0 && (
          <div className={`mb-3 flex items-center justify-between gap-2 rounded px-3 py-2 text-sm font-semibold ${
            (data.balanceCents ?? 0) > 0 ? "bg-amber-50 text-amber-800" : "bg-sky-50 text-sky-800"
          }`}>
            <span>
              {(data.balanceCents ?? 0) > 0 ? t("balance_due") : t("balance_credit")}: {money(Math.abs(data.balanceCents ?? 0))}
              {hasDeposit && <span className="ml-2 font-normal">· {t("deposit")} {money(amountPaid)}</span>}
            </span>
            {!hasDeposit && (
              <AdminButton variant="secondary" disabled={busy} onClick={() => setSettleOpen((v) => !v)}>
                {t("mark_settled")}
              </AdminButton>
            )}
          </div>
        )}

        {!editing && !onAccount && !hasDeposit && settleOpen && (order.amountPaidCents ?? 0) > 0 && (data.balanceCents ?? 0) !== 0 && (
          <div className="mb-3 rounded bg-white px-3 py-2 text-sm">
            <div className="mb-1 text-xs uppercase tracking-wide text-ink/50">{t("settle_method")}</div>
            <div className="flex flex-wrap gap-2" role="group" aria-label={t("settle_method")}>
              {SETTLE_METHODS.map((m) => (
                <button key={m} type="button" disabled={busy}
                  onClick={async () => {
                    await call("PATCH", `/api/admin/orders/${order.id}/payment`, { settleBalance: true, method: m });
                    setSettleOpen(false);
                  }}
                  className="rounded-full border border-ink/20 bg-white px-3 py-1.5 hover:border-ink disabled:opacity-40">
                  {t(SETTLE_METHOD_LABEL[m])}
                </button>
              ))}
            </div>
          </div>
        )}

        {editing && (
          <OrderEditForm order={order} busy={busy} onCancel={() => setEditing(false)} onSave={saveEdit} />
        )}

        {!editing && (<>
        <section className="mb-3 rounded border border-ink/10 bg-white p-3 text-sm">
          <div className="font-semibold">
            {customer ? (
              <Link
                href={`/${locale}/admin/customers/${customer.id}`}
                className="underline decoration-ink/30 underline-offset-2 hover:decoration-ink"
              >
                {customer.name}
              </Link>
            ) : (
              f.recipient.name
            )}
          </div>
          <div className="text-ink/70">
            <a href={`tel:${order.contact.phone}`} className="underline">{order.contact.phone}</a>
            {order.contact.email && <> · <a href={`mailto:${order.contact.email}`} className="underline">{order.contact.email}</a></>}
            {customer && ` · ${t("returning_customer")}`}
          </div>
        </section>

        <section className="mb-3 rounded border border-ink/10 bg-white p-3 text-sm">
          <div className="mb-1 text-xs uppercase tracking-wide text-ink/50">{t("delivery_section")}</div>
          <div>{f.method === "delivery" ? t("method_delivery") : f.method === "pickup" ? t("method_pickup") : t("method_in_store")}
            {f.method !== "in-store" && <> · {f.window.date} · {formatClock(f.window.time, locale === "en" ? "en" : "es") ?? t("slot." + f.window.slot)}</>}
          </div>
          {f.method === "delivery" && addrLink && (
            <div className="mt-1">
              <a href={addrLink} target="_blank" rel="noreferrer" className="underline">
                {f.address.street1}, {f.address.city}, {f.address.state} {f.address.zip}
              </a>
            </div>
          )}
          {f.recipient.phone && (
            <div className="mt-1 text-xs text-ink/60">
              {t("recipient_phone")}: <a href={`tel:${f.recipient.phone}`} className="underline">{f.recipient.phone}</a>
            </div>
          )}
          {avoidText && (
            <div role="alert" className="mt-2 rounded bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-900">
              {t("avoid_warning", { items: avoidText })}
            </div>
          )}
          {f.cardMessage && (
            <div className="mt-2 rounded bg-ink/5 p-2 text-xs italic whitespace-pre-line">&quot;{f.cardMessage}&quot;</div>
          )}
        </section>

        <DigitalCardSection
          key={data.order.id}
          orderId={orderId}
          initial={data.digitalCard ?? null}
          paid={hasDigitalCard(data.order.lines)}
        />

        <section className="mb-3 rounded border border-ink/10 bg-white p-3 text-sm">
          <div className="mb-2 text-xs uppercase tracking-wide text-ink/50">{t("items", { count: order.lines.length })}</div>
          {order.lines.length === 0 && <div className="text-ink/50">{t("no_items")}</div>}
          <ul className="space-y-2">
            {order.lines.map((l, i) => {
              const r = resolveLine(l);
              return (
                <li key={i} className="flex items-start gap-3">
                  {r.thumb ? (
                    <Image src={r.thumb} alt={r.name} width={48} height={60} className="rounded object-cover flex-shrink-0" />
                  ) : (
                    <div className="h-[60px] w-[48px] flex-shrink-0 rounded bg-ink/5" />
                  )}
                  <div className="flex-1">
                    <div className="flex justify-between">
                      <span className="font-medium">{r.name} × {r.qty}</span>
                      {r.customPriceCents !== null && (
                        <span className="text-ink/60">{money(r.customPriceCents * r.qty)}</span>
                      )}
                    </div>
                    <div className="text-xs text-ink/50">
                      {r.variantLabel}{r.productId && ` · ${r.productId}`}
                    </div>
                    {r.addOnLabels.length > 0 && (
                      <div className="mt-0.5 text-xs text-emerald-700">+ {r.addOnLabels.join(", ")}</div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="mb-3 rounded border border-ink/10 bg-white p-3 text-sm">
          <div className="mb-1 text-xs uppercase tracking-wide text-ink/50">{t("totals")}</div>
          <div className="grid grid-cols-2 gap-y-0.5">
            <span>{t("subtotal")}</span><span className="text-right">{money(order.totals.subtotalCents)}</span>
            <span>{t("delivery")}</span><span className="text-right">{money(order.totals.deliveryCents)}</span>
            {order.totals.discountCents > 0 && (
              <>
                <span>{t("discount")}{(order.promoCode ?? order.loyaltyRewardLabel) ? ` · ${order.promoCode ?? order.loyaltyRewardLabel}` : ""}</span>
                <span className="text-right">−{money(order.totals.discountCents)}</span>
              </>
            )}
            <span>{t("tax")}{order.taxExempt ? ` · ${t("tax_exempt_short", { cert: order.taxExempt.cert })}` : ""}</span><span className="text-right">{money(order.totals.taxCents)}</span>
            {order.totals.tipCents > 0 && (
              <>
                {/* Shown separately because it is not revenue — it is owed to
                    the designer and the driver. */}
                <span>{t("tip")}</span>
                <span className="text-right">{money(order.totals.tipCents)}</span>
              </>
            )}
            <span className="font-semibold">{t("total")}</span><span className="text-right font-semibold">{money(order.totals.totalCents)}</span>
            {hasDeposit && (
              <>
                <span className="text-ink/70">{t("deposit")}{order.paymentMethod ? ` · ${t(DEPOSIT_METHOD_LABEL[order.paymentMethod as DepositMethod] ?? "cash")}` : ""}</span>
                <span className="text-right text-ink/70">−{money(amountPaid)}</span>
                <span className="font-semibold text-amber-800">{t("balance_due")}</span>
                <span className="text-right font-semibold text-amber-800">{money(balance)}</span>
              </>
            )}
          </div>
        </section>

        <section className="mb-3 rounded border border-ink/10 bg-white p-3 text-sm">
          <div className="mb-2 text-xs uppercase tracking-wide text-ink/50">{t("status")}</div>
          {order.status === "canceled" ? (
            <div className="flex items-center gap-1.5 rounded bg-red-50 px-2 py-1 text-xs font-semibold text-red-700">
              <XCircle size={16} weight="fill" /> {t("order_canceled")}
            </div>
          ) : (
            <ol className="space-y-1">
              {FULFILLMENT_STEP_IDS.map((id, i) => (
                <li key={id} className={i <= currentStepIdx ? "text-ink" : "text-ink/30"}>
                  {i <= currentStepIdx ? "●" : "○"} {t("fulfillment_status." + id)}
                </li>
              ))}
            </ol>
          )}
          <div className="mt-2 text-xs text-ink/60">
            {t("payment_label")}: {order.paymentStatus === "paid" ? t("paid_with", { method: order.paymentMethod ?? "?" })
              : order.paymentStatus === "refunded" ? t("payment_status.refunded")
              : onAccount && order.paymentStatus === "pending" ? t("on_account", { name: data.houseAccount?.name ?? "" })
              : hasDeposit ? t("deposit_summary", { paid: money(amountPaid), balance: money(balance) })
              : t("payment_status.pending")}
            {order.paidAt && order.paymentStatus !== "refunded" && ` · ${formatDateTime(order.paidAt, locale)}`}
          </div>
        </section>

        {data.deliveryPhoto && (
          <section className="mb-3 rounded border border-ink/10 bg-white p-3 text-sm">
            <div className="mb-2 text-xs uppercase tracking-wide text-ink/50">
              {td("photo_section")} · {formatDateTime(data.deliveryPhoto.createdAt, locale)}
            </div>
            <a href={data.deliveryPhoto.url} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element -- private token URL, not optimizable */}
              <img src={data.deliveryPhoto.url} alt={td("photo_section")} className="max-h-64 w-full rounded bg-ink/5 object-contain" />
            </a>
          </section>
        )}

        <section className="mb-3 rounded border border-ink/10 bg-white p-3 text-sm">
          <div className="mb-2 text-xs uppercase tracking-wide text-ink/50">{t("messages", { count: messages.length })}</div>
          {messages.length === 0 && <div className="text-ink/50">{t("none_yet")}</div>}
          <ul className="space-y-1">
            {messages.map((m) => (
              <li key={m.id} className="text-xs">
                <span className="text-ink/60">{formatDateTime(m.created_at, locale)}</span>{" "}
                <span className="font-semibold uppercase">{m.channel}</span>{" "}
                {m.template} · {m.status}
              </li>
            ))}
          </ul>
        </section>

        <section className="mb-3 rounded border border-ink/10 bg-white p-3 text-sm">
          <div className="mb-2 text-xs uppercase tracking-wide text-ink/50">{t("internal_notes")}</div>
          {order.internalNotes && (
            <pre className="mb-2 whitespace-pre-wrap text-xs text-ink/70">{order.internalNotes}</pre>
          )}
          <div className="flex gap-2">
            <input
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder={t("add_note_placeholder")}
              className="flex-1 rounded border border-ink/15 px-2 py-1 text-sm"
            />
            <AdminButton
              variant="secondary"
              disabled={busy || !noteDraft.trim()}
              onClick={async () => {
                await call("POST", `/api/admin/orders/${order.id}/notes`, { text: noteDraft });
                setNoteDraft("");
              }}
            >{t("add")}</AdminButton>
          </div>
        </section>

        <section className="mb-3 rounded border border-ink/10 bg-white p-3 text-sm">
          <div className="mb-2 text-xs uppercase tracking-wide text-ink/50">{t("history")}</div>
          <OrderHistoryList history={data.history ?? []} />
        </section>

        <footer className="sticky bottom-0 -mx-4 -mb-4 border-t border-ink/10 bg-white p-3">
          <div className="flex flex-wrap gap-2">
            {order.paymentStatus === "pending" && order.status !== "canceled" && !depositOpen && !onAccount && (
              <AdminButton variant="secondary" icon={HandCoins} disabled={busy}
                onClick={() => { setDepositErr(null); setDepositOpen(true); }}>{t("record_deposit")}</AdminButton>
            )}
            {order.paymentStatus !== "paid" && !onAccount && (
              <>
                <AdminButton variant="secondary" icon={ArrowsClockwise} disabled={busy}
                  onClick={() => call("POST", `/api/admin/orders/${order.id}/resend`, { kind: "payment_link" })}>{t("resend_link")}</AdminButton>
                <AdminButton variant="primary" icon={Check} disabled={busy}
                  onClick={() => call("PATCH", `/api/admin/orders/${order.id}/payment`, { method: "cash" })}>{t("cash")}</AdminButton>
                <AdminButton variant="primary" icon={Check} disabled={busy}
                  onClick={() => call("PATCH", `/api/admin/orders/${order.id}/payment`, { method: "zelle" })}>{t("zelle")}</AdminButton>
              </>
            )}
            {order.paymentStatus === "pending" && order.status !== "canceled" && !onAccount && !accountPickOpen && (
              <AdminButton variant="secondary" icon={Buildings} disabled={busy} onClick={() => { setAccountErr(null); setAccountPickOpen(true); }}>{t("move_to_account")}</AdminButton>
            )}
            {onAccount && order.paymentStatus === "pending" && order.status !== "canceled" && data.houseAccount && !data.houseAccount.billed && (
              <AdminButton variant="secondary" icon={Buildings} disabled={busy} onClick={() => accountCall({ removeFromAccount: true })}>{t("remove_from_account")}</AdminButton>
            )}
            {order.status !== "delivered" && order.status !== "canceled" && (
              <>
                {order.status === "pending" && (
                  <AdminButton variant="secondary" icon={Package} disabled={busy}
                    onClick={() => call("PATCH", `/api/admin/orders/${order.id}/fulfillment`, { status: "preparing" })}>{t("prepare")}</AdminButton>
                )}
                {order.status !== "out-for-delivery" && (
                  <AdminButton variant="secondary" icon={order.fulfillment.method === "pickup" ? Storefront : Truck} disabled={busy}
                    onClick={() => call("PATCH", `/api/admin/orders/${order.id}/fulfillment`, { status: "out-for-delivery" })}>{order.fulfillment.method === "pickup" ? t("ready_for_pickup") : t("out_for_delivery")}</AdminButton>
                )}
                <AdminButton variant="primary" icon={CheckCircle} disabled={busy}
                  onClick={() => order.fulfillment.method === "delivery"
                    ? setDelivering(true)
                    : call("PATCH", `/api/admin/orders/${order.id}/fulfillment`, { status: "delivered" })}>{order.fulfillment.method === "pickup" ? t("picked_up") : t("delivered")}</AdminButton>
              </>
            )}
            <AdminButton variant="secondary" icon={WhatsappLogo}
              href={`https://wa.me/${order.contact.phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">{t("whatsapp")}</AdminButton>
            {order.status === "delivered" && (
              <AdminButton variant="secondary" icon={Star} disabled={busy} onClick={requestReview}>{t("request_review")}</AdminButton>
            )}
            {order.status !== "delivered" && order.status !== "canceled" && !cancelOpen && (
              <AdminButton variant="danger" icon={XCircle} disabled={busy}
                className="ml-auto" onClick={() => setCancelOpen(true)}>{t("cancel_order")}</AdminButton>
            )}
          </div>
          {reviewMsg && (
            <p className={`mt-2 text-xs ${reviewMsg.ok ? "text-success" : "text-error"}`}>{reviewMsg.text}</p>
          )}
          {depositOpen && (
            <div className="mt-2 rounded border border-amber-300 bg-amber-50 p-3 text-xs">
              <div className="mb-2 font-semibold text-amber-900">
                {t("record_deposit")} · {t("balance_due")} {money(balance)}
              </div>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <div className="relative w-28">
                  <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-ink/50">$</span>
                  <input
                    autoFocus
                    inputMode="decimal"
                    value={depositText}
                    placeholder="0.00"
                    aria-label={t("deposit_amount")}
                    onChange={(e) => setDepositText(e.target.value.replace(/[^0-9.]/g, ""))}
                    onKeyDown={(e) => { if (e.key === "Enter") void saveDeposit(); }}
                    className="w-full rounded border border-amber-200 bg-white py-1 pl-5 pr-2 text-sm tabular-nums"
                  />
                </div>
                {DEPOSIT_METHODS.map((m) => (
                  <button key={m} type="button" aria-pressed={depositMethod === m}
                    onClick={() => setDepositMethod(m)}
                    className={`rounded-full border px-2.5 py-1 ${depositMethod === m ? "border-ink bg-ink text-bone" : "border-amber-300 bg-white text-ink/70 hover:border-ink"}`}>
                    {t(DEPOSIT_METHOD_LABEL[m])}
                  </button>
                ))}
              </div>
              {depositErr && <p className="mb-2 text-error">{depositErr}</p>}
              <div className="flex gap-2">
                <AdminButton variant="primary" icon={Check}
                  disabled={busy || !(parseFloat(depositText) > 0)} onClick={saveDeposit}>{t("save_deposit")}</AdminButton>
                <AdminButton variant="secondary" disabled={busy} onClick={() => setDepositOpen(false)}>{t("back")}</AdminButton>
              </div>
            </div>
          )}
          {accountErr && <p className="mt-2 text-xs text-error">{accountErr}</p>}
          {accountPickOpen && (
            <div className="mt-2 rounded border border-sky-300 bg-sky-50 p-3 text-xs">
              <div className="mb-2 font-semibold text-sky-900">{t("account_pick")} · {t("balance_due")} {money(balance)}</div>
              <AccountSearch autoFocus value={null} onSelect={async (a) => {
                if (!a) return;
                if (await accountCall({ moveToAccount: { accountId: a.id } })) setAccountPickOpen(false);
              }} />
              <div className="mt-2"><AdminButton variant="secondary" disabled={busy} onClick={() => setAccountPickOpen(false)}>{t("back")}</AdminButton></div>
            </div>
          )}
          {cancelOpen && (
            <div className="mt-2 rounded border border-red-300 bg-red-50 p-3 text-xs">
              <div className="mb-2 font-semibold text-red-700">{t("cancel_this_order")}</div>
              <input
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder={t("cancel_reason_placeholder")}
                className="mb-2 w-full rounded border border-red-200 bg-white px-2 py-1"
              />
              {order.paymentStatus === "paid" && (
                <label className="mb-2 flex items-center gap-2 text-red-700">
                  <input type="checkbox" checked={refundChecked} onChange={(e) => setRefundChecked(e.target.checked)} />
                  {t("mark_refunded")}
                </label>
              )}
              <div className="flex gap-2">
                <AdminButton
                  variant="dangerSolid"
                  disabled={busy}
                  onClick={async () => {
                    await call("PATCH", `/api/admin/orders/${order.id}/cancel`, {
                      refund: order.paymentStatus === "paid" ? refundChecked : false,
                      reason: cancelReason.trim() || undefined,
                    });
                    setCancelOpen(false); setCancelReason(""); setRefundChecked(false);
                  }}
                >{t("confirm_cancel")}</AdminButton>
                <AdminButton variant="secondary" disabled={busy} onClick={() => setCancelOpen(false)}>{t("back")}</AdminButton>
              </div>
            </div>
          )}
        </footer>
        {delivering && (
          <DeliverSheet
            order={order}
            onClose={() => setDelivering(false)}
            onDelivered={() => { setDelivering(false); void reload(); }}
          />
        )}
        </>)}
      </div>
    </div>
  );
}
