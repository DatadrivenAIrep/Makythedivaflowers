import { intakeSchema } from "@/schemas/intake";

/** What the server can refuse an order for, by name. Each has its words under `admin_intake.save_error`. */
const CODES = new Set([
  "account_invalid", "account_gift_card", "promo_invalid", "gift_card_invalid", "deposit_exceeds_total", "tax_exempt_cert_required",
  "partner_not_found", "event_order", "house_account",
]);

/** Each part of the order and the name staff see on it, in the order of the screen. */
const FIELDS: [path: string, label: string][] = [
  ["customer.phone", "customer_phone_placeholder"],
  ["customer.name", "customer_name_placeholder"],
  ["customer.email", "customer_email_placeholder"],
  ["customer.buyerAddress", "buyer_address_label"],
  ["customer", "section_customer"],
  ["fulfillment.recipient.phone", "fulfillment_recipient_phone_placeholder"],
  ["fulfillment.recipient.name", "fulfillment_recipient_name_placeholder"],
  ["fulfillment.address.placeName", "fulfillment_place_label"],
  ["fulfillment.address.street1", "fulfillment_street1_placeholder"],
  ["fulfillment.address.street2", "fulfillment_street2_placeholder"],
  ["fulfillment.address.city", "fulfillment_city_placeholder"],
  ["fulfillment.address.state", "fulfillment_state_placeholder"],
  ["fulfillment.address.zip", "fulfillment_zip_placeholder"],
  ["fulfillment.window.date", "delivery_date_label"],
  ["fulfillment.window.time", "delivery_time_label"],
  ["fulfillment.cardMessage", "card_message_label"],
  ["fulfillment", "section_fulfillment"],
  ["lines", "section_products"],
  ["giftCardCode", "gift_card_label"],
  ["", "section_payment"],
];

const labelFor = (path: string) => FIELDS.findIndex(([p]) => p === "" || path === p || path.startsWith(`${p}.`));

/**
 * Why an order was refused, in words staff can act on. The server's answer does
 * not say which field failed, so the same rules run again here over what was sent.
 */
export function saveError(response: unknown, body: unknown): { code: string } | { fields: string[] } {
  const code = (response as { errors?: { formErrors?: unknown[] } } | null)?.errors?.formErrors?.[0];
  if (typeof code === "string" && CODES.has(code)) return { code };
  const checked = intakeSchema.safeParse(body);
  if (checked.success) return { code: "unknown" };
  // A name too long has its own words; with anything else wrong, its field is just listed.
  if (checked.error.issues.every((i) => i.message === "place_name_too_long")) return { code: "place_name_too_long" };
  const found = new Set(checked.error.issues.map((i) => labelFor(i.path.join("."))));
  return { fields: [...found].sort((a, b) => a - b).map((i) => FIELDS[i][1]) };
}
