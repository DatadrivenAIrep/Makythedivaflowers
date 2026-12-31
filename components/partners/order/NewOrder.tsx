"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { OrderCatalog } from "@/components/partners/order/OrderCatalog";
import { OrderDelivery } from "@/components/partners/order/OrderDelivery";
import { OrderPayer } from "@/components/partners/order/OrderPayer";
import { OrderReview } from "@/components/partners/order/OrderReview";
import { OrderSent } from "@/components/partners/order/OrderSent";
import { PORTAL_H1, PORTAL_LINK, PORTAL_NOTE } from "@/components/partners/styles";
import { usePortalData } from "@/components/partners/usePortalData";
import {
  ORDER_STEPS, clearDrafts, emptyDraft, furthestStep, readDraft, saveDraft,
  type DraftAddress, type OrderDraft, type OrderStep,
} from "@/lib/partner-order-draft";
import type { CatalogItem, PortalRequest } from "@/lib/partner-request-view";
import type { Locale } from "@/types/locale";

type Props = {
  locale: Locale;
  slug: string;
  /** The funeral home's own address, already in place. */
  address: DraftAddress;
  initial: { items: CatalogItem[] };
  loadedAt: string;
};

/** The step is in the address, so that the browser's Back goes through the order instead of leaving it. */
export function NewOrder({ locale, slug, address, initial, loadedAt }: Props) {
  const t = useTranslations("partner_portal.order");
  const tWait = useTranslations("partner_portal.sign_in");
  const pathname = usePathname();
  const inAddress = useSearchParams().get("step");
  const { data: { items }, refresh } = usePortalData(`/api/partners/${slug}/catalog`, initial, loadedAt);
  /** Null until the browser's own storage is read. */
  const [draft, setDraft] = useState<OrderDraft | null>(null);
  const [note, setNote] = useState<"kept" | "repeated" | null>(null);
  const [missing, setMissing] = useState(false);
  const [sent, setSent] = useState<PortalRequest | null>(null);
  const latest = useRef(draft);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const hold = useCallback((next: OrderDraft) => {
    latest.current = next;
    setDraft(next);
  }, []);

  useEffect(() => {
    const before = readDraft(slug);
    hold(before ?? emptyDraft(address, locale));
    if (!before) return;
    setNote(before.repeated ? "repeated" : "kept");
    if (before.step !== "flowers" && !window.location.search) window.history.replaceState(null, "", `?step=${before.step}`);
    // Once per visit: later the screen knows more than what was saved.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  function update(change: Partial<OrderDraft>) {
    if (!latest.current) return;
    const next = { ...latest.current, ...change };
    saveDraft(slug, next);
    hold(next);
  }

  const forSale = (l: OrderDraft["lines"][number]) =>
    items.some((i) => i.productId === l.productId && i.variants.some((v) => v.id === l.variantId));
  const lines = draft?.lines.filter(forSale) ?? [];
  const leftOut = (draft?.lines.length ?? 0) - lines.length;

  const furthest = draft ? furthestStep(draft, lines, new Date()) : "flowers";
  const asked = Math.max(0, ORDER_STEPS.indexOf(inAddress as OrderStep));
  const step = ORDER_STEPS[Math.min(asked, ORDER_STEPS.indexOf(furthest))];

  const view = sent ? "sent" : draft && step;
  const shown = useRef<typeof view>(null);
  useEffect(() => {
    if (!view) return;
    if (shown.current && shown.current !== view) {
      window.scrollTo(0, 0);
      headingRef.current?.focus({ preventScroll: true });
    }
    shown.current = view;
  }, [view]);

  function goTo(next: OrderStep) {
    update({ step: next });
    window.history.pushState(null, "", next === "flowers" ? pathname : `${pathname}?step=${next}`);
  }

  /** After changing one thing in a finished order, straight back to the review. */
  const goOn = (next: OrderStep) => goTo(furthest === "review" ? "review" : next);

  function startOver() {
    clearDrafts(slug);
    hold(emptyDraft(address, locale));
    setNote(null);
    setMissing(false);
    setSent(null);
    window.history.pushState(null, "", pathname);
  }

  /** Answers can arrive after they left or signed out: then nothing is written back. */
  function keepAttempt(attempt: NonNullable<OrderDraft["attempt"]>) {
    if (latest.current?.attempt?.key === attempt.key && readDraft(slug)?.attempt?.key !== attempt.key) return;
    update({ attempt });
  }

  function finish(key: string, request: PortalRequest) {
    if (readDraft(slug)?.attempt?.key === key) clearDrafts(slug);
    hold(emptyDraft(address, locale));
    setNote(null);
    setSent(request);
  }

  if (!draft) return <p role="status" className="py-16 text-center text-base text-ink/70">{tWait("sending")}</p>;
  if (sent) return <OrderSent locale={locale} slug={slug} request={sent} headingRef={headingRef} onAnother={startOver} />;

  const number = ORDER_STEPS.indexOf(step) + 1;
  return (
    <>
      <p id="order-progress" className="mb-2 flex flex-wrap justify-between gap-x-4 text-base text-ink/75">
        <span>{t("title")}</span>
        {step !== "review" && <span>{t("progress", { step: number })}</span>}
      </p>
      <h1 ref={headingRef} tabIndex={-1} aria-describedby="order-progress" className={`${PORTAL_H1} outline-none`}>{t(`step_${step}`)}</h1>
      {note && (
        <div className={`${PORTAL_NOTE} mt-5 max-w-xl`}>
          <p>{t(note)}</p>
          <button type="button" onClick={startOver} className={PORTAL_LINK}>{t("start_over")}</button>
        </div>
      )}
      <div role="status">{leftOut > 0 && <p className={`${PORTAL_NOTE} mt-5 max-w-xl`}>{t("left_out", { count: leftOut })}</p>}</div>

      {step === "flowers" && (
        <OrderCatalog
          locale={locale}
          items={items}
          lines={lines}
          missing={missing && lines.length === 0}
          onLines={(next) => update({ lines: next })}
          onNext={() => {
            if (lines.length === 0) return setMissing(true);
            goOn("delivery");
          }}
        />
      )}
      {step === "delivery" && (
        <OrderDelivery draft={draft} home={address} onChange={update} onNext={() => goOn("payer")} onBack={() => goTo("flowers")} />
      )}
      {step === "payer" && (
        <OrderPayer draft={draft} onChange={update} onNext={() => goTo("review")} onBack={() => goTo("delivery")} />
      )}
      {step === "review" && (
        <OrderReview
          locale={locale}
          slug={slug}
          items={items}
          draft={draft}
          lines={lines}
          onAttempt={keepAttempt}
          onSent={finish}
          onStale={refresh}
          goTo={goTo}
        />
      )}
    </>
  );
}
