"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowElbowDownRight } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Field, { LABEL } from "@/components/admin/ui/Field";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import StatusTag from "@/components/admin/ui/StatusTag";
import type { Address } from "@/types/address";
import type { MessagingChannel } from "@/types/order";
import type { KnownRecipient, RecipientProfile } from "@/lib/recipient-history";
import ChannelPicker from "./ChannelPicker";
import LanguagePicker, { type MessageLocale } from "./LanguagePicker";
import AddressAutocomplete from "./AddressAutocomplete";

export type CustomerSnapshot = {
  name: string;
  phone: string;
  email: string;
  messagingChannel: MessagingChannel;
  /** Language of the automatic texts/emails. Optional so drafts saved before it still load (they read as English). */
  locale?: MessageLocale;
  buyerAddress?: Address;
};

type Props = {
  value: CustomerSnapshot;
  onChange: (v: CustomerSnapshot) => void;
  onApplyAddress: (address: Address) => void;
  /** Staff tapped one of this sender's past recipients. */
  onPickRecipient: (recipient: KnownRecipient) => void;
};

// How many past recipients show before "show more".
const RECIPIENTS_SHOWN = 4;

/** The buyer's own address never names a place: «use as delivery» would carry it unseen. */
function unnamed(address: Address): Address {
  const copy = { ...address };
  delete copy.placeName;
  return copy;
}

export default function CustomerBlock({ value, onChange, onApplyAddress, onPickRecipient }: Props) {
  const t = useTranslations("admin_intake");
  const [match, setMatch] = useState<{ orderCount: number; lastCity?: string; lastAddress?: Address; messagingChannel?: MessagingChannel } | null>(null);
  const [recipients, setRecipients] = useState<KnownRecipient[]>([]);
  const [asRecipient, setAsRecipient] = useState<RecipientProfile | null>(null);
  const [showAll, setShowAll] = useState(false);
  // Once staff pick a language by hand, a phone lookup must not override it.
  const localePicked = useRef(false);

  useEffect(() => {
    const digits = value.phone.replace(/\D/g, "");
    if (digits.length < 10) {
      // A cleared phone is a new order: let the next customer's saved language apply.
      localePicked.current = false;
      setMatch(null);
      setRecipients([]);
      setAsRecipient(null);
      return;
    }
    const handle = setTimeout(async () => {
      try {
        const res = await fetch(`/api/admin/customers/lookup?phone=${encodeURIComponent(digits)}`);
        if (!res.ok) return;
        const data = await res.json();
        setRecipients(data.recipients ?? []);
        setAsRecipient(data.asRecipient ?? null);
        setShowAll(false);
        if (!data.found) {
          setMatch(null);
          // Someone who only ever received flowers: they are the same person, so reuse the name.
          if (!value.name && data.asRecipient?.name) onChange({ ...value, name: data.asRecipient.name });
          return;
        }
        const c = data.customer;
        setMatch({
          orderCount: c.orderCount,
          lastCity: c.lastAddress?.city,
          lastAddress: c.lastAddress,
          messagingChannel: c.messagingChannel,
        });
        onChange({
          ...value,
          name: value.name || c.name,
          email: value.email || c.email || "",
          buyerAddress: value.buyerAddress ?? (c.buyerAddress && unnamed(c.buyerAddress)),
          locale: !localePicked.current && (c.locale === "en" || c.locale === "es") ? c.locale : value.locale,
          // Adopt the saved channel only if user is still on default.
          messagingChannel:
            value.messagingChannel === "sms" && c.messagingChannel
              ? c.messagingChannel
              : value.messagingChannel,
        });
      } catch {
        // ignore network errors here
      }
    }, 300);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value.phone]);

  function applyLastAddress() {
    if (match?.lastAddress) onApplyAddress(match.lastAddress);
  }

  // Typing one part of the address starts it with the rest blank.
  const buyer = unnamed(value.buyerAddress ?? { street1: "", city: "", state: "NY", zip: "", country: "US" });
  const setBuyer = (part: Partial<Address>) => onChange({ ...value, buyerAddress: { ...buyer, ...part } });

  return (
    <div className="space-y-4">
      <SectionTitle title={`1. ${t("section_customer")}`}>
        {match && (
          <StatusTag tone="brand">
            {t("customer_recurring_star")} · {t(match.orderCount === 1 ? "customer_orders_one" : "customer_orders_other", { count: match.orderCount })}
          </StatusTag>
        )}
      </SectionTitle>
      <div className="@container">
        <div className="grid gap-3 @min-[400px]:grid-cols-2">
          <Field label={t("customer_phone_placeholder")} inputMode="tel" autoComplete="off" value={value.phone}
            onChange={(e) => onChange({ ...value, phone: e.target.value })} />
          <Field label={t("customer_name_placeholder")} value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} />
        </div>
      </div>
      {match && (match.lastCity || match.lastAddress) && (
        <div className="flex flex-wrap items-center gap-x-2 text-[15px] text-mute-600">
          {match.lastCity && <span>{t("customer_last_city", { city: match.lastCity })}</span>}
          {match.lastAddress?.placeName && (
            <span className="font-medium text-ink [overflow-wrap:anywhere]">{match.lastAddress.placeName} · {match.lastAddress.street1}</span>
          )}
          {match.lastAddress && <AdminButton type="button" variant="ghost" onClick={applyLastAddress}>{t("customer_use_last_address")}</AdminButton>}
        </div>
      )}
      {asRecipient && (
        <p className="rounded-xl bg-admin-neutral px-3 py-2.5 text-[15px] text-admin-neutral-ink">
          {t(asRecipient.orderCount === 1 ? "caller_received_one" : "caller_received_other", {
            count: asRecipient.orderCount,
            sender: asRecipient.senders[0]?.name || "—",
          })}
        </p>
      )}
      <Field label={t("customer_email_placeholder")} type="email" value={value.email} onChange={(e) => onChange({ ...value, email: e.target.value })} />
      <ChannelPicker
        value={value.messagingChannel}
        onChange={(v: MessagingChannel) => onChange({ ...value, messagingChannel: v })}
        emailAvailable={value.email.trim().length > 0}
      />
      <LanguagePicker
        value={value.locale ?? "en"}
        onChange={(v) => {
          localePicked.current = true;
          onChange({ ...value, locale: v });
        }}
      />
      <div className="space-y-3">
        <AddressAutocomplete label={t("buyer_address_label")} value={buyer.street1} onChange={(street1) => setBuyer({ street1 })}
          onSelect={(addr) => onChange({ ...value, buyerAddress: unnamed(addr) })} />
        <div className="grid grid-cols-[2fr_1fr_1.3fr] gap-3">
          <Field label={t("fulfillment_city_placeholder")} value={buyer.city} onChange={(e) => setBuyer({ city: e.target.value })} />
          <Field label={t("fulfillment_state_placeholder")} value={buyer.state} maxLength={2} onChange={(e) => setBuyer({ state: e.target.value.toUpperCase().slice(0, 2) })} />
          <Field label={t("fulfillment_zip_placeholder")} value={buyer.zip} inputMode="numeric" onChange={(e) => setBuyer({ zip: e.target.value.replace(/\D/g, "").slice(0, 5) })} />
        </div>
        {buyer.street1 && (
          <AdminButton type="button" variant="ghost" icon={ArrowElbowDownRight} className="-ml-4" onClick={() => onApplyAddress(buyer)}>
            {t("buyer_use_as_delivery")}
          </AdminButton>
        )}
      </div>
      {recipients.length > 0 && (
        <div>
          <div className={LABEL}>{t("known_recipients_label")}</div>
          <div className="flex flex-wrap gap-2">
            {(showAll ? recipients : recipients.slice(0, RECIPIENTS_SHOWN)).map((r) => {
              const detail = [r.lastAddress?.city, r.orderCount > 1 ? `×${r.orderCount}` : null].filter(Boolean).join(" · ") || r.phone;
              return (
                <button
                  key={r.phone || `name:${r.name}`}
                  type="button"
                  onClick={() => onPickRecipient(r)}
                  className="min-h-11 max-w-full rounded-xl border border-ink/15 bg-white px-3 py-1.5 text-left transition-colors hover:border-ink"
                >
                  <span className="block break-words text-[15px] font-medium leading-tight text-ink">
                    <span className="sr-only">{t("known_recipient_pick")} </span>{r.name || "—"}
                  </span>
                  <span className="block text-[13px] text-mute-600">{detail}</span>
                </button>
              );
            })}
            {!showAll && recipients.length > RECIPIENTS_SHOWN && (
              <AdminButton type="button" variant="ghost" onClick={() => setShowAll(true)}>
                {t("known_recipients_more", { count: recipients.length - RECIPIENTS_SHOWN })}
              </AdminButton>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
