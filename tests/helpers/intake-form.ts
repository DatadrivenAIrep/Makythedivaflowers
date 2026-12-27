import { screen, fireEvent, waitFor, within } from "@testing-library/react";
import { vi } from "vitest";
import { PRODUCTS } from "@/data/products";

const sellable = PRODUCTS.filter((p) => !("quoteOnly" in p));
export const ONE_SIZE = sellable.find((p) => p.variants.length === 1)!;
export const MANY_SIZES = sellable.find((p) => p.variants.length > 2)!;
export const CATALOG = [ONE_SIZE, MANY_SIZES];
export const PROMO_CENTS = 500;

type Answer = (init?: RequestInit) => Response | Promise<Response>;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** A quiet server: nobody is known, every save works. `answers` replaces an address by its start. */
export function stubServer(answers: Record<string, Answer> = {}) {
  const calm: Record<string, Answer> = {
    "/api/checkout/promo": () => json({ valid: true, code: "FALL10", discountCents: PROMO_CENTS }),
    "/api/admin/accounts/for-phone": () => json({ account: null }),
    "/api/admin/tax-exempt/default": () => json({ default: null, expired: false }),
    "/api/admin/funeral-homes": () => json({ homes: [], recent: [] }),
    "/api/admin/orders/drafts": () => json({ id: "dr_1" }, 201),
    "/api/admin/orders": () => json({ orderId: "do_1" }, 201),
  };
  const all = { ...calm, ...answers };
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = String(input);
    const key = Object.keys(all).filter((k) => url.startsWith(k)).sort((a, b) => b.length - a.length)[0];
    return key ? all[key](init) : json({ found: false });
  });
}

/** What went out to exactly this address, parsed. */
export function sent(url: string, method: string) {
  const calls = vi.mocked(globalThis.fetch).mock.calls.filter(([u, i]) => String(u) === url && i?.method === method);
  return calls.length ? JSON.parse(calls.at(-1)![1]!.body as string) : undefined;
}

/** A field by its written name, or by the hint inside it. `at` picks among repeated names. */
export function field(names: string | string[], at = 0): HTMLInputElement {
  const found = [names].flat().flatMap((n) => [...screen.queryAllByLabelText(n), ...screen.queryAllByPlaceholderText(n)]);
  const el = [...new Set(found)].at(at);
  if (!el) throw new Error(`no field ${names} at ${at}`);
  return el as HTMLInputElement;
}
export const type = (names: string | string[], value: string, at = 0) => fireEvent.change(field(names, at), { target: { value } });
export const press = (name: string | RegExp) => fireEvent.click(screen.getAllByRole("button", { name })[0]);
export const saveButton = () => screen.getByRole("button", { name: /^action_save(?!_draft)/ });

export function addCustomLine(title = "Corona", price = "80") {
  press(/products_add_custom/);
  type("products_custom_title_placeholder", title);
  type("products_custom_price_placeholder", price);
  type("products_custom_notes_placeholder", "Con lazo");
  press("products_custom_add");
}

/** Fills every part of the form, then settles on how it is handed over. Each way pays differently. */
export async function fillWholeOrder(method: "delivery" | "pickup" | "in-store") {
  press("channel_phone");
  type("customer_phone_placeholder", "(516) 555-0100");
  type("customer_name_placeholder", "Ana Pérez");
  type("customer_email_placeholder", "ana@example.com");
  press("channel_pref_whatsapp");
  fireEvent.click(screen.getByRole("radio", { name: "Español" }));
  type(["buyer_address_label", "buyer_address_placeholder"], "12 Willis Ave");
  type("fulfillment_city_placeholder", "Mineola", 0);
  type("fulfillment_zip_placeholder", "11501", 0);

  press("fulfillment_delivery");
  type("fulfillment_recipient_phone_placeholder", "5165550199");
  type("fulfillment_recipient_name_placeholder", "Lola");
  type("fulfillment_street1_placeholder", "1 Main St", -1);
  type("fulfillment_street2_placeholder", "Apt 2");
  type("fulfillment_city_placeholder", "Albertson", -1);
  type("fulfillment_state_placeholder", "ny", -1);
  type("fulfillment_zip_placeholder", "11507", -1);
  fireEvent.change(document.querySelector("input[type=date]")!, { target: { value: "2099-05-10" } });
  type("delivery_time_label", "15:30");
  type("card_message_placeholder", "Feliz día, mamá");
  fireEvent.click(screen.getByRole("radio", { name: "remember_date_birthday" }));

  press(new RegExp(ONE_SIZE.title.es));
  const size = MANY_SIZES.variants[1];
  press(new RegExp(`^${size.label.es}`));
  press(new RegExp(`^${size.label.es}`));
  addCustomLine();

  type(["promo.label", "promo.placeholder"], "fall10");
  press("promo.apply");
  await waitFor(() => screen.getByRole("button", { name: /promo\.remove/ }));

  if (method === "delivery") press("payment_zelle");
  if (method === "pickup") {
    press("fulfillment_pickup");
    type("deposit_label", "20");
    fireEvent.click(within(screen.getByRole("group", { name: "deposit_method" })).getByRole("button", { name: "payment_cash" }));
    type("gift_card_label", "DIVA-AAAA-BBBB");
  }
  if (method === "in-store") {
    press("fulfillment_in_store");
    fireEvent.click(screen.getByRole("checkbox", { name: "toggle" }));
    type(["cert", "intake_cert_placeholder"], "ST-119");
    press("payment_cash");
  }
}
