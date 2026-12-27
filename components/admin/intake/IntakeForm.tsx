"use client";
import { useState, useEffect, useRef, type ReactNode } from "react";
import { useTranslations, useLocale } from "next-intl";
import type { Product } from "@/types/product";
import type { CartLine, OrderTotals } from "@/types/order";
import type { KnownRecipient } from "@/lib/recipient-history";
import CustomerBlock, { type CustomerSnapshot } from "./CustomerBlock";
import FulfillmentBlock, { type FulfillmentState } from "./FulfillmentBlock";
import ProductPicker from "./ProductPicker";
import CartLines from "./CartLines";
import CartTotals from "./CartTotals";
import PromoField, { type AppliedPromo } from "./PromoField";
import PaymentBlock, { type PaymentState } from "./PaymentBlock";
import TaxExemptToggle from "./TaxExemptToggle";
import { canRememberDate, toOrderFulfillment } from "./FulfillmentBlock";
import DraftsDrawer from "./DraftsDrawer";
import type { DraftPayload } from "@/types/draft";
import type { DefaultExemption, TaxExemptRequest } from "@/types/tax-exempt";
import { isRequestExempt } from "@/lib/tax-exempt";
import { cartSubtotalCents } from "@/lib/cart-helpers";
import { computeDeliveryCentsForAddress, resolveOrderTotals } from "@/lib/totals";
import { useRouter, useSearchParams } from "next/navigation";
import { formatDate, formatDateTime } from "@/lib/format-datetime";
import type { RepeatedOrder } from "@/lib/repeat-order";
import {
  makeInitialFulfillment,
  makeInitialFormState,
  INITIAL_CHANNEL,
  INITIAL_CUSTOMER,
  INITIAL_PAYMENT,
  type Channel,
} from "./intake-initial-state";

function SectionCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-mute-200 bg-white p-5 mb-4">
      <h2 className="font-display text-lg text-ink mb-4">{title}</h2>
      {children}
    </section>
  );
}

export default function IntakeForm({
  products,
  repeat = null,
  repeatMissing = false,
}: {
  products: Product[];
  /** "Repetir orden": the past order's draft, loaded as the form's starting state. */
  repeat?: RepeatedOrder | null;
  /** ?repeat= named an order that does not exist. */
  repeatMissing?: boolean;
}) {
  const t = useTranslations("admin_intake");
  const tx = useTranslations("admin_tax_exempt");
  const locale = useLocale() as "en" | "es";
  const channels: { id: Channel; label: string }[] = [
    { id: "walk-in", label: t("channel_walk_in") },
    { id: "phone", label: t("channel_phone") },
    { id: "whatsapp", label: t("channel_whatsapp") },
    { id: "event", label: t("channel_event") },
  ];
  const [channel, setChannel] = useState<Channel>(repeat?.payload.channel ?? INITIAL_CHANNEL);
  const [customer, setCustomer] = useState<CustomerSnapshot>(() => repeat?.payload.customer ?? { ...INITIAL_CUSTOMER });
  const [fulfillment, setFulfillment] = useState<FulfillmentState>(() => repeat?.payload.fulfillment ?? makeInitialFulfillment());
  const [lines, setLines] = useState<CartLine[]>(() => repeat?.payload.lines ?? []);
  // Shown until the form is reset or a draft replaces it.
  const [repeatInfo, setRepeatInfo] = useState<Omit<RepeatedOrder, "payload"> | null>(() =>
    repeat ? { from: repeat.from, previousCardMessage: repeat.previousCardMessage, dropped: repeat.dropped } : null,
  );
  const [repeatMissingShown, setRepeatMissingShown] = useState(repeatMissing);
  const [override, setOverride] = useState<Partial<OrderTotals>>({});
  const [promo, setPromo] = useState<AppliedPromo | null>(null);
  // Staff's explicit exemption choice for this order; undefined = follow the default.
  const [taxExempt, setTaxExempt] = useState<TaxExemptRequest | undefined>(undefined);
  const router = useRouter();
  const searchParams = useSearchParams();
  const okOrderId = searchParams.get("ok");
  const prefillPhone = searchParams.get("phone");
  const prefillRecipientPhone = searchParams.get("rphone");
  const prefillRecipientName = searchParams.get("rname");
  const [banner, setBanner] = useState<{
    orderId: string;
    channel?: string;
    phone?: string;
    status?: string;
    reason?: string;
  } | null>(null);

  useEffect(() => {
    if (!okOrderId) {
      setBanner(null);
      return;
    }
    setBanner({ orderId: okOrderId });
    fetch(`/api/admin/orders/${encodeURIComponent(okOrderId)}/last-message`)
      .then((r) => (r.ok ? r.json() : null))
      .then((m) => {
        if (!m || !m.found) return;
        setBanner((b) =>
          b
            ? { ...b, channel: m.channel, phone: m.toPhone, status: m.status, reason: m.error }
            : null,
        );
      })
      .catch(() => {});
  }, [okOrderId]);

  useEffect(() => {
    if (prefillPhone) {
      setCustomer((c) => (c.phone ? c : { ...c, phone: prefillPhone }));
    }
    // "New order" from a customer's recipient list: the recipient's phone lookup fills the rest.
    if (prefillRecipientPhone || prefillRecipientName) {
      setFulfillment((f) => ({
        ...f,
        method: f.method === "in-store" ? "delivery" : f.method,
        recipient: {
          name: f.recipient.name || prefillRecipientName || "",
          phone: f.recipient.phone || prefillRecipientPhone || "",
        },
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function retrySend() {
    if (!banner) return;
    await fetch(`/api/admin/orders/${encodeURIComponent(banner.orderId)}/payment-link`, {
      method: "POST",
    });
    // Re-trigger the banner fetch by replacing the URL with the same ok param.
    router.replace(`/${locale}/admin/intake?ok=${encodeURIComponent(banner.orderId)}&r=${Date.now()}`);
  }

  const [giftCardCode, setGiftCardCode] = useState("");
  const [payment, setPayment] = useState<PaymentState>(() => ({ ...INITIAL_PAYMENT }));
  // Remounts PaymentBlock (and its typed deposit text) on reset / draft load.
  const [paymentKey, setPaymentKey] = useState(0);
  // The gift-card field is hidden on account orders; drop any code typed earlier.
  useEffect(() => { if (payment.status === "account" && giftCardCode) setGiftCardCode(""); }, [payment.status, giftCardCode]);
  const [linkedAccount, setLinkedAccount] = useState<{ id: string; name: string } | null>(null);

  // A phone that belongs to a house-account contact preselects "A cuenta",
  // unless staff already chose a paid method or typed a deposit. The id of an
  // auto-selected account is kept so that, if the phone changes to one with no
  // account, the preselect is undone; a manual pick (AccountSearch) is never reverted.
  const autoAccountRef = useRef<string | null>(null);
  const phoneDigits = customer.phone.replace(/\D/g, "");
  useEffect(() => {
    function revertAuto() {
      const autoId = autoAccountRef.current;
      if (!autoId) return;
      autoAccountRef.current = null;
      setPayment((p) => {
        if (p.status === "account" && p.accountId === autoId) {
          setPaymentKey((k) => k + 1);
          return { status: "pending" };
        }
        return p;
      });
    }
    if (phoneDigits.length < 10) { setLinkedAccount(null); revertAuto(); return; }
    let cancelled = false;
    fetch(`/api/admin/accounts/for-phone?phone=${phoneDigits}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { account: null }))
      .then((d: { account: { id: string; name: string } | null }) => {
        if (cancelled) return;
        setLinkedAccount(d.account);
        if (d.account) {
          const acc = d.account;
          setPayment((p) => {
            if (p.status === "pending" && !p.deposit) {
              autoAccountRef.current = acc.id;
              setPaymentKey((k) => k + 1);
              return { status: "account", accountId: acc.id, accountName: acc.name };
            }
            return p;
          });
        } else {
          revertAuto();
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [phoneDigits]);

  // The certificate that applies by default: the house account's when the order
  // is charged to one, else the buyer's (resolved server-side).
  const [exemptInfo, setExemptInfo] = useState<{ default: DefaultExemption | null; expired: boolean }>({ default: null, expired: false });
  const exemptAccountId = payment.status === "account" ? payment.accountId : "";
  // Same phone the server resolves the order with (app/api/admin/orders): the
  // buyer's when it has 10+ digits, else the recipient's (who picks up).
  const recipientDigits = fulfillment.method === "in-store" ? "" : fulfillment.recipient.phone.replace(/\D/g, "");
  const exemptPhone = phoneDigits.length >= 10 ? phoneDigits : recipientDigits;
  useEffect(() => {
    if (exemptPhone.length < 10 && !exemptAccountId) { setExemptInfo({ default: null, expired: false }); return; }
    let cancelled = false;
    const qs = new URLSearchParams({ phone: exemptPhone, accountId: exemptAccountId });
    fetch(`/api/admin/tax-exempt/default?${qs}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { default?: DefaultExemption | null; expired?: boolean } | null) => {
        if (!cancelled) setExemptInfo({ default: d?.default ?? null, expired: !!d?.expired });
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [exemptPhone, exemptAccountId]);
  const exemptOn = isRequestExempt(exemptInfo.default, taxExempt);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [draftsOpen, setDraftsOpen] = useState(false);
  const [draftSaveState, setDraftSaveState] = useState<"idle" | "saved" | "error">("idle");
  const draftGenRef = useRef(0);

  function addLine(line: CartLine) {
    setLines((prev) => {
      if (line.kind === "catalog") {
        const idx = prev.findIndex(
          (l) => l.kind === "catalog" && l.productId === line.productId && l.variantId === line.variantId,
        );
        if (idx >= 0) {
          const next = [...prev];
          const cur = next[idx];
          next[idx] = { ...cur, qty: cur.qty + 1 } as CartLine;
          return next;
        }
      }
      return [...prev, line];
    });
  }

  // The applied discount rides in `override.discountCents` so it flows through
  // CartTotals and the draft; `promo` holds the code for the submit body.
  function applyPromo(p: AppliedPromo) {
    setPromo(p);
    setOverride((o) => ({ ...o, discountCents: p.discountCents }));
  }
  function clearPromo() {
    setPromo(null);
    setOverride((o) => {
      const next = { ...o };
      delete next.discountCents;
      return next;
    });
  }

  // A past recipient picked from the buyer's history: address the order to them
  // (and to their last delivery address, when there is one).
  function pickRecipient(r: KnownRecipient) {
    setFulfillment((f) => ({
      ...f,
      method: r.lastAddress ? "delivery" : f.method === "in-store" ? "delivery" : f.method,
      recipient: { name: r.name, phone: r.phone },
      address: r.lastAddress ? { ...r.lastAddress } : f.address,
    }));
  }

  function resetForm() {
    const init = makeInitialFormState();
    setRepeatInfo(null);
    setRepeatMissingShown(false);
    setChannel(init.channel);
    setCustomer(init.customer);
    setFulfillment(init.fulfillment);
    setLines(init.lines);
    setOverride(init.override);
    setPromo(null);
    setTaxExempt(undefined);
    setGiftCardCode(init.giftCardCode);
    setPayment(init.payment);
    setPaymentKey((k) => k + 1);
    setDraftId(null);
    draftGenRef.current++;
    setDraftSaveState("idle");
  }

  function currentPayload(): DraftPayload {
    return { version: 1, channel, customer, fulfillment, lines, override, giftCardCode, promoCode: promo?.code ?? "", payment, taxExempt };
  }

  function draftLabel(): string {
    return customer.name.trim() || fulfillment.recipient.name.trim() || "";
  }

  function draftItemCount(): number {
    return lines.reduce((n, l) => n + l.qty, 0);
  }

  function draftTotalCents(): number {
    if (typeof override.totalCents === "number") return override.totalCents;
    return lines.reduce((sum, l) => {
      if (l.kind === "custom") return sum + l.priceCents * l.qty;
      const p = products.find((pr) => pr.id === l.productId);
      const v = p?.variants.find((vr) => vr.id === l.variantId) ?? p?.variants[0];
      return sum + (v?.priceCents ?? 0) * l.qty;
    }, 0);
  }

  // Enabled once there is ANY meaningful content: buyer name/phone, a recipient, or a line.
  const canSaveDraft =
    customer.name.trim().length > 0 ||
    customer.phone.trim().length > 0 ||
    fulfillment.recipient.name.trim().length > 0 ||
    lines.length > 0;

  async function onSaveDraft() {
    if (!canSaveDraft) return;
    const gen = draftGenRef.current;
    setSavingDraft(true);
    setDraftSaveState("idle");
    try {
      const body = {
        payload: currentPayload(),
        label: draftLabel(),
        itemCount: draftItemCount(),
        totalCents: draftTotalCents(),
      };
      const headers = { "Content-Type": "application/json" };
      let res = await fetch(
        draftId ? `/api/admin/orders/drafts/${encodeURIComponent(draftId)}` : "/api/admin/orders/drafts",
        { method: draftId ? "PUT" : "POST", headers, body: JSON.stringify(body) },
      );
      // The backing draft was deleted elsewhere — recover by creating a fresh one.
      if (draftId && res.status === 404) {
        if (draftGenRef.current !== gen) return;
        setDraftId(null);
        res = await fetch("/api/admin/orders/drafts", { method: "POST", headers, body: JSON.stringify(body) });
      }
      if (draftGenRef.current !== gen) return; // superseded by resume/reset while in flight
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (draftGenRef.current !== gen) return;
        if (data?.id) setDraftId(data.id);
        else if (data?.draft?.id) setDraftId(data.draft.id);
        setDraftSaveState("saved");
      } else {
        setDraftSaveState("error");
      }
    } catch {
      if (draftGenRef.current === gen) setDraftSaveState("error");
    } finally {
      setSavingDraft(false);
    }
  }

  function onResumeDraft(payload: DraftPayload, id: string) {
    draftGenRef.current++;
    setRepeatInfo(null);
    setDraftSaveState("idle");
    setChannel(payload.channel ?? "walk-in");
    setCustomer(payload.customer ?? { ...INITIAL_CUSTOMER });
    setFulfillment(payload.fulfillment ?? makeInitialFulfillment());
    setLines(payload.lines ?? []);
    setOverride(payload.override ?? {});
    setPromo(
      payload.promoCode
        ? { code: payload.promoCode, discountCents: payload.override?.discountCents ?? 0 }
        : null,
    );
    setTaxExempt(payload.taxExempt);
    setGiftCardCode(payload.giftCardCode ?? "");
    setPayment(payload.payment ?? { ...INITIAL_PAYMENT });
    setPaymentKey((k) => k + 1);
    setDraftId(id);
    setDraftsOpen(false);
  }

  async function onSubmit() {
    setError(null);
    if (payment.status === "pending" && payment.deposit && payment.deposit.amountCents >= liveTotalCents) {
      setError(t("deposit_too_big"));
      return;
    }
    if (exemptOn && !exemptInfo.default && !taxExempt?.cert?.trim()) {
      setError(tx("cert_required"));
      return;
    }
    setSubmitting(true);
    try {
      const body = {
        source: channel,
        customer: {
          phone: customer.phone,
          name: customer.name,
          email: customer.email || undefined,
          messagingChannel: customer.messagingChannel,
          // The customer's language, not the panel's: it drives every automatic message.
          locale: customer.locale ?? "en",
          buyerAddress: customer.buyerAddress,
        },
        fulfillment: toOrderFulfillment(fulfillment),
        funeral: fulfillment.funeral || undefined,
        rememberDate: canRememberDate(fulfillment) ? fulfillment.rememberDate ?? undefined : undefined,
        lines,
        totalsOverride: override,
        giftCardCode: payment.status === "account" ? undefined : (giftCardCode || undefined),
        promoCode: promo?.code || undefined,
        payment,
        ...(taxExempt ? { taxExempt } : {}),
      };
      const res = await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(JSON.stringify(data.errors ?? data.error ?? "unknown"));
        return;
      }
      const { orderId } = await res.json();
      router.replace(`/${locale}/admin/intake?ok=${encodeURIComponent(orderId)}`);
      if (draftId) {
        fetch(`/api/admin/orders/drafts/${encodeURIComponent(draftId)}`, { method: "DELETE" }).catch(() => {});
      }
      resetForm();
    } finally {
      setSubmitting(false);
    }
  }

  // Price context for the promo, resolved the same way the server does: a manual
  // subtotal/delivery override wins, else the live cart + address.
  const promoSubtotalCents = override.subtotalCents ?? cartSubtotalCents(lines, products);
  const promoDeliveryCents =
    override.deliveryCents ??
    (fulfillment.method === "delivery"
      ? computeDeliveryCentsForAddress({ zip: fulfillment.address.zip, city: fulfillment.address.city }) ?? 0
      : 0);

  // Live order total, resolved like the server does — feeds the deposit's
  // "balance due" hint.
  const liveTotalCents = resolveOrderTotals({
    lines,
    products,
    fulfillmentMethod: fulfillment.method,
    address: fulfillment.method === "delivery" ? fulfillment.address : undefined,
    override,
    taxExempt: exemptOn,
  }).totalCents;

  return (
    <main className="max-w-[1180px] mx-auto p-6">
      <p className="text-mute-500 text-sm mb-2">{t("page_subtitle")}</p>
      <h1 className="font-display text-3xl text-ink mb-6">{t("title_new")}</h1>

      {repeatInfo && (
        <div role="status" className="mb-4 rounded-2xl border border-mute-200 bg-white px-5 py-3 text-sm">
          <p className="font-medium">
            {t("repeat_banner", {
              number: repeatInfo.from.orderNumber ? `#${repeatInfo.from.orderNumber}` : repeatInfo.from.id,
              date: formatDate(repeatInfo.from.createdAt, locale),
            })}
          </p>
          <p className="mt-0.5 text-mute-500">{t("repeat_banner_hint")}</p>
          {repeatInfo.dropped.length > 0 && (
            <p className="mt-2 text-rouge">
              {t("repeat_dropped", { items: repeatInfo.dropped.map((d) => d[locale]).join(", ") })}
            </p>
          )}
        </div>
      )}
      {repeatMissingShown && (
        <div role="status" className="mb-4 rounded-2xl border border-mute-200 bg-white px-5 py-3 text-sm text-rouge">
          {t("repeat_missing")}
        </div>
      )}

      {banner && (
        <div className="mb-4 px-5 py-3 rounded-2xl bg-white border border-mute-200 flex items-center justify-between gap-3 text-sm">
          <div>
            <span className="font-medium">{t("banner_saved", { orderId: banner.orderId })}</span>
            {banner.channel && banner.status === "sent" && (
              <span className="text-mute-600">
                {" · "}
                {t("banner_message_sent", {
                  channel: banner.channel.toUpperCase(),
                  phone: banner.phone ?? "",
                })}
              </span>
            )}
            {banner.status === "skipped" && (
              <span className="text-mute-600">
                {" · "}
                {t("banner_message_skipped", {
                  channel: (banner.channel ?? "").toUpperCase(),
                  reason: banner.reason ?? "",
                })}
              </span>
            )}
            {banner.status === "failed" && (
              <span className="text-error">
                {" · "}
                {t("banner_message_failed", {
                  channel: (banner.channel ?? "").toUpperCase(),
                  phone: banner.phone ?? "",
                })}
              </span>
            )}
          </div>
          <div className="flex gap-2">
            {banner.status === "failed" && (
              <button
                type="button"
                onClick={retrySend}
                className="px-3 py-1.5 rounded-full bg-ink text-bone text-xs"
              >
                {t("banner_retry")}
              </button>
            )}
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="px-3 py-1.5 rounded-full border border-mute-200 text-mute-600 text-xs"
            >
              {t("banner_dismiss")}
            </button>
          </div>
        </div>
      )}

      <div className="bg-white rounded-bento shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-7 py-5 border-b border-mute-100">
          <div className="flex gap-1.5">
            {channels.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setChannel(c.id)}
                className={`px-3.5 py-1.5 rounded-full text-sm transition ${
                  channel === c.id
                    ? "bg-ink text-bone"
                    : "bg-mute-100 text-mute-600 hover:bg-mute-200"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDraftsOpen(true)}
              className="px-3.5 py-1.5 rounded-full border border-mute-200 text-sm text-mute-600 hover:bg-ink/5"
            >
              {t("drafts_button")}
            </button>
            <div className="text-mute-400 text-xs tabular-nums" suppressHydrationWarning>
              {formatDateTime(new Date().toISOString(), locale)}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 p-5 bg-bone">
          <div>
            <SectionCard title={t("section_customer")}>
              <CustomerBlock
                value={customer}
                onChange={setCustomer}
                onApplyAddress={(addr) => setFulfillment((f) => ({ ...f, address: addr, method: "delivery" }))}
                onPickRecipient={pickRecipient}
              />
            </SectionCard>
            <SectionCard title={t("section_fulfillment")}>
              <FulfillmentBlock
                value={fulfillment}
                onChange={setFulfillment}
                previousCardMessage={repeatInfo?.previousCardMessage}
                messageLocale={customer.locale}
              />
            </SectionCard>
          </div>
          <div>
            <SectionCard title={t("section_products")}>
              <ProductPicker products={products} onAdd={addLine} />
              <div className="mt-4"><CartLines lines={lines} onChangeLines={setLines} /></div>
            </SectionCard>
            <SectionCard title={t("section_payment")}>
              <TaxExemptToggle fallback={exemptInfo.default} expired={exemptInfo.expired} value={taxExempt} onChange={setTaxExempt} />
              <CartTotals
                lines={lines}
                fulfillmentMethod={fulfillment.method}
                deliveryZip={fulfillment.address.zip}
                deliveryCity={fulfillment.address.city}
                override={override}
                onOverride={setOverride}
                taxExempt={exemptOn}
              />
              <div className="mt-4">
                <PromoField
                  subtotalCents={promoSubtotalCents}
                  deliveryCents={promoDeliveryCents}
                  locale={locale}
                  phone={customer.phone || undefined}
                  email={customer.email || undefined}
                  applied={promo}
                  onApply={applyPromo}
                  onClear={clearPromo}
                />
              </div>
              <div className="mt-4"><PaymentBlock key={paymentKey} value={payment} onChange={setPayment} totalCents={liveTotalCents} /></div>
              {linkedAccount && <p className="mt-2 text-xs text-mute-600">{t("account_chip", { name: linkedAccount.name })}</p>}
              {payment.status !== "account" && (
                <label className="block mt-4">
                  <span className="mb-1 block text-xs font-semibold">{t("gift_card_label")}</span>
                  <input value={giftCardCode} onChange={(e) => setGiftCardCode(e.target.value)} placeholder="DIVA-XXXX-XXXX" className="w-full rounded-lg border border-ink/20 px-3 py-2 font-mono" />
                </label>
              )}
            </SectionCard>
          </div>
        </div>

        <div className="px-7 py-4 border-t border-mute-100 bg-white">
          <div className="flex items-center justify-between">
            <button type="button" onClick={resetForm} className="px-5 py-3 rounded-full border border-mute-200 text-mute-600">
              {t("action_discard")}
            </button>
            <div className="flex items-center gap-3">
              {draftSaveState === "saved" && <span className="text-xs text-mute-500">{t("draft_saved")}</span>}
              {draftSaveState === "error" && <span className="text-xs text-error">{t("draft_save_failed")}</span>}
              <button
                type="button"
                onClick={onSaveDraft}
                disabled={savingDraft || !canSaveDraft}
                className="px-5 py-3 rounded-full border border-ink/30 text-ink disabled:opacity-40"
              >
                {savingDraft ? t("action_saving_draft") : t("action_save_draft")}
              </button>
              <button
                type="button"
                disabled={submitting || lines.length === 0 || (payment.status === "account" && !payment.accountId) || (fulfillment.method !== "pickup" && (customer.name.length === 0 || customer.phone.replace(/\D/g, "").length < 10))}
                onClick={onSubmit}
                className="px-7 py-3.5 rounded-full bg-ink text-bone font-display disabled:opacity-40"
              >
                {submitting ? t("action_saving") : t("action_save")}
              </button>
            </div>
          </div>
          {error && <p className="text-error text-sm mt-2 break-all">{error}</p>}
        </div>
      </div>

      {draftsOpen && (
        <DraftsDrawer
          locale={locale}
          onResume={onResumeDraft}
          onClose={() => setDraftsOpen(false)}
          onDeleted={(id) => {
            if (id === draftId) {
              setDraftId(null);
              setDraftSaveState("idle");
            }
          }}
        />
      )}
    </main>
  );
}
