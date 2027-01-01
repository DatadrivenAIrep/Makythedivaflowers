// The order a director is putting together, before it is sent. It names a person who
// died and a relative's phone, so it lives only in this tab's sessionStorage: it goes
// when the order is sent and when they sign out, and stays if the session expires.
import { CARD_MESSAGE_MAX } from "@/lib/card-message-fit";
import { findDeliveryZoneByZip } from "@/lib/delivery-zones";
import { partnerPhone10 } from "@/lib/partner-phone";
import { MAX_DAYS_AHEAD } from "@/lib/partner-request-limits";
import type { PortalRequest } from "@/lib/partner-request-view";
import { addDaysStr, parseHhmm, shopDateStr, shopMinutesOfDay } from "@/lib/tv-slots";
import { PLACE_NAME_MAX } from "@/schemas/place-name";
import type { RequestInput, RequestLine } from "@/schemas/partner-request";
import type { Address } from "@/types/address";
import type { Locale } from "@/types/locale";

export const ORDER_STEPS = ["flowers", "delivery", "payer", "review"] as const;
export type OrderStep = (typeof ORDER_STEPS)[number];

/** Without the state: every ZIP we deliver to is in New York. */
export type DraftAddress = { placeName: string; street1: string; street2: string; city: string; zip: string };

export type OrderDraft = {
  step: OrderStep;
  lines: RequestLine[];
  recipientName: string;
  address: DraftAddress;
  date: string;
  time: string;
  cardMessage: string;
  payerName: string;
  payerPhone: string;
  payerLocale: Locale;
  consent: boolean;
  repeated: boolean;
  /**
   * The last send. A known key gives back the order it first made, so the key is
   * used again only for the very same `body`. `unsure`: nobody knows if it arrived.
   */
  attempt: OrderAttempt | null;
  /** An earlier version, different from this one, that went out or may have. */
  earlier: "unsure" | "sent" | null;
};
export type OrderAttempt = { key: string; body: string; unsure: boolean };

export function draftAddress(address: Address, placeName = address.placeName ?? ""): DraftAddress {
  return {
    placeName: placeName.slice(0, PLACE_NAME_MAX), street1: address.street1, street2: address.street2 ?? "",
    city: address.city, zip: address.zip.slice(0, 5),
  };
}

export function emptyDraft(address: DraftAddress, payerLocale: Locale): OrderDraft {
  return {
    step: "flowers", lines: [], recipientName: "", address, date: "", time: "", cardMessage: "",
    payerName: "", payerPhone: "", payerLocale, consent: false, repeated: false, attempt: null, earlier: null,
  };
}

/** Another day, and another permission to text: those are always asked again. */
export function draftFromRepeat({ address, ...repeat }: PortalRequest["repeat"]): OrderDraft {
  const from = draftAddress(address);
  return { ...emptyDraft(from, repeat.payerLocale), ...repeat, repeated: true };
}

/** Whether they have filled in anything. */
export function isStarted(d: OrderDraft): boolean {
  return d.lines.length > 0 || [d.recipientName, d.date, d.time, d.cardMessage, d.payerName, d.payerPhone].some((s) => s !== "");
}

/** Of everything the portal leaves in this tab: the orders and the chat. */
const PORTAL_PREFIX = "maky-portal-";
const PREFIX = `${PORTAL_PREFIX}order-2:`;
/** From before a draft said whose it was: nobody knows who may see it. */
const OWNERLESS = `${PORTAL_PREFIX}order-1:`;

/** `owner` comes from the server: colleagues share computers, and a tab outlives a session. */
const keyOf = (slug: string, owner: string) => `${PREFIX}${slug}:${owner}`;

function removeAll(prefix: string): void {
  const { sessionStorage } = window;
  Object.keys(sessionStorage).filter((k) => k.startsWith(prefix)).forEach((k) => sessionStorage.removeItem(k));
}

export function readDraft(slug: string, owner: string): OrderDraft | null {
  try {
    removeAll(OWNERLESS);
    return JSON.parse(window.sessionStorage.getItem(keyOf(slug, owner)) ?? "null") as OrderDraft | null;
  } catch {
    return null;
  }
}

export function saveDraft(slug: string, owner: string, draft: OrderDraft): void {
  try {
    window.sessionStorage.setItem(keyOf(slug, owner), JSON.stringify(draft));
  } catch {
    // Storage full or forbidden: the screen still holds it.
  }
}

/** Told to whatever is still on the screen, so that it does not save again. */
export const DRAFTS_CLEARED = "maky-portal-cleared";

export function clearDraft(slug: string, owner: string): void {
  try {
    window.sessionStorage.removeItem(keyOf(slug, owner));
  } catch {
    // Forbidden: nothing was kept either.
  }
}

/** All that is kept in this tab, for anyone and any funeral home, messages being written included. */
export function clearDrafts(): void {
  try {
    removeAll(PORTAL_PREFIX);
  } catch {
    // Forbidden: nothing was kept either.
  }
  window.dispatchEvent(new Event(DRAFTS_CLEARED));
}

type AddressField = Exclude<keyof DraftAddress, "placeName" | "street2">;
export type OrderField = "recipientName" | AddressField | "date" | "time" | "payerName" | "payerPhone" | "consent";
export type OrderProblem =
  | "need_name" | "need_street" | "need_city" | "need_zip" | "zip_far" | "need_date" | "date_past" | "date_far"
  | "need_time" | "time_past" | "need_phone" | "need_consent";
export type OrderProblems = Partial<Record<OrderField, OrderProblem>>;

const shorter = (text: string, min: number) => text.trim().length < min;

/** In the order of the screen. Days and hours are New York's. */
export function deliveryProblems(d: OrderDraft, now: Date): OrderProblems {
  const out: OrderProblems = {};
  if (shorter(d.recipientName, 2)) out.recipientName = "need_name";
  if (shorter(d.address.street1, 3)) out.street1 = "need_street";
  if (shorter(d.address.city, 2)) out.city = "need_city";
  if (!/^\d{5}$/.test(d.address.zip)) out.zip = "need_zip";
  else if (!findDeliveryZoneByZip(d.address.zip)) out.zip = "zip_far";
  const today = shopDateStr(now);
  const minutes = parseHhmm(d.time);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) out.date = "need_date";
  else if (d.date < today) out.date = "date_past";
  else if (d.date > addDaysStr(today, MAX_DAYS_AHEAD)) out.date = "date_far";
  if (minutes === null) out.time = "need_time";
  else if (d.date === today && minutes <= shopMinutesOfDay(now)) out.time = "time_past";
  return out;
}

export function payerProblems(d: OrderDraft): OrderProblems {
  const out: OrderProblems = {};
  if (shorter(d.payerName, 2)) out.payerName = "need_name";
  if (!partnerPhone10(d.payerPhone)) out.payerPhone = "need_phone";
  if (!d.consent) out.consent = "need_consent";
  return out;
}

export const hasTimePassed = (p: OrderProblems) => p.date === "date_past" || p.time === "time_past";

/**
 * How far they can get. A time that passes meanwhile does not count: it would throw
 * them out of the review without a word, and sending says it.
 */
export function furthestStep(d: OrderDraft, lines: RequestLine[], now: Date): OrderStep {
  if (lines.length === 0) return "flowers";
  if (Object.values(deliveryProblems(d, now)).some((p) => p !== "date_past" && p !== "time_past")) return "delivery";
  return Object.keys(payerProblems(d)).length > 0 ? "payer" : "review";
}

/** What is sent, but for the key and the total they confirm. */
export function requestBody(d: OrderDraft, lines: RequestLine[]): Omit<RequestInput, "clientKey" | "expectedTotalCents"> {
  const { placeName, street1, street2, city, zip } = d.address;
  const cardMessage = d.cardMessage.trim().slice(0, CARD_MESSAGE_MAX);
  return {
    lines,
    recipientName: d.recipientName.trim(),
    address: {
      street1: street1.trim(), ...(street2.trim() && { street2: street2.trim() }), city: city.trim(), state: "NY", zip, country: "US",
      ...(placeName.trim() && { placeName: placeName.trim() }),
    },
    date: d.date, time: d.time, ...(cardMessage && { cardMessage }),
    payerName: d.payerName.trim(), payerPhone: d.payerPhone.trim(), payerLocale: d.payerLocale, consent: true,
  };
}

/** Two drafts with the same signature are the same order. */
export const signatureOf = (d: OrderDraft, lines: RequestLine[]) => JSON.stringify(requestBody(d, lines));
