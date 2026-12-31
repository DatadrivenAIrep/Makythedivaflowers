import { it, expect } from "vitest";
import { saveError } from "@/components/admin/intake/save-errors";
import { intakeSchema } from "@/schemas/intake";
import es from "@/messages/es.json";
import en from "@/messages/en.json";

const address = { street1: "1 Main St", city: "Albertson", state: "NY", zip: "11507", country: "US" };
const valid = {
  source: "phone",
  customer: { phone: "(516) 555-0100", name: "Ana", email: "ana@example.com", messagingChannel: "sms", locale: "es", buyerAddress: address },
  fulfillment: { method: "delivery", recipient: { name: "Lola", phone: "5165550199" }, address, window: { date: "2099-05-10", slot: "midday" } },
  lines: [{ kind: "custom", title: "Corona", priceCents: 8000, qty: 1 }],
  totalsOverride: {},
  payment: { status: "pending" },
};
const refused = { errors: { formErrors: [], fieldErrors: { fulfillment: ["Invalid input"] } } };

it("the starting order is fine", () => expect(intakeSchema.safeParse(valid).success).toBe(true));

it.each([
  ["a short ZIP", { ...valid, fulfillment: { ...valid.fulfillment, address: { ...address, zip: "115" } } }, ["fulfillment_zip_placeholder"]],
  ["two things, in the order of the screen", { ...valid, fulfillment: { ...valid.fulfillment, address: { ...address, street1: "" }, recipient: { name: "Lola", phone: "516" } } },
    ["fulfillment_recipient_phone_placeholder", "fulfillment_street1_placeholder"]],
  ["a half-typed email", { ...valid, customer: { ...valid.customer, email: "ana@" } }, ["customer_email_placeholder"]],
  ["a buyer address with only its city", { ...valid, customer: { ...valid.customer, buyerAddress: { street1: "", city: "Roslyn", state: "NY", zip: "", country: "US" } } }, ["buyer_address_label"]],
  ["no date", { ...valid, fulfillment: { ...valid.fulfillment, window: { date: "", slot: "midday" } } }, ["delivery_date_label"]],
])("%s is named", (_, body, fields) => {
  expect(saveError(refused, body)).toEqual({ fields });
  for (const f of fields) for (const m of [es, en]) expect(m.admin_intake).toHaveProperty(f);
});

it.each(["account_invalid", "account_gift_card", "promo_invalid", "gift_card_invalid", "deposit_exceeds_total", "tax_exempt_cert_required", "partner_not_found", "event_order", "house_account"])(
  "%s has words in both languages", (code) => {
    expect(saveError({ errors: { formErrors: [code] } }, valid)).toEqual({ code });
    for (const m of [es, en]) expect(m.admin_intake.save_error).toHaveProperty(code);
  });

it.each([null, "x", {}, { errors: { formErrors: ["something_new"] } }])("%j falls back to plain words", (response) =>
  expect(saveError(response, valid)).toEqual({ code: "unknown" }));

it("a place name too long has its own words", () => {
  const body = { ...valid, fulfillment: { ...valid.fulfillment, address: { ...address, placeName: "x".repeat(81) } } };
  expect(saveError(refused, body)).toEqual({ code: "place_name_too_long" });
  for (const m of [es, en]) {
    expect(m.admin_intake.save_error).toHaveProperty("place_name_too_long");
    expect(m.admin_intake).toHaveProperty("fulfillment_place_label");
  }
});
