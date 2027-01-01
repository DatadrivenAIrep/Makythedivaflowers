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
  ORDER_STEPS, clearDraft, emptyDraft, furthestStep, isStarted, readDraft, saveDraft, signatureOf,
  type DraftAddress, type OrderAttempt, type OrderDraft, type OrderStep,
} from "@/lib/partner-order-draft";
import type { CatalogItem, PortalRequest } from "@/lib/partner-request-view";
import type { Locale } from "@/types/locale";

type Props = {
  locale: Locale;
  slug: string;
  /** Whose order it is, without saying who. */
  owner: string;
  /** The funeral home's own address, already in place. */
  address: DraftAddress;
  initial: { items: CatalogItem[] };
  loadedAt: string;
};

/** The step is in the address, so that the browser's Back goes through the order instead of leaving it. */
export function NewOrder({ locale, slug, owner, address, initial, loadedAt }: Props) {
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
  const [sending, setSending] = useState(false);
  /** Where the saved draft was, until the address says it too. */
  const [resume, setResume] = useState<OrderStep | null>(null);
  const latest = useRef(draft);
  const mounted = useRef(true);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const hold = useCallback((next: OrderDraft) => {
    latest.current = next;
    setDraft(next);
  }, []);

  useEffect(() => {
    const before = readDraft(slug, owner);
    hold(before ?? emptyDraft(address, locale));
    if (!before) return;
    if (isStarted(before)) setNote(before.repeated ? "repeated" : "kept");
    if (!window.location.search) setResume(before.step);
    // Once per visit: later the screen knows more than what was saved.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, owner]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  function update(change: Partial<OrderDraft>) {
    if (!latest.current) return;
    // A send that this page did not see end, such as before changing language, may have said so meanwhile.
    const isOut = readDraft(slug, owner)?.earlier === "sent" && latest.current.earlier !== "sent";
    const next: OrderDraft = { ...latest.current, ...(isOut && { attempt: null, earlier: "sent" }), ...change };
    saveDraft(slug, owner, next);
    hold(next);
  }

  const forSale = (l: OrderDraft["lines"][number]) =>
    items.some((i) => i.productId === l.productId && i.variants.some((v) => v.id === l.variantId));
  const lines = draft?.lines.filter(forSale) ?? [];
  const leftOut = (draft?.lines.length ?? 0) - lines.length;

  const furthest = draft ? furthestStep(draft, lines, new Date()) : "flowers";
  const asked = Math.max(0, ORDER_STEPS.indexOf((resume ?? inAddress) as OrderStep));
  const step = sending ? "review" : ORDER_STEPS[Math.min(asked, ORDER_STEPS.indexOf(furthest))];
  const shownStep = sent ? "flowers" : step;
  const urlOf = (s: OrderStep) => (s === "flowers" ? pathname : `${pathname}?step=${s}`);

  // The address always says the step on screen, also when it asked for one that cannot be opened yet.
  const isReady = draft !== null;
  const right = shownStep === "flowers" ? null : shownStep;
  useEffect(() => {
    if (!isReady) return;
    // The browser's Back during a send took one step off the history: it is put back.
    if (inAddress !== right) window.history[sending ? "pushState" : "replaceState"](null, "", urlOf(shownStep));
    else setResume(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady, inAddress, right, sending]);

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
    if (sending) return;
    update({ step: next });
    setResume(null);
    window.history.pushState(null, "", urlOf(next));
  }

  /** After changing one thing in a finished order, straight back to the review. */
  const goOn = (next: OrderStep) => goTo(furthest === "review" ? "review" : next);

  function startOver() {
    if (sending) return;
    clearDraft(slug, owner);
    hold(emptyDraft(address, locale));
    setNote(null);
    setMissing(false);
    setSent(null);
    setResume(null);
    window.history.pushState(null, "", pathname);
  }

  /** Answers can arrive after they left or signed out: then nothing is written back. */
  function keepAttempt(attempt: OrderAttempt) {
    const now = mounted.current ? latest.current : readDraft(slug, owner);
    if (!now) return;
    const before = now.attempt;
    const isNew = before?.key !== attempt.key;
    const earlier = now.earlier ?? (isNew && before?.unsure ? "unsure" : null);
    const next = { ...now, attempt, earlier };
    if (isNew ? mounted.current : readDraft(slug, owner)?.attempt?.key === attempt.key) saveDraft(slug, owner, next);
    if (mounted.current) hold(next);
  }

  function finish(attempt: OrderAttempt, request: PortalRequest) {
    const now = mounted.current ? latest.current : readDraft(slug, owner);
    if (now?.attempt?.key === attempt.key) {
      if (signatureOf(now, now.lines.filter(forSale)) !== attempt.body) {
        // Changed while it went out: what they wrote is not in the order that was made.
        const kept: OrderDraft = { ...now, attempt: null, earlier: "sent" };
        saveDraft(slug, owner, kept);
        if (mounted.current) hold(kept);
        return;
      }
      if (readDraft(slug, owner)?.attempt?.key === attempt.key) clearDraft(slug, owner);
    }
    if (!mounted.current) return;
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
          <button type="button" aria-disabled={sending} aria-describedby={sending ? "order-busy" : undefined} onClick={startOver} className={PORTAL_LINK}>{t("start_over")}</button>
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
          sending={sending}
          onSending={setSending}
          onStale={refresh}
          goTo={goTo}
        />
      )}
    </>
  );
}
