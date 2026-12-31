"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowsClockwise, CheckCircle, Circle, Flower, XCircle, Pencil, Eye, Printer, FileText, PaperPlaneTilt,
} from "@phosphor-icons/react/dist/ssr";
import { useTranslations, useLocale } from "next-intl";
import { FLOWERS } from "@/lib/date-preference-options";
import { formatDateTime } from "@/lib/format-datetime";
import { formatClock } from "@/lib/format";
import { resolveLine } from "./product-lookup";
import Card from "@/components/admin/ui/Card";
import { FIELD } from "@/components/admin/ui/Field";
import SidePanel from "@/components/admin/ui/SidePanel";
import StatusTag from "@/components/admin/ui/StatusTag";
import { FULFILLMENT_TONE, PAYMENT_TONE, TONE_FILL } from "@/components/admin/ui/status-tones";
import { money } from "@/components/admin/ui/money";
import AdminButton from "./AdminButton";
import OrderActions, { DEPOSIT_METHOD_LABEL, type DepositMethod } from "./OrderActions";
import OrderEditForm from "./OrderEditForm";
import OrderHistoryList from "./OrderHistoryList";
import DigitalCardSection from "./DigitalCardSection";
import DeliverSheet from "./DeliverSheet";
import InvoiceSendPanel from "./InvoiceSendPanel";
import OrderReferral from "./OrderReferral";
import { hasDigitalCard } from "@/lib/digital-card-offer";
import { streetLine } from "@/lib/address-key";
import type { Order, OrderChange } from "@/types/order";
import type { OrderEditPatch } from "@/lib/order-edit";
import type { DigitalCardView } from "@/types/digital-card";
import type { ReferralState, ReferralView } from "@/lib/referral-storage";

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
  referral?: ReferralView | null;
  referralState?: ReferralState | null;
};

type Props = {
  orderId: string;
  onClose: () => void;
  onChanged: () => void; // parent refreshes lists
};

const SETTLE_METHODS = ["cash", "zelle", "card-terminal", "ach", "check"] as const;
type SettleMethod = (typeof SETTLE_METHODS)[number];
const SETTLE_METHOD_LABEL: Record<SettleMethod, string> = {
  cash: "settle_method_cash", zelle: "settle_method_zelle", "card-terminal": "settle_method_card-terminal",
  ach: "settle_method_ach", check: "settle_method_check",
};

const LINK = "-my-2 inline-flex min-h-11 items-center underline decoration-ink/30 underline-offset-2 [overflow-wrap:anywhere] hover:decoration-ink";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <Card className="space-y-2 text-[15px] text-ink">
        <h3 className="font-display text-lg font-medium leading-tight">{title}</h3>
        {children}
      </Card>
    </section>
  );
}

/** The header stays put while the order scrolls, so what a header button opens has to come into view. */
function scrollToTop(el: HTMLElement | null) {
  for (let up = el?.parentElement; up && up !== document.body; up = up.parentElement) up.scrollTop = 0;
}

const FLOWER_CODES: readonly string[] = FLOWERS;
const FULFILLMENT_STEP_IDS = ["pending", "preparing", "out-for-delivery", "delivered"] as const;

export default function OrderDetailDrawer({ orderId, onClose, onChanged }: Props) {
  const t = useTranslations("admin_orders");
  const td = useTranslations("admin_deliver");
  const tp = useTranslations("date_prefs");
  const tb = useTranslations("admin_dashboard");
  const locale = useLocale();
  const [data, setData] = useState<DetailResp | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [settleOpen, setSettleOpen] = useState(false);
  const [delivering, setDelivering] = useState(false);
  const [invoiceSendOpen, setInvoiceSendOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const res = await fetch(`/api/admin/orders/${orderId}`, { cache: "no-store" });
      const body = (await res.json()) as DetailResp;
      if (!cancelled) setData(body);
      if (!cancelled && (body.order.source === "web" || body.order.source === "funeral-home")) {
        void fetch(`/api/admin/orders/${orderId}/ack`, { method: "POST" });
      }
    })();
    return () => { cancelled = true; };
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
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/request-review`, { method: "POST" });
      const d = (await res.json().catch(() => ({ ok: false }))) as { ok: boolean; reason?: string; error?: string };
      if (!d.ok) return { ok: false, text: reviewErr(String(d.reason ?? d.error ?? "")) };
      await reload();
      return { ok: true, text: t("review_sent") };
    } finally {
      setBusy(false);
    }
  }

  /** PATCHes the payment; resolves to the server's error code, or null when it went through. */
  async function patchPayment(body: unknown): Promise<string | null> {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/payment`, {
        method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
      });
      if (!res.ok) return ((await res.json().catch(() => ({}))) as { error?: string }).error ?? "failed";
      await reload();
      return null;
    } finally { setBusy(false); }
  }

  async function saveDeposit(amountCents: number, method: DepositMethod) {
    const err = await patchPayment({ deposit: { amountCents, method } });
    if (!err) return null;
    return err === "deposit_exceeds_balance" ? t("deposit_error_exceeds") : t("deposit_error_generic");
  }

  async function changeAccount(body: unknown) {
    return (await patchPayment(body)) ? t("account_error") : null;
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
      <SidePanel size="xl" title={t("loading")} closeLabel={t("close")} onClose={onClose}>
        <div aria-hidden className="h-24 animate-pulse rounded-admin-card bg-admin-soft" />
      </SidePanel>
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

  const amountDue = data.balanceCents ?? 0;
  const paymentTag = onAccount && order.paymentStatus === "pending"
    ? { tone: "brand" as const, text: t("on_account", { name: data.houseAccount?.name ?? "" }) }
    : {
        tone: PAYMENT_TONE[order.paymentStatus],
        text: order.paymentStatus === "paid" ? tb("paid_dot")
          : order.paymentStatus === "refunded" ? t("payment_status.refunded")
          : hasDeposit ? tb("deposit_dot", { amount: money(amountPaid) }) : tb("payment_pending_dot"),
      };

  return (
    <SidePanel
      size="xl"
      title={`${f.recipient.name} · #${order.id.slice(-6)}`}
      closeLabel={t("close")}
      onClose={onClose}
      headerExtra={!editing && (
        <>
          <div className="mt-1 flex items-center justify-between gap-3">
            <div className="flex min-w-0 flex-wrap gap-1.5">
              <StatusTag tone={FULFILLMENT_TONE[order.status]}>{t("fulfillment_status." + order.status)}</StatusTag>
              <StatusTag tone={paymentTag.tone}>{paymentTag.text}</StatusTag>
            </div>
            <span data-testid="order-amount" className="shrink-0 font-display text-[28px] leading-tight text-ink">{money(order.totals.totalCents)}</span>
          </div>
          {/* One row that slides sideways on phones: the order itself keeps the screen. */}
          <div className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] max-sm:*:shrink-0 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
            <AdminButton icon={Pencil} disabled={busy} onClick={() => setEditing(true)}>{t("edit")}</AdminButton>
            <AdminButton icon={Eye} href={`/api/admin/orders/${order.id}/sheet`} target="_blank" rel="noreferrer">{t("preview")}</AdminButton>
            <AdminButton icon={FileText} href={`/api/admin/orders/${order.id}/invoice`} target="_blank" rel="noreferrer">{t("invoice")}</AdminButton>
            <AdminButton icon={PaperPlaneTilt} aria-pressed={invoiceSendOpen} onClick={() => setInvoiceSendOpen((v) => !v)}>{t("invoice_send")}</AdminButton>
            <AdminButton icon={Printer} disabled={busy} onClick={reprint}>{t("reprint")}</AdminButton>
            <AdminButton icon={ArrowsClockwise} href={`/${locale}/admin/intake?repeat=${encodeURIComponent(order.id)}`}>{t("repeat_order")}</AdminButton>
          </div>
        </>
      )}
      footer={!editing && (
        <OrderActions
          order={order}
          balanceCents={balance}
          canLeaveAccount={!!data.houseAccount && !data.houseAccount.billed}
          busy={busy}
          onPay={(method) => call("PATCH", `/api/admin/orders/${order.id}/payment`, { method })}
          onResendLink={() => call("POST", `/api/admin/orders/${order.id}/resend`, { kind: "payment_link" })}
          onDeposit={saveDeposit}
          onMoveToAccount={(accountId) => changeAccount({ moveToAccount: { accountId } })}
          onLeaveAccount={() => changeAccount({ removeFromAccount: true })}
          onStatus={(status) => call("PATCH", `/api/admin/orders/${order.id}/fulfillment`, { status })}
          onDelivered={() => (f.method === "delivery"
            ? setDelivering(true)
            : void call("PATCH", `/api/admin/orders/${order.id}/fulfillment`, { status: "delivered" }))}
          onRequestReview={requestReview}
          onCancel={(body) => call("PATCH", `/api/admin/orders/${order.id}/cancel`, body)}
        />
      )}
    >
      {editing ? (
        <div key="edit" ref={scrollToTop}>
          <OrderEditForm order={order} busy={busy} onCancel={() => setEditing(false)} onSave={saveEdit} />
        </div>
      ) : (
        <div key="read" ref={scrollToTop} className="space-y-3">
          {invoiceSendOpen && (
            <div ref={scrollToTop}>
              <InvoiceSendPanel
                orderId={order.id}
                defaultPhone={order.contact.phone ?? ""}
                defaultEmail={order.contact.email ?? ""}
                onClose={() => setInvoiceSendOpen(false)}
                onSent={() => void reload()}
              />
            </div>
          )}

          {onAccount && data.houseAccount && (
            <div className={`flex items-center justify-between gap-3 rounded-admin-card px-4 py-2 text-[15px] font-bold ${TONE_FILL.brand}`}>
              <span className="min-w-0 [overflow-wrap:anywhere]">{t("on_account", { name: data.houseAccount.name })}{balance > 0 && ` · ${money(balance)}`}</span>
              <Link href={`/${locale}/admin/accounts/${data.houseAccount.id}`} className="inline-flex min-h-11 shrink-0 items-center underline">{t("view_account")}</Link>
            </div>
          )}

          {!onAccount && amountPaid > 0 && amountDue !== 0 && (
            <div className={`space-y-3 rounded-admin-card px-4 py-3 text-[15px] ${amountDue > 0 ? TONE_FILL.attention : TONE_FILL.brand}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold">
                  {amountDue > 0 ? t("balance_due") : t("balance_credit")}: {money(Math.abs(amountDue))}
                  {hasDeposit && <span className="ml-2 font-normal">· {t("deposit")} {money(amountPaid)}</span>}
                </span>
                {!hasDeposit && (
                  <AdminButton disabled={busy} aria-expanded={settleOpen} onClick={() => setSettleOpen((v) => !v)}>{t("mark_settled")}</AdminButton>
                )}
              </div>
              {!hasDeposit && settleOpen && (
                <div>
                  <p className="mb-2 text-sm">{t("settle_method")}</p>
                  <div className="flex flex-wrap gap-2" role="group" aria-label={t("settle_method")}>
                    {SETTLE_METHODS.map((m) => (
                      <AdminButton key={m} disabled={busy}
                        onClick={async () => {
                          await call("PATCH", `/api/admin/orders/${order.id}/payment`, { settleBalance: true, method: m });
                          setSettleOpen(false);
                        }}>
                        {t(SETTLE_METHOD_LABEL[m])}
                      </AdminButton>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <Section title={t("contact")}>
            <div className="font-bold">
              {customer
                ? <Link href={`/${locale}/admin/customers/${customer.id}`} className={LINK}>{customer.name}</Link>
                : f.recipient.name}
              {customer && <span className="font-normal text-mute-500"> · {t("returning_customer")}</span>}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 text-mute-600">
              <a href={`tel:${order.contact.phone}`} className={LINK}>{order.contact.phone}</a>
              {order.contact.email && <a href={`mailto:${order.contact.email}`} className={LINK}>{order.contact.email}</a>}
            </div>
          </Section>

          <Section title={t("delivery_section")}>
            <div className="font-medium">
              {f.method === "delivery" ? t("method_delivery") : f.method === "pickup" ? t("method_pickup") : t("method_in_store")}
              {f.method !== "in-store" && <> · {f.window.date} · {formatClock(f.window.time, locale === "en" ? "en" : "es") ?? t("slot." + f.window.slot)}</>}
            </div>
            {f.method === "delivery" && addrLink && (
              <div>
                {f.address.placeName && <div className="font-medium [overflow-wrap:anywhere]">{f.address.placeName}</div>}
                <a href={addrLink} target="_blank" rel="noreferrer" className={LINK}>
                  {streetLine(f.address)}, {f.address.city}, {f.address.state} {f.address.zip}
                </a>
              </div>
            )}
            {f.recipient.phone && (
              <div className="text-mute-600">
                {t("recipient_phone")}: <a href={`tel:${f.recipient.phone}`} className={LINK}>{f.recipient.phone}</a>
              </div>
            )}
            {avoidText && (
              <div role="alert" className={`rounded-xl px-3 py-2 text-sm font-bold ${TONE_FILL.attention}`}>
                {t("avoid_warning", { items: avoidText })}
              </div>
            )}
            {f.cardMessage && (
              <blockquote className="whitespace-pre-line rounded-xl bg-admin-soft px-3 py-2.5 font-display italic text-mute-600 [overflow-wrap:anywhere]">&quot;{f.cardMessage}&quot;</blockquote>
            )}
          </Section>

          <OrderReferral
            key={`referral-${order.id}`}
            order={order}
            referral={data.referral ?? null}
            state={data.referralState ?? null}
            onChanged={reload}
          />

          <DigitalCardSection
            key={data.order.id}
            orderId={orderId}
            initial={data.digitalCard ?? null}
            paid={hasDigitalCard(data.order.lines)}
          />

          <Section title={t("items", { count: order.lines.length })}>
            {order.lines.length === 0 && <p className="text-mute-500">{t("no_items")}</p>}
            <ul className="space-y-3">
              {order.lines.map((l, i) => {
                const r = resolveLine(l);
                return (
                  <li key={i} className="flex items-start gap-3">
                    {r.thumb ? (
                      <Image src={r.thumb} alt={r.name} width={112} height={140} className="h-[70px] w-14 shrink-0 rounded-xl object-cover" />
                    ) : (
                      <span aria-hidden className="grid h-[70px] w-14 shrink-0 place-items-center rounded-xl bg-admin-neutral text-mute-500"><Flower size={22} /></span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex justify-between gap-3">
                        <span className="min-w-0 font-bold [overflow-wrap:anywhere]">{r.name} × {r.qty}</span>
                        {r.customPriceCents !== null && <span className="text-mute-600">{money(r.customPriceCents * r.qty)}</span>}
                      </div>
                      <div className="text-[13px] text-mute-500">{r.variantLabel}{r.productId && ` · ${r.productId}`}</div>
                      {r.addOnLabels.length > 0 && <div className="text-sm text-admin-good-ink">+ {r.addOnLabels.join(", ")}</div>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </Section>

          <Section title={t("totals")}>
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-mute-600 [&>dd]:text-right">
              <dt>{t("subtotal")}</dt><dd>{money(order.totals.subtotalCents)}</dd>
              <dt>{t("delivery")}</dt><dd>{money(order.totals.deliveryCents)}</dd>
              {order.totals.discountCents > 0 && (
                <>
                  <dt>{t("discount")}{(order.promoCode ?? order.loyaltyRewardLabel) ? ` · ${order.promoCode ?? order.loyaltyRewardLabel}` : ""}</dt>
                  <dd>−{money(order.totals.discountCents)}</dd>
                </>
              )}
              <dt>{t("tax")}{order.taxExempt ? ` · ${t("tax_exempt_short", { cert: order.taxExempt.cert })}` : ""}</dt><dd>{money(order.totals.taxCents)}</dd>
              {order.totals.tipCents > 0 && (
                <>
                  {/* Shown separately because it is not revenue — it is owed to
                      the designer and the driver. */}
                  <dt>{t("tip")}</dt>
                  <dd>{money(order.totals.tipCents)}</dd>
                </>
              )}
              <dt className="border-t border-admin-line pt-1.5 font-bold text-ink">{t("total")}</dt>
              <dd className="border-t border-admin-line pt-1.5 font-bold text-ink">{money(order.totals.totalCents)}</dd>
              {hasDeposit && (
                <>
                  <dt>{t("deposit")}{order.paymentMethod ? ` · ${t(DEPOSIT_METHOD_LABEL[order.paymentMethod as DepositMethod] ?? "cash")}` : ""}</dt>
                  <dd>−{money(amountPaid)}</dd>
                  <dt className="font-bold text-admin-attention-ink">{t("balance_due")}</dt>
                  <dd className="font-bold text-admin-attention-ink">{money(balance)}</dd>
                </>
              )}
            </dl>
            <p className="border-t border-admin-line pt-2 text-sm text-mute-600">
              {t("payment_label")}: {order.paymentStatus === "paid" ? t("paid_with", { method: order.paymentMethod ?? "?" })
                : order.paymentStatus === "refunded" ? t("payment_status.refunded")
                : onAccount && order.paymentStatus === "pending" ? t("on_account", { name: data.houseAccount?.name ?? "" })
                : hasDeposit ? t("deposit_summary", { paid: money(amountPaid), balance: money(balance) })
                : t("payment_status.pending")}
              {order.paidAt && order.paymentStatus !== "refunded" && ` · ${formatDateTime(order.paidAt, locale)}`}
            </p>
          </Section>

          <Section title={t("status")}>
            {order.status === "canceled" ? (
              <p className={`flex items-center gap-2 rounded-xl px-3 py-2 font-bold ${TONE_FILL.urgent}`}>
                <XCircle size={18} weight="fill" aria-hidden /> {t("order_canceled")}
              </p>
            ) : (
              <ol className="space-y-1.5">
                {FULFILLMENT_STEP_IDS.map((id, i) => {
                  const done = i <= currentStepIdx;
                  const StepIcon = done ? CheckCircle : Circle;
                  return (
                    <li key={id} aria-current={i === currentStepIdx ? "step" : undefined}
                      className={`flex items-center gap-2 ${i === currentStepIdx ? "font-bold" : done ? "" : "text-mute-500"}`}>
                      <StepIcon size={18} weight={done ? "fill" : "regular"} aria-hidden className={done ? "text-admin-good-ink" : ""} />
                      {t("fulfillment_status." + id)}
                    </li>
                  );
                })}
              </ol>
            )}
          </Section>

          {data.deliveryPhoto && (
            <Section title={td("photo_section")}>
              <p className="text-[13px] text-mute-500">{formatDateTime(data.deliveryPhoto.createdAt, locale)}</p>
              <a href={data.deliveryPhoto.url} target="_blank" rel="noreferrer" className="block">
                {/* eslint-disable-next-line @next/next/no-img-element -- private token URL, not optimizable */}
                <img src={data.deliveryPhoto.url} alt={td("photo_section")} className="max-h-64 w-full rounded-xl bg-admin-soft object-contain" />
              </a>
            </Section>
          )}

          <Section title={t("messages", { count: messages.length })}>
            {messages.length === 0 && <p className="text-mute-500">{t("none_yet")}</p>}
            <ul className="space-y-1.5 text-sm">
              {messages.map((m) => (
                <li key={m.id}>
                  <span className="text-mute-500">{formatDateTime(m.created_at, locale)}</span>{" "}
                  <span className="font-bold uppercase">{m.channel}</span>{" "}
                  {m.template} · {m.status}
                </li>
              ))}
            </ul>
          </Section>

          <Section title={t("internal_notes")}>
            {order.internalNotes && <p className="whitespace-pre-wrap text-sm text-mute-600 [overflow-wrap:anywhere]">{order.internalNotes}</p>}
            <div className="flex gap-2">
              <input value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)}
                aria-label={t("add_note_placeholder")} placeholder={t("add_note_placeholder")} className={FIELD} />
              <AdminButton
                disabled={busy || !noteDraft.trim()}
                onClick={async () => {
                  await call("POST", `/api/admin/orders/${order.id}/notes`, { text: noteDraft });
                  setNoteDraft("");
                }}
              >{t("add")}</AdminButton>
            </div>
          </Section>

          <Section title={t("history")}>
            <OrderHistoryList history={data.history ?? []} />
          </Section>

          {delivering && (
            <DeliverSheet
              order={order}
              onClose={() => setDelivering(false)}
              onDelivered={() => { setDelivering(false); void reload(); }}
            />
          )}
        </div>
      )}
    </SidePanel>
  );
}
