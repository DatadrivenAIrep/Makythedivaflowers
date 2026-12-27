"use client";
import { useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatMoneyCents } from "@/lib/format";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Choices from "@/components/admin/ui/Choices";
import Field, { FIELD, LABEL, TextArea } from "@/components/admin/ui/Field";
import Notice from "@/components/admin/ui/Notice";
import {
  GIFT_CARD_AMOUNTS,
  ADMIN_GIFT_CARD_MIN_CENTS,
  ADMIN_GIFT_CARD_MAX_CENTS,
} from "@/schemas/gift-card";
import type { GiftCard } from "@/types/gift-card";
import type { Locale } from "@/types/locale";
import { GIFT_CARD_PARTNERS, GIFT_CARD_PARTNER_IDS } from "@/data/gift-card-partners";

export type IssueResult = { card: GiftCard; emailSent: boolean; smsSent: boolean };
type Props = { onIssued: (result: IssueResult) => void; /** While true, the panel must stay open. */ onBusy: (busy: boolean) => void };

export default function IssueGiftCardForm({ onIssued, onBusy }: Props) {
  const t = useTranslations("admin_gift_cards");
  const locale = useLocale() as Locale;
  const [amountCents, setAmountCents] = useState<number>(15000);
  const [isCustom, setIsCustom] = useState(false);
  const [customAmount, setCustomAmount] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [from, setFrom] = useState("");
  const [message, setMessage] = useState("");
  const [headline, setHeadline] = useState("");
  const [partner, setPartner] = useState("");
  // Most cards issued here are sold over the counter, so "purchase" is the
  // default: that asks how it was paid and puts the money in the day's close.
  // Comps (loyalty, apology...) stay one pick away.
  const [reason, setReason] = useState<string>("purchase");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // State arrives a beat late: a second press in the same instant would issue two cards.
  const inFlight = useRef(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (inFlight.current) return;
    setError(null);
    const cents = isCustom ? Math.round(Number(customAmount.replace(",", ".")) * 100) : amountCents;
    if (
      !Number.isFinite(cents) ||
      cents % 100 !== 0 ||
      cents < ADMIN_GIFT_CARD_MIN_CENTS ||
      cents > ADMIN_GIFT_CARD_MAX_CENTS
    ) {
      setError(
        t("form_amount_invalid", {
          min: formatMoneyCents(ADMIN_GIFT_CARD_MIN_CENTS, locale),
          max: formatMoneyCents(ADMIN_GIFT_CARD_MAX_CENTS, locale),
        }),
      );
      return;
    }
    const phoneDigits = phone.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
    if (phoneDigits && phoneDigits.length !== 10) {
      setError(t("form_phone_invalid"));
      return;
    }
    if (reason === "purchase" && !paymentMethod) {
      setError(t("payment_method_required"));
      return;
    }
    inFlight.current = true;
    setBusy(true);
    onBusy(true);
    try {
      const res = await fetch("/api/admin/gift-cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountCents: cents,
          recipientEmail: email,
          recipientName: name || undefined,
          recipientPhone: phoneDigits || undefined,
          fromLabel: from || undefined,
          personalMessage: message || undefined,
          headline: headline.trim() || undefined,
          partner: partner || undefined,
          reason: reason || undefined,
          paymentMethod: reason === "purchase" ? paymentMethod : undefined,
        }),
      });
      if (!res.ok) { setError(t("form_error")); return; }
      onIssued((await res.json()) as IssueResult);
    } catch {
      // No answer is not a «no»: the card may have been issued.
      setError(t("form_no_answer"));
    } finally {
      inFlight.current = false;
      setBusy(false);
      onBusy(false);
    }
  }

  const optional = (key: string) => `${t(key)} (${t("form_optional")})`;
  const select = (label: string, el: React.ReactNode) => (
    <label className="block min-w-0"><span className={LABEL}>{label}</span>{el}</label>
  );

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <Choices showLabel label={t("form_amount")} value={isCustom ? "custom" : String(amountCents)}
          options={[...GIFT_CARD_AMOUNTS.map((c) => ({ id: String(c), label: formatMoneyCents(c, locale) })), { id: "custom", label: t("form_amount_custom") }]}
          onChange={(id) => { setIsCustom(id === "custom"); if (id !== "custom") setAmountCents(Number(id)); }} />
        {isCustom && (
          <Field label={t("form_amount_custom")} className="mt-3 max-w-[12rem]" sign="$" type="number" inputMode="numeric"
            min={ADMIN_GIFT_CARD_MIN_CENTS / 100} max={ADMIN_GIFT_CARD_MAX_CENTS / 100} step={1} required placeholder="35"
            value={customAmount} onChange={(e) => setCustomAmount(e.target.value)} />
        )}
      </div>
      <Field label={t("form_recipient_email")} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      <Field label={optional("form_recipient_name")} value={name} onChange={(e) => setName(e.target.value)} />
      <div>
        <Field label={optional("form_recipient_phone")} type="tel" inputMode="tel" autoComplete="off" placeholder="(516) 555-0123" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <p className="mt-1 text-[13px] text-mute-600">{t("form_recipient_phone_hint")}</p>
      </div>
      <Field label={optional("form_from")} value={from} onChange={(e) => setFrom(e.target.value)} />
      <Field label={optional("form_headline")} maxLength={90} placeholder={t("form_headline_placeholder")} value={headline} onChange={(e) => setHeadline(e.target.value)} />
      <TextArea label={optional("form_message")} rows={3} value={message} onChange={(e) => setMessage(e.target.value)} />
      {select(optional("form_partner"),
        <select value={partner} onChange={(e) => setPartner(e.target.value)} className={FIELD}>
          <option value="">—</option>
          {GIFT_CARD_PARTNER_IDS.map((id) => <option key={id} value={id}>{GIFT_CARD_PARTNERS[id].name}</option>)}
        </select>)}
      {select(optional("form_reason"),
        <select value={reason} onChange={(e) => setReason(e.target.value)} className={FIELD}>
          {["purchase", "loyalty", "apology", "prize", "marketing", "other"].map((r) => <option key={r} value={r}>{t(`reason_${r}`)}</option>)}
          <option value="">—</option>
        </select>)}
      {reason === "purchase" && select(t("form_payment_method"),
        <select required value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className={FIELD}>
          <option value="">—</option>
          <option value="cash">{t("payment_cash")}</option>
          <option value="zelle">Zelle</option>
          <option value="card-terminal">{t("payment_terminal")}</option>
          <option value="ach">ACH</option>
        </select>)}
      {error && <Notice>{error}</Notice>}
      <AdminButton type="submit" variant="primary" disabled={busy} className="w-full">{t(busy ? "form_submitting" : "form_submit")}</AdminButton>
    </form>
  );
}
