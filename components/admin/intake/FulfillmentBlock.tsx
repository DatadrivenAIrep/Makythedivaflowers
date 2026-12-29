"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check } from "@phosphor-icons/react/dist/ssr";
import Choices from "@/components/admin/ui/Choices";
import Field, { LABEL } from "@/components/admin/ui/Field";
import { formatDateOnly } from "@/lib/format-datetime";
import type { Address } from "@/types/address";
import type { DeliverySlot, OrderFulfillment } from "@/types/order";
import type { RecipientProfile } from "@/lib/recipient-history";
import { slotForTime } from "@/lib/tv-slots";
import { sameAddress } from "@/lib/address-key";
import { withTypedStreet } from "@/lib/place-name-rule";
import AddressAutocomplete from "./AddressAutocomplete";
import CardMessageField from "./CardMessageField";
import FuneralHomePicker, { type Referral } from "./FuneralHomePicker";
import type { FuneralDirectory } from "./useFuneralHomes";
import { optionRow } from "./option-row";

type Method = "in-store" | "delivery" | "pickup";

const SLOTS: DeliverySlot[] = ["morning", "midday", "afternoon", "evening"];

export type FulfillmentState = {
  method: Method;
  recipient: { name: string; phone: string };
  address: Address;
  window: { date: string; slot: DeliverySlot; time?: string };
  cardMessage: string;
  /** Optional so drafts saved before the funeral toggle still load. */
  funeral?: boolean;
  /** Save the delivery day as the recipient's yearly date on the buyer's profile. */
  rememberDate?: RememberKind | null;
};

type RememberKind = "birthday" | "anniversary";
const REMEMBER_KINDS: RememberKind[] = ["birthday", "anniversary"];

type Props = {
  value: FulfillmentState;
  onChange: (v: FulfillmentState) => void;
  /** Repeating an order: last time's card message, offered instead of copied. */
  previousCardMessage?: string;
  /** Language the customer is being written to; dictation starts in it. */
  messageLocale?: "en" | "es";
  /** New orders only: lets the funeral home list suggest who referred it. */
  referral?: Referral;
  funeralHomes?: FuneralDirectory;
};

/** Who gets it, where and when. Its title is the parent's: the form numbers it, the order's editor does not. */
export default function FulfillmentBlock({ value, onChange, previousCardMessage, messageLocale, referral, funeralHomes }: Props) {
  const t = useTranslations("admin_intake");
  const to = useTranslations("admin_orders");
  const locale = useLocale();
  const funeralHint = useId();
  const { known, isNew } = useRecipientLookup(value, onChange);
  const setRecipient = (part: Partial<FulfillmentState["recipient"]>) => onChange({ ...value, recipient: { ...value.recipient, ...part } });
  // A suggestion answers after its click, so it must land on the form as it is by then.
  const latest = useRef(value);
  latest.current = value;
  const typedPlace = useRef<string | undefined>(undefined);
  // The address as the fields below last left it. Any other one came in whole (a
  // pick, a restored draft, a reset), so nothing in it was typed here.
  const editedAddress = useRef(value.address);
  if (editedAddress.current !== value.address) {
    editedAddress.current = value.address;
    typedPlace.current = undefined;
  }
  function editAddress(address: Address) {
    editedAddress.current = address;
    onChange({ ...value, address });
  }
  const setAddress = (part: Partial<Address>) => editAddress({ ...value.address, ...part });
  function setPlaceName(placeName: string) {
    typedPlace.current = placeName || undefined;
    const address = { ...value.address, placeName };
    if (!placeName) delete (address as Address).placeName;
    editAddress(address);
  }

  return (
    <div className="space-y-4">
      <Choices look="segmented" label={t("fulfillment_label")} value={value.method} onChange={(method) => onChange({ ...value, method })}
        options={[
          { id: "in-store", label: t("fulfillment_in_store") },
          { id: "delivery", label: t("fulfillment_delivery") },
          { id: "pickup", label: t("fulfillment_pickup") },
        ]} />

      {value.method !== "in-store" && (
        <>
          <div>
            <div className="@container">
              <div className="grid gap-3 @min-[400px]:grid-cols-2">
                <Field label={t("fulfillment_recipient_phone_placeholder")} inputMode="tel" value={value.recipient.phone}
                  onChange={(e) => setRecipient({ phone: e.target.value })} />
                <Field label={t("fulfillment_recipient_name_placeholder")} value={value.recipient.name}
                  onChange={(e) => setRecipient({ name: e.target.value })} />
              </div>
            </div>
            {isNew && <p className="mt-1.5 text-[13px] text-mute-600">{t("recipient_new")}</p>}
          </div>
          {known && (
            <p className="rounded-xl bg-admin-brand px-3 py-2.5 text-[15px] text-admin-brand-ink">
              {known.orderCount > 0
                ? t(known.orderCount === 1 ? "recipient_known_one" : "recipient_known_other", {
                    count: known.orderCount,
                    sender: known.senders[0]?.name || "—",
                  })
                : t(buyerKey(known.buyerOrderCount ?? 0), { count: known.buyerOrderCount ?? 0 })}
            </p>
          )}
          {known && known.addresses.length > 0 && (
            <div>
              <div className={LABEL}>{t("recipient_addresses_label")}</div>
              <div className="grid gap-2" role="radiogroup" aria-label={t("recipient_addresses_label")}>
                {known.addresses.map((a) => {
                  const selected = value.method === "delivery" && sameAddress(a.address, value.address);
                  return (
                    <button
                      key={`${a.address.street1}|${a.address.street2 ?? ""}|${a.address.zip}`}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => onChange({ ...value, method: "delivery", address: { ...a.address } })}
                      className={optionRow(selected)}
                    >
                      <span className="min-w-0 flex-1">
                        {a.address.placeName && (
                          <span className="block text-[15px] font-medium leading-tight text-ink [overflow-wrap:anywhere]">
                            {a.address.placeName}
                          </span>
                        )}
                        <span className="block text-[15px] font-medium leading-tight text-ink [overflow-wrap:anywhere]">
                          {a.address.street1}
                          {a.address.street2 ? `, ${a.address.street2}` : ""}
                        </span>
                        <span className="block text-[13px] text-mute-600">
                          {a.address.city}, {a.address.state} {a.address.zip}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1 text-[13px] text-mute-600">
                        {selected && <Check size={16} weight="bold" aria-hidden className="text-ink" />}
                        {a.orderCount === 0
                          ? t("recipient_address_own")
                          : t(a.orderCount === 1 ? "recipient_address_used_one" : "recipient_address_used_other", { count: a.orderCount })}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {value.method === "delivery" && (
            <div className="space-y-3">
              <Field label={t("fulfillment_place_label")} value={value.address.placeName ?? ""}
                onChange={(e) => setPlaceName(e.target.value)} />
              <AddressAutocomplete label={t("fulfillment_street1_placeholder")} value={value.address.street1}
                onChange={(street1, replaced) => {
                  if (!replaced) return editAddress(withTypedStreet(value.address, street1, typedPlace.current));
                  typedPlace.current = undefined;
                  const address: Address = { ...value.address, street1 };
                  delete address.placeName;
                  editAddress(address);
                }}
                onSelect={(address) => onChange({ ...latest.current, address: { ...address } })} />
              <Field label={t("fulfillment_street2_placeholder")} autoComplete="address-line2" value={value.address.street2 ?? ""}
                onChange={(e) => setAddress({ street2: e.target.value })} />
              <div className="grid grid-cols-[2fr_1fr_1.3fr] gap-3">
                <Field label={t("fulfillment_city_placeholder")} autoComplete="address-level2" value={value.address.city}
                  onChange={(e) => setAddress({ city: e.target.value })} />
                <Field label={t("fulfillment_state_placeholder")} autoComplete="address-level1" maxLength={2} value={value.address.state}
                  onChange={(e) => setAddress({ state: e.target.value.toUpperCase().slice(0, 2) })} />
                <Field label={t("fulfillment_zip_placeholder")} autoComplete="postal-code" inputMode="numeric" value={value.address.zip}
                  onChange={(e) => setAddress({ zip: e.target.value.replace(/\D/g, "").slice(0, 5) })} />
              </div>
            </div>
          )}
          <div className="@container">
            <div className="grid gap-3 @min-[400px]:grid-cols-2">
              <Field label={t("delivery_date_label")} type="date" value={value.window.date}
                onChange={(e) => onChange({ ...value, window: { ...value.window, date: e.target.value } })} />
              <Field
                label={t("delivery_time_label")}
                type="time"
                value={value.window.time ?? ""}
                onChange={(e) => {
                  const time = e.target.value; // "" when cleared, else "HH:MM"
                  onChange({
                    ...value,
                    window: {
                      ...value.window,
                      time: time || undefined,
                      // Keep the slot in sync so the run sheet / TV board still bucket.
                      slot: time ? slotForTime(time) : value.window.slot,
                    },
                  });
                }}
              />
            </div>
          </div>
          <Choices showLabel label={value.window.time ? t("slot_from_time_label") : t("slot_flexible_label")} value={value.window.slot}
            // Picking a window explicitly clears any exact time (goes flexible).
            onChange={(slot) => onChange({ ...value, window: { ...value.window, slot, time: undefined } })}
            options={SLOTS.map((s) => ({ id: s, label: to("slot." + s) }))} />
        </>
      )}

      <CardMessageField value={value.cardMessage} onChange={(cardMessage) => onChange({ ...value, cardMessage })}
        previous={previousCardMessage} messageLocale={messageLocale} />

      <div>
        <label className="flex min-h-11 w-fit cursor-pointer select-none items-center gap-3 text-[15px] text-ink">
          <input
            type="checkbox"
            checked={value.funeral ?? false}
            onChange={(e) => onChange({ ...value, funeral: e.target.checked })}
            aria-describedby={funeralHint}
            className="size-5 shrink-0 accent-rouge"
          />
          {t("funeral_label")}
        </label>
        <p id={funeralHint} className="pl-8 text-[13px] text-mute-600">{t("funeral_hint")}</p>
      </div>
      {value.funeral && value.method !== "in-store" && (
        <FuneralHomePicker
          address={value.address}
          onPick={(address) => onChange({ ...value, method: "delivery", address })}
          referral={referral}
          directory={funeralHomes}
        />
      )}
      {canRememberDate(value) && (
        <div>
          <Choices as="radio" showLabel label={t("remember_date_label")} value={value.rememberDate ?? "none"}
            onChange={(k) => onChange({ ...value, rememberDate: k === "none" ? null : k })}
            options={(["none", ...REMEMBER_KINDS] as const).map((k) => ({ id: k, label: t(`remember_date_${k}`) }))} />
          {value.rememberDate && (
            <p className="mt-1.5 text-[13px] text-mute-600">
              {t("remember_date_hint", { name: value.recipient.name.trim(), date: formatDateOnly(value.window.date, locale) })}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function buyerKey(count: number): "recipient_buyer_zero" | "recipient_buyer_one" | "recipient_buyer_other" {
  if (count === 0) return "recipient_buyer_zero";
  return count === 1 ? "recipient_buyer_one" : "recipient_buyer_other";
}

/**
 * Looks the recipient's phone up in the shop's history (past recipients, then
 * buyers). A known phone fills the name and, for a delivery, their address —
 * replacing only what an earlier lookup filled, never what staff typed.
 */
function useRecipientLookup(
  value: FulfillmentState,
  onChange: (v: FulfillmentState) => void,
): { known: RecipientProfile | null; isNew: boolean } {
  // `phone` records which number the answer is for, so a stale one is never shown.
  const [result, setResult] = useState<{ phone: string; recipient: RecipientProfile | null } | null>(null);
  // The lookup resolves after a debounce; read the freshest form state then.
  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };
  // What the last lookup wrote, so correcting the phone can replace it.
  const filled = useRef<{ name?: string; address?: Address }>({});
  const digits = value.recipient.phone.replace(/\D/g, "");
  const active = value.method !== "in-store" && digits.length >= 10;

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const handle = setTimeout(async () => {
      try {
        const res = await fetch(`/api/admin/recipients/lookup?phone=${encodeURIComponent(digits)}`);
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { found: boolean; recipient?: RecipientProfile };
        if (cancelled) return;
        const r = data.found ? data.recipient ?? null : null;
        setResult({ phone: digits, recipient: r });
        const { value: cur, onChange: emit } = latest.current;
        // Only what a lookup wrote (or an empty field) is the lookup's to change:
        // a corrected phone must not leave the previous person's name or address behind.
        const name = cur.recipient.name.trim();
        const ownsName = !name || name === filled.current.name;
        const ownsAddress =
          !cur.address.street1.trim() || (filled.current.address ? sameAddress(cur.address, filled.current.address) : false);
        const nextName = ownsName ? r?.name ?? "" : cur.recipient.name;
        const nextAddress: Address =
          cur.method === "delivery" && ownsAddress
            ? r?.lastAddress
              ? { ...r.lastAddress }
              : { street1: "", city: "", state: cur.address.state, zip: "", country: cur.address.country }
            : cur.address;
        if (ownsName) filled.current.name = r?.name || undefined;
        if (cur.method === "delivery" && ownsAddress) filled.current.address = r?.lastAddress;
        const nameChanged = nextName !== cur.recipient.name;
        const addressChanged = nextAddress !== cur.address && JSON.stringify(nextAddress) !== JSON.stringify(cur.address);
        if (nameChanged || addressChanged) {
          emit({
            ...cur,
            recipient: nameChanged ? { ...cur.recipient, name: nextName } : cur.recipient,
            address: addressChanged ? nextAddress : cur.address,
          });
        }
      } catch {
        // Lookup is a convenience; the form works without it.
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [active, digits]);

  const current = active && result?.phone === digits ? result : null;
  return { known: current?.recipient ?? null, isNew: current !== null && current.recipient === null };
}

/** Only a dated order for someone other than "the shop's own counter sale" has a day worth remembering. */
export function canRememberDate(f: FulfillmentState): boolean {
  return f.method !== "in-store" && !f.funeral && f.recipient.name.trim().length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(f.window.date);
}

export function toOrderFulfillment(f: FulfillmentState): OrderFulfillment {
  if (f.method === "in-store") {
    return { method: "in-store", recipient: f.recipient, cardMessage: f.cardMessage || undefined };
  }
  if (f.method === "pickup") {
    return { method: "pickup", recipient: f.recipient, window: f.window, cardMessage: f.cardMessage || undefined };
  }
  return {
    method: "delivery",
    recipient: f.recipient,
    address: f.address,
    window: f.window,
    cardMessage: f.cardMessage || undefined,
  };
}
