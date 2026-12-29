// components/checkout/CheckoutShell.tsx
"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { CaretDown } from "@phosphor-icons/react/dist/ssr";
import type { Stripe as StripeJs, StripeElements } from "@stripe/stripe-js";
import { Button } from "@/components/ui/Button";
import { ContactStep } from "@/components/checkout/ContactStep";
import { DeliveryStep } from "@/components/checkout/DeliveryStep";
import { StripePaymentStep } from "@/components/checkout/StripePaymentStep";
import GiftCardField from "@/components/checkout/GiftCardField";
import { PromoCodeField, type AppliedPromo } from "@/components/checkout/PromoCodeField";
import { LoyaltyRewardField, type AppliedLoyaltyReward, type LoyaltyStatus, type VerifiedLoyalty } from "@/components/checkout/LoyaltyRewardField";
import { rewardDiscountCents } from "@/lib/loyalty-rewards";
import { TipField } from "@/components/checkout/TipField";
import { FormShell } from "@/components/ui/form/shell/FormShell";
import { OrderSummaryPanel } from "@/components/checkout/OrderSummaryPanel";
import { FormSubmit } from "@/components/ui/form/FormSubmit";
import { useCartStore, type CartLine } from "@/lib/cart-store";
import { useUIStore } from "@/lib/ui-store";
import { checkoutSchema, type CheckoutInput } from "@/schemas/checkout";
import { resolveCartLines, cartSubtotalCents } from "@/lib/cart-helpers";
import { computeOrderTotals, computeDeliveryCentsForZip } from "@/lib/totals";
import { usePricedProducts } from "@/components/catalog/PricedCatalog";
import type { Locale } from "@/types/locale";
import type { Address } from "@/types/address";
import { SPRING } from "@/lib/motion";
import {
  trackBeginCheckout,
  trackAddShippingInfo,
  trackAddPaymentInfo,
  trackRecipientInfoCompleted,
} from "@/lib/analytics";
import { resolvedLineToAnalyticsItem } from "@/lib/analytics-types";

type StepKey = "contact" | "delivery" | "payment";

type IntentState =
  | { status: "idle" }
  | { status: "creating" }
  | { status: "ready"; clientSecret: string; orderId: string; amountCents: number }
  | { status: "error"; message: string };

/** Survives a reload so a returning buyer continues the same order. */
const CHECKOUT_ORDER_KEY = "dv_checkout_order";

async function createIntent(payload: {
  locale: Locale;
  lines: CartLine[];
  form: CheckoutInput;
  giftCardCode?: string;
  promoCode?: string;
  loyaltyRewardId?: string;
  loyaltyProof?: string;
  tipCents?: number;
  orderId?: string;
}): Promise<{ clientSecret: string; orderId: string } | { paid: true; orderId: string } | { error: string }> {
  const res = await fetch("/api/checkout/intent", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const code = data?.errors?.formErrors?.[0] ?? "unknown_error";
    return { error: code };
  }
  if (data.paid) {
    return { paid: true, orderId: data.orderId };
  }
  return { clientSecret: data.clientSecret, orderId: data.orderId };
}

// Map of error codes the API can return → i18n key suffix under `checkout.errors`.
// Anything not in this set falls back to `unknown_error`.
const KNOWN_ERROR_CODES = new Set([
  "cart_empty",
  "zip_not_in_zone",
  "payment_init_failed",
  "unknown_error",
]);

// The server refuses the applied reward (spent, or the proof expired). The buyer
// sees the same message for all of them and the reward is removed.
const LOYALTY_ERROR_CODES = new Set([
  "loyalty_reward_unavailable",
  "loyalty_proof_invalid",
  "loyalty_with_promo",
]);

function errorKey(code: string): string {
  if (LOYALTY_ERROR_CODES.has(code)) return "loyalty_unavailable";
  return KNOWN_ERROR_CODES.has(code) ? `errors.${code}` : "errors.unknown_error";
}

export function CheckoutShell({ locale }: { locale: Locale }) {
  const products = usePricedProducts();
  const t = useTranslations("checkout");
  const router = useRouter();
  const reduce = useReducedMotion();
  const lines = useCartStore((s) => s.lines);
  const clear = useCartStore((s) => s.clear);
  const cartCardMessage = useCartStore((s) => s.cardMessage);
  const closeDrawer = useUIStore((s) => s.closeDrawer);

  const resolved = useMemo(() => resolveCartLines(lines, products), [lines, products]);
  const subtotal = useMemo(() => cartSubtotalCents(lines, products), [lines, products]);

  useEffect(() => {
    if (resolved.length === 0) return;
    trackBeginCheckout(resolved.map(resolvedLineToAnalyticsItem));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const form = useForm<CheckoutInput>({
    resolver: zodResolver(checkoutSchema),
    mode: "onBlur",
    defaultValues: {
      contact: { name: "", email: "", phone: "" },
      smsConsent: false,
      smsMarketingConsent: false,
      delivery: {
        method: "delivery",
        recipient: { name: "", phone: "" },
        address: { street1: "", street2: "", city: "", state: "NY", zip: "", country: "US" },
        window: { date: "", slot: "midday" },
        cardMessage: cartCardMessage,
      },
    },
  });

  const [open, setOpen] = useState<StepKey>("contact");
  const [submitting, setSubmitting] = useState(false);
  const [topError, setTopError] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [intent, setIntent] = useState<IntentState>({ status: "idle" });
  const [giftCard, setGiftCard] = useState<{ code: string; appliedCents: number } | null>(null);
  const [promo, setPromo] = useState<AppliedPromo | null>(null);
  const [loyalty, setLoyalty] = useState<AppliedLoyaltyReward | null>(null);
  const [loyaltyStatus, setLoyaltyStatus] = useState<LoyaltyStatus>("unavailable");
  const [loyaltyNotice, setLoyaltyNotice] = useState<string | null>(null);
  // The SMS proof, kept here because the field unmounts when its step collapses.
  const [verifiedLoyalty, setVerifiedLoyalty] = useState<VerifiedLoyalty | null>(null);
  // Bumped when a reward is applied so the promo field empties itself.
  const [promoClearSignal, setPromoClearSignal] = useState(0);
  const [tipCents, setTipCents] = useState(0);
  const stripeRef = useRef<{ stripe: StripeJs; elements: StripeElements } | null>(null);
  // Whether a PaymentIntent exists yet (i.e. the buyer reached step 3) and the
  // price the live one was created for. Held in refs so the sync effect below
  // never lists `intent` as a dependency: doing so made the effect re-run the
  // instant it called setIntent({status:"creating"}), and the re-run's cleanup
  // cancelled the request it had just fired. The result was discarded, the state
  // stayed "creating" forever, and the card form never came back — so the buyer
  // could not pay while an orphan PaymentIntent sat in Stripe untouched.
  const hasIntentRef = useRef(false);
  const syncedKeyRef = useRef<string | null>(null);
  // Numbers each intent request. Only the newest may report back, so a slow
  // response cannot put an out-of-date order in front of the buyer.
  const intentRunRef = useRef(0);
  // The order this checkout opened. Echoed back on every re-price so the server
  // updates that row instead of writing another pending order per change, and
  // kept in sessionStorage so a reload continues the same order rather than
  // starting a second one. The server re-checks it (still unpaid, same buyer)
  // before honouring it, so a stale value simply starts a fresh order.
  const orderIdRef = useRef<string | null>(null);
  useEffect(() => {
    try {
      orderIdRef.current = sessionStorage.getItem(CHECKOUT_ORDER_KEY);
    } catch {
      // Private mode or blocked storage: fall back to one order per page load.
    }
  }, []);
  const rememberOrder = useCallback((id: string) => {
    orderIdRef.current = id;
    try { sessionStorage.setItem(CHECKOUT_ORDER_KEY, id); } catch { /* see above */ }
  }, []);
  const forgetOrder = useCallback(() => {
    orderIdRef.current = null;
    try { sessionStorage.removeItem(CHECKOUT_ORDER_KEY); } catch { /* see above */ }
  }, []);

  const handleStripeReady = useCallback((stripe: StripeJs, elements: StripeElements) => {
    stripeRef.current = { stripe, elements };
  }, []);

  // A shopper who came through a funeral home's link: the checkout starts out
  // delivering there. What they type always wins.
  const [referred, setReferred] = useState(false);
  const typedPlaceRef = useRef<string | undefined>(undefined);
  const prefillRef = useRef<{ street1: string; phone: string } | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/referral", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { home?: { name: string; phone: string | null; address: Address } | null } | null) => {
        const home = d?.home;
        if (cancelled || !home) return;
        setReferred(true);
        // Read now, not when the request left: they may have typed or chosen pickup since.
        if (form.getValues("delivery.method") !== "delivery") return;
        const typed = [
          form.getValues("delivery.address.street1"),
          form.getValues("delivery.address.placeName"),
          form.getValues("delivery.recipient.phone"),
        ];
        if (typed.some((v) => v?.trim())) return;
        const { street1, street2, city, state, zip } = home.address;
        form.setValue("delivery.address.placeName", home.name);
        form.setValue("delivery.address.street1", street1);
        form.setValue("delivery.address.street2", street2 ?? "");
        form.setValue("delivery.address.city", city);
        form.setValue("delivery.address.state", state);
        form.setValue("delivery.address.zip", zip);
        if (home.phone) {
          form.setValue("delivery.recipient.phone", home.phone);
          prefillRef.current = { street1, phone: home.phone };
        }
        // «Continue» may already have complained about the empty fields.
        form.clearErrors(["delivery.address", "delivery.recipient.phone"]);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [form]);

  const method = form.watch("delivery.method");
  const zipValue = form.watch("delivery.address.zip");
  // The funeral home's phone must not receive the pickup texts. It comes back
  // with delivery, if nothing was typed over what was prefilled.
  const phoneTakenOutRef = useRef(false);
  useEffect(() => {
    const prefill = prefillRef.current;
    if (!prefill) return;
    const phone = form.getValues("delivery.recipient.phone");
    if (method === "pickup") {
      if (phone !== prefill.phone) return;
      form.setValue("delivery.recipient.phone", "");
      phoneTakenOutRef.current = true;
    } else if (phoneTakenOutRef.current) {
      phoneTakenOutRef.current = false;
      if (phone || form.getValues("delivery.address.street1") !== prefill.street1) return;
      form.setValue("delivery.recipient.phone", prefill.phone);
      form.clearErrors("delivery.recipient.phone");
    }
  }, [method, form]);
  const isPickup = method === "pickup";
  const zipFee = isPickup ? 0 : computeDeliveryCentsForZip(zipValue ?? "");
  const deliveryPending = !isPickup && zipFee === null;
  const deliveryCents = isPickup ? 0 : (zipFee ?? 0);
  // The server revalidates the code and recomputes the discount on every intent,
  // so this is a preview for the buyer, never the price of record.
  const discountCents =
    promo?.discountCents ?? (loyalty ? rewardDiscountCents(subtotal, loyalty.percent) : 0);
  const totals = useMemo(
    () => computeOrderTotals(subtotal, deliveryCents, discountCents, tipCents),
    [subtotal, deliveryCents, discountCents, tipCents],
  );
  const payableCents = Math.max(0, totals.totalCents - (giftCard?.appliedCents ?? 0));
  // A promo and a reward can discount the same amount, and the order still has
  // to record which one was spent.
  const repriceKey = `${payableCents}|${promo?.code ?? ""}|${loyalty?.id ?? ""}`;

  const phone = form.watch("contact.phone") ?? "";
  const lastPhoneRef = useRef(phone);
  useEffect(() => {
    if (lastPhoneRef.current === phone) return;
    lastPhoneRef.current = phone;
    // The proof and any refusal belong to the number they were issued for.
    setVerifiedLoyalty(null);
    setLoyaltyNotice(null);
  }, [phone]);

  // Keep the PaymentIntent in step with the amount actually being charged: tip,
  // promo, gift card and delivery zone can all change it after step 3. Transition
  // to "creating" first so <StripePaymentStep> unmounts and the buyer can't
  // submit against a stale clientSecret while the new one is in flight.
  //
  // Compares payableCents (net of the gift card) rather than the order total, so
  // applying a gift card here re-prices the intent instead of leaving one that
  // silently charges the full amount.
  // Everything the request needs, refreshed after each render but never a
  // dependency of the effect below. Declared first so it is up to date before
  // that effect runs. A dependency that changes identity every render (a store
  // callback, a router object) would re-run the effect and cancel the request it
  // had just fired — the exact failure this section replaced.
  const latestRef = useRef({ locale, lines, form, giftCard, promo, loyalty, tipCents, clear, closeDrawer, router });
  useEffect(() => {
    latestRef.current = { locale, lines, form, giftCard, promo, loyalty, tipCents, clear, closeDrawer, router };
  });

  useEffect(() => {
    if (!hasIntentRef.current) return;
    if (totals.totalCents <= 0) return;
    if (syncedKeyRef.current === repriceKey) return;
    syncedKeyRef.current = repriceKey;
    let cancelled = false;
    const run = ++intentRunRef.current;
    setIntent({ status: "creating" });
    (async () => {
      const l = latestRef.current;
      const r = await createIntent({
        locale: l.locale,
        lines: l.lines,
        form: l.form.getValues(),
        giftCardCode: l.giftCard?.code,
        promoCode: l.promo?.code,
        loyaltyRewardId: l.loyalty?.id,
        loyaltyProof: l.loyalty?.proof,
        tipCents: l.tipCents,
        orderId: orderIdRef.current ?? undefined,
      });
      if (cancelled || run !== intentRunRef.current) return;
      if ("error" in r) {
        if (LOYALTY_ERROR_CODES.has(r.error)) dropRefusedReward(r.error, l.loyalty?.id);
        // Unpin the price so a later change retries instead of being skipped.
        syncedKeyRef.current = null;
        setIntent({ status: "error", message: r.error });
      } else if ("paid" in r && r.paid) {
        forgetOrder();
        l.clear();
        l.closeDrawer();
        l.router.push(`/${l.locale}/order/${r.orderId}/confirmation`);
      } else if ("clientSecret" in r) {
        rememberOrder(r.orderId);
        setIntent({
          status: "ready",
          clientSecret: r.clientSecret,
          orderId: r.orderId,
          amountCents: payableCents,
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [repriceKey, totals.totalCents]);

  // The server refused the reward: remove it and say why. Removing it changes
  // the re-price key, which re-prices the intent without the reward. A spent
  // reward leaves the proof good for the others; any other refusal means the
  // proof itself is no use and the buyer goes back to the code flow.
  function dropRefusedReward(code: string, rewardId: string | undefined) {
    setLoyalty(null);
    setLoyaltyNotice(t("loyalty_unavailable"));
    setVerifiedLoyalty((v) =>
      v && code === "loyalty_reward_unavailable"
        ? { ...v, rewards: v.rewards.filter((r) => r.id !== rewardId) }
        : null,
    );
  }

  function applyReward(r: AppliedLoyaltyReward) {
    setLoyaltyNotice(null);
    setPromo(null);
    setPromoClearSignal((n) => n + 1);
    setLoyalty(r);
  }

  function applyPromo(p: AppliedPromo) {
    setLoyaltyNotice(null);
    setLoyalty(null);
    setPromo(p);
  }

  function handleLoyaltyStatus(s: LoyaltyStatus) {
    setLoyaltyStatus(s);
    // The box only exists for buyers without a card; never keep a stale tick.
    if (s !== "no_card") form.setValue("joinLoyaltyCard", false);
  }

  async function nextFrom(step: StepKey) {
    const fields: Record<StepKey, string[]> = {
      contact: ["contact.name", "contact.email", "contact.phone"],
      delivery: isPickup
        ? [
            "delivery.method",
            "delivery.recipient.name",
            "delivery.recipient.phone",
            "delivery.window.date",
            "delivery.window.slot",
            "delivery.cardMessage",
          ]
        : [
            "delivery.method",
            "delivery.recipient.name",
            "delivery.recipient.phone",
            "delivery.address.placeName",
            "delivery.address.street1",
            "delivery.address.city",
            "delivery.address.state",
            "delivery.address.zip",
            "delivery.window.date",
            "delivery.window.slot",
            "delivery.cardMessage",
          ],
      payment: [],
    };
    const valid = await form.trigger(fields[step] as never);
    if (!valid) {
      // The payment header can land here from another step; show the errors.
      if (step === "delivery") setOpen("delivery");
      return;
    }

    if (step === "delivery") {
      // Step 1 can be edited after it was validated, and the intent carries it.
      if (!(await form.trigger(fields.contact as never))) {
        setOpen("contact");
        return;
      }
      const items = resolved.map(resolvedLineToAnalyticsItem);
      trackAddShippingInfo("standard", items);
      const cardMessage = form.getValues("delivery.cardMessage") ?? "";
      trackRecipientInfoCompleted(cardMessage.trim().length > 0);
      trackAddPaymentInfo("card", items);

      // Create the PaymentIntent before showing step 3. Pin the price now so the
      // sync effect doesn't fire a duplicate request while this one is in flight;
      // it stays disabled until hasIntentRef flips on success below.
      setIntent({ status: "creating" });
      syncedKeyRef.current = repriceKey;
      const run = ++intentRunRef.current;
      const r = await createIntent({ locale, lines, form: form.getValues(), giftCardCode: giftCard?.code, promoCode: promo?.code, loyaltyRewardId: loyalty?.id, loyaltyProof: loyalty?.proof, tipCents, orderId: orderIdRef.current ?? undefined });
      if (run !== intentRunRef.current) return;
      if ("error" in r) {
        syncedKeyRef.current = null;
        setIntent({ status: "error", message: r.error });
        if (LOYALTY_ERROR_CODES.has(r.error)) dropRefusedReward(r.error, loyalty?.id);
        // Step 3 shows the intent error, so take a buyer already past it there.
        else if (hasIntentRef.current) setOpen("payment");
        else setTopError(t(errorKey(r.error)));
        return;
      }
      if ("paid" in r && r.paid) {
        forgetOrder();
        clear();
        closeDrawer();
        router.push(`/${locale}/order/${r.orderId}/confirmation`);
        return;
      }
      if ("clientSecret" in r) {
        hasIntentRef.current = true;
        rememberOrder(r.orderId);
        setIntent({
          status: "ready",
          clientSecret: r.clientSecret,
          orderId: r.orderId,
          amountCents: payableCents,
        });
      }
    }
    setOpen(step === "contact" ? "delivery" : "payment");
  }

  // Once an intent exists the header re-sends the order like "Continue" does:
  // anything edited in steps 1 and 2 has to reach the order before paying.
  function openPayment() {
    if (open === "payment" || intent.status === "creating") return;
    if (hasIntentRef.current) void nextFrom("delivery");
    else setOpen("payment");
  }

  async function onSubmit() {
    // Enter in an earlier step submits the form too; only step 3 can pay.
    if (open !== "payment") return;
    setTopError(null);
    setPaymentError(null);
    if (lines.length === 0) {
      setTopError(t("errors.cart_empty"));
      return;
    }
    if (intent.status !== "ready") {
      setTopError(t("errors.unknown_error"));
      return;
    }
    if (!stripeRef.current) {
      setTopError(t("errors.unknown_error"));
      return;
    }

    setSubmitting(true);
    const { stripe, elements } = stripeRef.current;
    const result = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: `${window.location.origin}/${locale}/order/${intent.orderId}/confirmation`,
      },
      redirect: "if_required",
    });

    if (result.error) {
      setSubmitting(false);
      setPaymentError(result.error.message ?? t("errors.unknown_error"));
      return;
    }

    // Success without redirect: navigate manually. Drop the stored order so the
    // buyer's next visit starts a new one rather than trying to reuse this.
    forgetOrder();
    clear();
    closeDrawer();
    router.push(`/${locale}/order/${intent.orderId}/confirmation`);
  }

  // Each section renders it, and only the open section is mounted.
  const loyaltyNoticeEl = loyaltyNotice && (
    <p role="alert" className="font-mono text-[11px] text-error">{loyaltyNotice}</p>
  );

  const leftPanel = (
    <OrderSummaryPanel
      items={resolved.map((r) => ({
        id: `${r.line.productId}-${r.line.variantId}`,
        name: r.product.title[locale],
        image: r.product.images[0].src,
        price: r.variant.priceCents,
        qty: r.line.qty,
      }))}
      subtotal={totals.subtotalCents}
      delivery={totals.deliveryCents}
      discount={totals.discountCents}
      tip={totals.tipCents}
      total={payableCents}
      deliveryPending={deliveryPending}
      isPickup={isPickup}
      locale={locale}
      eyebrow={t("summary")}
    />
  );

  return (
    <FormShell left={leftPanel}>
      <form onSubmit={(e) => { e.preventDefault(); onSubmit(); }} className="space-y-3">
        <Section
          title={`1. ${t("step_contact")}`}
          isOpen={open === "contact"}
          onHeaderClick={() => setOpen("contact")}
          reduce={!!reduce}
        >
          <ContactStep form={form} showJoinCard={loyaltyStatus === "no_card"} />
          <LoyaltyRewardField
            phone={phone}
            locale={locale}
            applied={loyalty}
            onApply={applyReward}
            onClear={() => setLoyalty(null)}
            onStatus={handleLoyaltyStatus}
            verified={verifiedLoyalty}
            onVerified={setVerifiedLoyalty}
          />
          {loyaltyNoticeEl}
          <div className="pt-4">
            <Button type="button" variant="primary" size="md" onClick={() => nextFrom("contact")}>
              {t("continue")}
            </Button>
          </div>
        </Section>

        <Section
          title={`2. ${t("step_delivery")}`}
          isOpen={open === "delivery"}
          onHeaderClick={() => setOpen("delivery")}
          reduce={!!reduce}
        >
          <DeliveryStep form={form} referred={referred} typedPlaceRef={typedPlaceRef} />
          {loyaltyNoticeEl}
          <div className="pt-4 flex gap-3">
            <Button type="button" variant="ghost" size="md" onClick={() => setOpen("contact")}>
              {t("back")}
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={intent.status === "creating"}
              onClick={() => nextFrom("delivery")}
            >
              {t("continue")}
            </Button>
          </div>
        </Section>

        <Section
          title={`3. ${t("step_payment")}`}
          isOpen={open === "payment"}
          onHeaderClick={openPayment}
          reduce={!!reduce}
        >
          {loyaltyNoticeEl}
          <TipField value={tipCents} onChange={setTipCents} locale={locale} />
          <PromoCodeField
            subtotalCents={totals.subtotalCents}
            deliveryCents={totals.deliveryCents}
            locale={locale}
            phone={form.watch("contact.phone")}
            email={form.watch("contact.email")}
            onApply={applyPromo}
            onClear={() => setPromo(null)}
            clearSignal={promoClearSignal}
          />
          <GiftCardField
            totalCents={totals.totalCents}
            onApply={(a) => setGiftCard(a)}
            onClear={() => setGiftCard(null)}
          />
          {intent.status === "ready" && (
            <StripePaymentStep
              clientSecret={intent.clientSecret}
              onReady={handleStripeReady}
              errorMessage={paymentError}
            />
          )}
          {intent.status === "creating" && (
            <p className="font-mono text-[11px] text-ink/60">{t("payment_loading")}</p>
          )}
          {intent.status === "error" && !LOYALTY_ERROR_CODES.has(intent.message) && (
            <p className="font-mono text-[11px] text-error">
              {t(errorKey(intent.message))}
            </p>
          )}
          {topError && <p className="font-mono text-[11px] text-error">{topError}</p>}
          <div className="pt-4 flex gap-3">
            <Button type="button" variant="ghost" size="md" onClick={() => setOpen("delivery")}>
              {t("back")}
            </Button>
            <FormSubmit loading={submitting} fullWidth={false}>
              {t("place_order")}
            </FormSubmit>
          </div>
        </Section>
      </form>
    </FormShell>
  );
}

function Section({
  title,
  isOpen,
  onHeaderClick,
  reduce,
  children,
}: {
  title: string;
  isOpen: boolean;
  onHeaderClick: () => void;
  reduce: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-[var(--border)] overflow-hidden [background:var(--material-bg)] [backdrop-filter:blur(var(--material-blur))_saturate(var(--material-saturate))] [-webkit-backdrop-filter:blur(var(--material-blur))_saturate(var(--material-saturate))]">
      <button
        type="button"
        onClick={onHeaderClick}
        aria-expanded={isOpen}
        className="w-full flex items-center justify-between px-5 py-4 text-left"
      >
        <span className="font-display text-xl text-ink">{title}</span>
        <CaretDown size={16} className={`transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key="body"
            initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduce ? { opacity: 1 } : { height: "auto", opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={reduce ? { duration: 0 } : SPRING.default}
            className="overflow-hidden"
          >
            <div className="px-5 pb-6 space-y-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
