"use client";
import { useTranslations } from "next-intl";
import { OrderField, Problem, fieldId } from "@/components/partners/order/OrderField";
import { OrderForm, useProblems } from "@/components/partners/order/OrderForm";
import { PORTAL_INPUT } from "@/components/partners/styles";
import { payerProblems, type OrderDraft } from "@/lib/partner-order-draft";

type Props = {
  draft: OrderDraft;
  onChange: (change: Partial<OrderDraft>) => void;
  onNext: () => void;
  onBack: () => void;
};

export function OrderPayer({ draft, onChange, onNext, onBack }: Props) {
  const t = useTranslations("partner_portal.order");
  const { problems, check } = useProblems(() => payerProblems(draft));
  const consent = fieldId("consent");

  return (
    <OrderForm next={t("to_review")} onBack={onBack} onSubmit={() => check() && onNext()}>
      <p className="text-base leading-relaxed text-ink/75">{t("payer_about")}</p>
      {/* The permission belongs to one person at one number: with another, it is asked again. */}
      <OrderField name="payerName" label={t("payer_name")} problem={problems.payerName}>
        {(a) => (
          <input {...a} autoComplete="off" autoCapitalize="words" maxLength={80} value={draft.payerName}
            onChange={(e) => onChange({ payerName: e.target.value, consent: false })} className={PORTAL_INPUT} />
        )}
      </OrderField>
      <OrderField name="payerPhone" label={t("payer_phone")} problem={problems.payerPhone}>
        {(a) => (
          <input {...a} type="tel" autoComplete="off" maxLength={40} value={draft.payerPhone}
            onChange={(e) => onChange({ payerPhone: e.target.value, consent: false })} className={PORTAL_INPUT} />
        )}
      </OrderField>
      <fieldset>
        <legend className="text-base font-medium">{t("payer_language")}</legend>
        <div className="flex flex-wrap gap-x-8">
          {(["en", "es"] as const).map((lang) => (
            <label key={lang} className="inline-flex min-h-12 cursor-pointer items-center gap-3 text-lg">
              <input type="radio" name="payer-language" checked={draft.payerLocale === lang} onChange={() => onChange({ payerLocale: lang })} className="size-6 accent-rouge" />
              {t(lang)}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border border-ink/50 bg-white px-4 py-3 text-lg leading-snug has-aria-invalid:border-2 has-aria-invalid:border-error">
          <input
            id={consent}
            type="checkbox"
            checked={draft.consent}
            aria-invalid={problems.consent !== undefined}
            aria-describedby={problems.consent && `${consent}-problem`}
            onChange={(e) => onChange({ consent: e.target.checked })}
            className="size-6 shrink-0 accent-rouge"
          />
          <span className="min-w-0 [overflow-wrap:anywhere]">{t("consent", { name: draft.payerName.trim() || t("consent_someone") })}</span>
        </label>
        <Problem name="consent" problem={problems.consent} />
      </div>
    </OrderForm>
  );
}
