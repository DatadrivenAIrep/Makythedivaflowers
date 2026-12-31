"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { CallToday } from "@/components/partners/order/CallToday";
import { PORTAL_LINK, PORTAL_NOTE, PORTAL_PRIMARY } from "@/components/partners/styles";
import { usePortalExit } from "@/components/partners/usePortalExit";
import { formatMoneyCents, formatPhoneUS } from "@/lib/format";
import { dayAndTime } from "@/lib/partner-order-format";
import { deliveryProblems, hasTimePassed, requestBody, type OrderDraft, type OrderStep } from "@/lib/partner-order-draft";
import type { CatalogItem, PortalRequest } from "@/lib/partner-request-view";
import { shopDateStr } from "@/lib/tv-slots";
import type { RequestLine } from "@/schemas/partner-request";
import type { Locale } from "@/types/locale";
import type { OrderTotals } from "@/types/order";

/** Longer than the server gives the text message, so that giving up here is rare. */
const GIVE_UP_MS = 45_000;

const REFUSALS = [
  "not_active", "zip_not_in_zone", "product_unavailable", "past_time", "phone_invalid", "too_many", "rate_limited", "invalid_body",
] as const;
type Refusal = (typeof REFUSALS)[number];
/** The step where each one is put right. */
const FIX: Partial<Record<Refusal, OrderStep>> = {
  zip_not_in_zone: "delivery", product_unavailable: "flowers", past_time: "delivery", phone_invalid: "payer",
};
const refusalOf = (body: unknown): Refusal | undefined =>
  REFUSALS.find((r) => r === (body as { error?: unknown } | null)?.error);

type Quote = { totals: OrderTotals } | { refused: Refusal | null };

/** What it costs today, from the server. Null while it is on its way. */
function useQuote(slug: string, lines: RequestLine[], zip: string) {
  const exit = usePortalExit();
  const [tries, setTries] = useState(0);
  const body = JSON.stringify({ quote: true, lines, zip });
  const asked = `${tries} ${body}`;
  const [held, setHeld] = useState<{ asked: string; quote: Quote } | null>(null);

  useEffect(() => {
    const mine = new AbortController();
    const giveUp = setTimeout(() => mine.abort(), GIVE_UP_MS);
    let left = false;
    void (async () => {
      let quote: Quote = { refused: null };
      try {
        const res = await fetch(`/api/partners/${slug}/requests`, {
          method: "POST", headers: { "Content-Type": "application/json" }, body, signal: mine.signal,
        });
        if (left || exit(res.status)) return;
        const answer: unknown = await res.json();
        quote = res.ok ? { totals: answer as OrderTotals } : { refused: refusalOf(answer) ?? null };
      } catch {
        // No signal: they can ask again.
      }
      if (!left) setHeld({ asked, quote });
    })();
    return () => {
      left = true;
      clearTimeout(giveUp);
      mine.abort();
    };
  }, [slug, body, asked, exit]);

  const again = useCallback(() => setTries((n) => n + 1), []);
  return { quote: held?.asked === asked ? held.quote : null, again };
}

type Problem = Refusal | "unsure" | { priceWas: number };

type Props = {
  locale: Locale;
  slug: string;
  items: CatalogItem[];
  draft: OrderDraft;
  lines: RequestLine[];
  /** Saves the attempt, for the same key to be used if the page closes. */
  onAttempt: (attempt: NonNullable<OrderDraft["attempt"]>) => void;
  onSent: (key: string, request: PortalRequest) => void;
  onStale: () => void;
  goTo: (step: OrderStep) => void;
};

export function OrderReview({ locale, slug, items, draft, lines, onAttempt, onSent, onStale, goTo }: Props) {
  const t = useTranslations("partner_portal.order");
  const exit = usePortalExit();
  const { quote, again } = useQuote(slug, lines, draft.address.zip);
  const totals = quote && "totals" in quote ? quote.totals : null;
  const refused = quote && "refused" in quote ? quote.refused : null;

  const body = requestBody(draft, lines);
  const signature = JSON.stringify(body);
  const { attempt } = draft;
  const isSame = attempt?.body === signature;
  const [problem, setProblem] = useState<Problem | null>(attempt?.unsure && isSame ? "unsure" : null);
  const [sending, setSending] = useState(false);
  const inFlight = useRef(false);
  const problemRef = useRef<HTMLDivElement>(null);
  /** Opening the page with an earlier doubt does not take the focus; a tap that ends badly does. */
  const [failures, setFailures] = useState(0);
  useEffect(() => {
    if (failures > 0) problemRef.current?.focus();
  }, [failures]);

  function fail(next: Problem) {
    setProblem(next);
    setFailures((n) => n + 1);
  }

  async function send() {
    // State arrives a beat late: a second tap in the same instant would send twice.
    if (inFlight.current || !totals) return;
    if (hasTimePassed(deliveryProblems(draft, new Date()))) return fail("past_time");
    inFlight.current = true;
    setSending(true);
    setProblem(null);
    const wasUnsure = isSame && attempt.unsure;
    const key = isSame ? attempt.key : crypto.randomUUID();
    onAttempt({ key, body: signature, unsure: true });
    const settled = (unsure: boolean) => onAttempt({ key, body: signature, unsure });
    const mine = new AbortController();
    const giveUp = setTimeout(() => mine.abort(), GIVE_UP_MS);
    try {
      const res = await fetch(`/api/partners/${slug}/requests`, {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: mine.signal,
        body: JSON.stringify({ ...body, clientKey: key, expectedTotalCents: totals.totalCents }),
      });
      if (res.status === 401 || res.status === 404) settled(wasUnsure);
      if (exit(res.status)) return;
      const answer = (await res.json()) as { request?: PortalRequest; error?: string };
      if (res.ok && answer.request) return onSent(key, answer.request);
      const refusal = refusalOf(answer);
      if (answer.error === "price_changed") {
        // Refused with this key, so this key made nothing.
        settled(false);
        again();
        onStale();
        fail({ priceWas: totals.totalCents });
      } else if (refusal) {
        settled(false);
        if (refusal === "product_unavailable") onStale();
        fail(refusal);
      } else {
        fail("unsure");
      }
    } catch {
      // It may have arrived. The next tap repeats it with the same key.
      fail("unsure");
    } finally {
      clearTimeout(giveUp);
      inFlight.current = false;
      setSending(false);
    }
  }

  const money = (cents: number) => formatMoneyCents(cents, locale);
  const { address } = draft;
  const said = problem ?? refused;
  const fix = typeof said === "string" && said !== "unsure" ? FIX[said] : undefined;
  let text = "";
  if (said === "unsure") text = t("unsure");
  else if (typeof said === "string") text = t(`error_${said}`);
  else if (said) text = totals ? t("price_changed", { before: money(said.priceWas), now: money(totals.totalCents) }) : t("price_changing");

  return (
    <div className="mt-6 max-w-xl">
      <dl className="border-t border-ink/10">
        <Part label={t("step_flowers")} onChange={() => goTo("flowers")}>
          <ul>
            {lines.map(({ productId, variantId, qty }) => {
              const item = items.find((i) => i.productId === productId);
              const size = item && item.variants.length > 1 ? item.variants.find((v) => v.id === variantId)?.label[locale] : undefined;
              return <li key={`${productId} ${variantId}`}>{qty > 1 && `${qty} × `}{item?.name[locale]}{size && ` (${size})`}</li>;
            })}
          </ul>
        </Part>
        <Part label={t("recipient")} onChange={() => goTo("delivery")}>{draft.recipientName}</Part>
        <Part label={t("where")} onChange={() => goTo("delivery")}>
          {address.placeName && <p>{address.placeName}</p>}
          <p>{address.street1}{address.street2 && `, ${address.street2}`}</p>
          <p>{address.city} {address.zip}</p>
        </Part>
        <Part label={t("when")} onChange={() => goTo("delivery")}>{dayAndTime(draft.date, draft.time, locale)}</Part>
        <Part label={t("card")} onChange={() => goTo("delivery")}>
          <p className="whitespace-pre-line">{draft.cardMessage.trim() || t("no_card")}</p>
        </Part>
        <Part label={t("step_payer")} onChange={() => goTo("payer")}>
          <p>{draft.payerName}</p>
          <p>{formatPhoneUS(draft.payerPhone)}</p>
          <p className="text-base text-ink/75">{t("text_in", { language: t(draft.payerLocale) })}</p>
        </Part>
      </dl>

      <div role="status" className="py-6">
        {totals ? (
          <table className="w-full text-lg">
            <tbody>
              <Sum label={t("sum_flowers")} amount={money(totals.subtotalCents)} />
              <Sum label={t("sum_delivery")} amount={money(totals.deliveryCents)} />
              <Sum label={t("sum_tax")} amount={money(totals.taxCents)} />
              <tr className="text-2xl font-medium">
                <th scope="row" className="pt-3 text-left font-medium">{t("sum_total")}</th>
                <td className="whitespace-nowrap pt-3 text-right">{money(totals.totalCents)}</td>
              </tr>
            </tbody>
          </table>
        ) : !quote ? (
          <p className="text-lg">{t("quoting")}</p>
        ) : refused === null && (
          <p className="text-lg">
            {t("quote_failed")}{" "}
            <button type="button" onClick={again} className={PORTAL_LINK}>{t("try_again")}</button>
          </p>
        )}
      </div>

      {draft.date === shopDateStr(new Date()) && <div className="mb-5"><CallToday /></div>}
      {attempt?.unsure && !isSame && <p className={`${PORTAL_NOTE} mb-5`}>{t("unsure_changed")}</p>}
      {text && (
        <div ref={problemRef} role="alert" tabIndex={-1} className="mb-5 rounded-2xl border border-error/40 px-5 py-4 text-lg leading-relaxed text-error outline-none">
          <p>{text}</p>
          {fix && <button type="button" onClick={() => goTo(fix)} className={PORTAL_LINK}>{t("change")}</button>}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <button type="button" aria-disabled={!totals || sending} onClick={() => void send()} className={`${PORTAL_PRIMARY} max-sm:w-full`}>
          {t(sending ? "sending" : "send")}
        </button>
        <button type="button" onClick={() => goTo("payer")} className={PORTAL_LINK}>{t("back")}</button>
      </div>
    </div>
  );
}

function Part({ label, onChange, children }: { label: string; onChange: () => void; children: React.ReactNode }) {
  const t = useTranslations("partner_portal.order");
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-b border-ink/10 py-3">
      <dt className="col-start-1 row-start-1 self-center text-base text-ink/75">{label}</dt>
      <dd className="col-span-2 row-start-2 text-lg leading-snug [overflow-wrap:anywhere]">{children}</dd>
      <dd className="col-start-2 row-start-1">
        <button type="button" aria-label={t("change_what", { what: label })} onClick={onChange} className={PORTAL_LINK}>{t("change")}</button>
      </dd>
    </div>
  );
}

function Sum({ label, amount }: { label: string; amount: string }) {
  return (
    <tr>
      <th scope="row" className="py-1 text-left font-normal text-ink/75">{label}</th>
      <td className="whitespace-nowrap py-1 text-right">{amount}</td>
    </tr>
  );
}
