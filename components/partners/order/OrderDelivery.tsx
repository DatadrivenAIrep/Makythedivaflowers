"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { CallToday } from "@/components/partners/order/CallToday";
import { OrderField } from "@/components/partners/order/OrderField";
import { OrderForm, useProblems } from "@/components/partners/order/OrderForm";
import { PORTAL_INPUT, PORTAL_LINK } from "@/components/partners/styles";
import { CARD_MESSAGE_MAX } from "@/lib/card-message-fit";
import { deliveryProblems, type DraftAddress, type OrderDraft, type OrderProblems } from "@/lib/partner-order-draft";
import { MAX_DAYS_AHEAD } from "@/lib/partner-request-limits";
import { addDaysStr, shopDateStr } from "@/lib/tv-slots";
import { PLACE_NAME_MAX } from "@/schemas/place-name";

type Props = {
  draft: OrderDraft;
  /** The funeral home's own. */
  home: DraftAddress;
  onChange: (change: Partial<OrderDraft>) => void;
  onNext: () => void;
  onBack: () => void;
};

const inAddress = (p: OrderProblems) => Boolean(p.street1 || p.city || p.zip);

export function OrderDelivery({ draft, home, onChange, onNext, onBack }: Props) {
  const t = useTranslations("partner_portal.order");
  const { address } = draft;
  const isHome = JSON.stringify(address) === JSON.stringify(home);
  const [elsewhere, setElsewhere] = useState(!isHome);
  const { problems, check } = useProblems((now) => deliveryProblems(draft, now));
  const today = shopDateStr(new Date());
  const setAddress = (change: Partial<DraftAddress>) => onChange({ address: { ...address, ...change } });

  return (
    <OrderForm next={t("next")} onBack={onBack} onSubmit={() => check((p) => inAddress(p) && setElsewhere(true)) && onNext()}>
      <OrderField name="recipientName" label={t("recipient")} help={t("recipient_help")} problem={problems.recipientName}>
        {(a) => (
          <input {...a} autoComplete="off" autoCapitalize="words" maxLength={80} value={draft.recipientName}
            onChange={(e) => onChange({ recipientName: e.target.value })} className={PORTAL_INPUT} />
        )}
      </OrderField>

      <fieldset>
        <legend className="mb-2 text-base font-medium">{t("where")}</legend>
        {elsewhere ? (
          <div className="space-y-4">
            <OrderField name="placeName" label={t("place")} optional>
              {(a) => <input {...a} autoComplete="off" maxLength={PLACE_NAME_MAX} value={address.placeName} onChange={(e) => setAddress({ placeName: e.target.value })} className={PORTAL_INPUT} />}
            </OrderField>
            <OrderField name="street1" label={t("street")} problem={problems.street1}>
              {(a) => <input {...a} autoComplete="off" maxLength={120} value={address.street1} onChange={(e) => setAddress({ street1: e.target.value })} className={PORTAL_INPUT} />}
            </OrderField>
            <OrderField name="street2" label={t("street2")} optional>
              {(a) => <input {...a} autoComplete="off" maxLength={120} value={address.street2} onChange={(e) => setAddress({ street2: e.target.value })} className={PORTAL_INPUT} />}
            </OrderField>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 min-[420px]:grid-cols-[minmax(0,1fr)_minmax(0,10rem)]">
              <OrderField name="city" label={t("city")} problem={problems.city}>
                {(a) => <input {...a} autoComplete="off" maxLength={80} value={address.city} onChange={(e) => setAddress({ city: e.target.value })} className={PORTAL_INPUT} />}
              </OrderField>
              <OrderField name="zip" label={t("zip")} problem={problems.zip}>
                {(a) => <input {...a} autoComplete="off" inputMode="numeric" value={address.zip} onChange={(e) => setAddress({ zip: e.target.value.replace(/\D/g, "").slice(0, 5) })} className={PORTAL_INPUT} />}
              </OrderField>
            </div>
            <button
              type="button"
              onClick={() => {
                onChange({ address: home });
                setElsewhere(false);
              }}
              className={PORTAL_LINK}
            >
              {t("use_home")}
            </button>
          </div>
        ) : (
          <div className="text-lg leading-snug [overflow-wrap:anywhere]">
            <p>{address.placeName}</p>
            <p>{address.street1}</p>
            {address.street2 && <p>{address.street2}</p>}
            <p>{address.city} {address.zip}</p>
            <button type="button" onClick={() => setElsewhere(true)} className={PORTAL_LINK}>{t("change_address")}</button>
          </div>
        )}
      </fieldset>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 min-[420px]:grid-cols-2">
        <OrderField name="date" label={t("date")} problem={problems.date}>
          {(a) => <input {...a} type="date" min={today} max={addDaysStr(today, MAX_DAYS_AHEAD)} value={draft.date} onChange={(e) => onChange({ date: e.target.value })} className={PORTAL_INPUT} />}
        </OrderField>
        <OrderField name="time" label={t("time")} problem={problems.time}>
          {(a) => <input {...a} type="time" value={draft.time} onChange={(e) => onChange({ time: e.target.value })} className={PORTAL_INPUT} />}
        </OrderField>
      </div>
      <div role="status">{draft.date === today && <CallToday />}</div>

      <OrderField name="cardMessage" label={t("card")} optional help={t("card_left", { count: CARD_MESSAGE_MAX - draft.cardMessage.length })}>
        {(a) => (
          <textarea {...a} rows={4} maxLength={CARD_MESSAGE_MAX} value={draft.cardMessage}
            onChange={(e) => onChange({ cardMessage: e.target.value })} className={`${PORTAL_INPUT} leading-relaxed`} />
        )}
      </OrderField>
    </OrderForm>
  );
}
