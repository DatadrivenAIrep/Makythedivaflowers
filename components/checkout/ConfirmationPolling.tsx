"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCartStore } from "@/lib/cart-store";
import { isOrderPaid } from "@/lib/order-paid";
import { Button } from "@/components/ui/Button";
import type { Locale } from "@/types/locale";
import type { FulfillmentStatus, PaymentStatus } from "@/types/order";

const POLL_INTERVAL_MS = 2000;
const POLL_TIMEOUT_MS = 15000;
/** How long an order that arrives already declined is given the benefit of the doubt. */
const DECLINE_GRACE_MS = 6000;
/** Behind "payment not completed" it goes on asking: the good payment may only be late. */
const FAILED_POLL_INTERVAL_MS = 5000;
const FAILED_POLL_TIMEOUT_MS = 10 * 60_000;

type Props = {
  orderId: string;
  initialStatus: FulfillmentStatus;
  locale: Locale;
};

type DisplayState =
  | { kind: "processing" }
  | { kind: "timeout" }
  | { kind: "paid" }
  | { kind: "failed" }
  | { kind: "canceled" };

// Payment is tracked in paymentStatus, NOT the fulfillment status: a web order
// is charged (paymentStatus="paid") while its fulfillment status stays
// "pending". Gate the confirmation on isOrderPaid so paid orders are recognized.
function toDisplay(status: string, paymentStatus?: string): DisplayState {
  if (
    isOrderPaid({
      status: status as FulfillmentStatus,
      paymentStatus: (paymentStatus ?? "pending") as PaymentStatus,
    })
  ) {
    return { kind: "paid" };
  }
  if (status === "failed") return { kind: "failed" };
  if (status === "canceled") return { kind: "canceled" };
  return { kind: "processing" };
}

export function ConfirmationPolling({ orderId, initialStatus, locale }: Props) {
  const t = useTranslations("confirmation");
  const router = useRouter();
  const clearCart = useCartStore((s) => s.clear);
  const [display, setDisplay] = useState<DisplayState>(() =>
    initialStatus === "failed" ? { kind: "processing" } : toDisplay(initialStatus),
  );

  // Clear local cart whenever we land on a paid order (covers tab-close-after-pay edge case).
  useEffect(() => {
    if (display.kind === "paid") clearCart();
  }, [display.kind, clearCart]);

  useEffect(() => {
    if (display.kind !== "processing" && display.kind !== "failed") return;
    const saidFailed = display.kind === "failed";
    const interval = saidFailed ? FAILED_POLL_INTERVAL_MS : POLL_INTERVAL_MS;
    let cancelled = false;
    const start = Date.now();
    let timer: ReturnType<typeof setTimeout> | null = null;

    const poll = async () => {
      if (cancelled) return;
      try {
        const res = await fetch(`/api/order/${orderId}/status`, { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as { status: string; paymentStatus?: string };
          const next = toDisplay(data.status, data.paymentStatus);
          // "failed" may be an earlier card, with the good payment still on its way here.
          const earlierDecline =
            next.kind === "failed" && initialStatus === "failed" && Date.now() - start < DECLINE_GRACE_MS;
          // Once it said "failed", only the payment changes what the buyer reads.
          if (saidFailed ? next.kind === "paid" : next.kind !== "processing" && !earlierDecline) {
            if (cancelled) return;
            // Re-render the server page so the full paid confirmation renders and
            // fires the `purchase` analytics/conversion event. Without this, a
            // client-only flip would leave the conversion untracked.
            if (next.kind === "paid") router.refresh();
            setDisplay(next);
            return;
          }
        }
      } catch {
        // network blip; keep polling
      }
      if (cancelled) return;
      if (saidFailed) {
        if (Date.now() - start >= FAILED_POLL_TIMEOUT_MS) return;
      } else if (Date.now() - start >= POLL_TIMEOUT_MS) {
        setDisplay({ kind: "timeout" });
        return;
      }
      timer = setTimeout(poll, interval);
    };

    timer = setTimeout(poll, interval);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [display.kind, orderId, initialStatus, router]);

  // Every state is the same live region (one div, never remounted), so a screen
  // reader hears each change when it is done with what it was saying.
  if (display.kind === "paid") {
    // Page-level component renders the full ConfirmationView for paid orders. This branch
    // is a brief interim while router.refresh() swaps in the server-rendered paid view.
    return (
      <div role="status" className="space-y-3">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-success">
          {t("paid_label")}
        </p>
        <p className="text-base text-ink/75">{t("body")}</p>
      </div>
    );
  }

  if (display.kind === "processing") {
    return (
      <div role="status" className="space-y-3">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-ink/55 animate-pulse">
          {t("processing_label")}
        </p>
        <p className="text-base text-ink/75 max-w-[58ch]">{t("processing_body")}</p>
      </div>
    );
  }

  if (display.kind === "timeout") {
    return (
      <div role="status" className="space-y-3">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-ink/55">
          {t("processing_label")}
        </p>
        <p className="text-base text-ink/75 max-w-[58ch]">{t("verifying_timeout")}</p>
      </div>
    );
  }

  if (display.kind === "failed") {
    return (
      <div role="status" className="space-y-4">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-error">
          {t("failed_label")}
        </p>
        <p className="text-base text-ink/75 max-w-[58ch]">{t("failed_body")}</p>
        <Button asChild variant="primary" size="md">
          <Link href={`/${locale}/checkout`}>{t("failed_cta")}</Link>
        </Button>
      </div>
    );
  }

  // canceled
  return (
    <div role="status" className="space-y-4">
      <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-ink/55">
        {t("canceled_label")}
      </p>
      <p className="text-base text-ink/75 max-w-[58ch]">{t("canceled_body")}</p>
      <Button asChild variant="primary" size="md">
        <Link href={`/${locale}/checkout`}>{t("failed_cta")}</Link>
      </Button>
    </div>
  );
}
