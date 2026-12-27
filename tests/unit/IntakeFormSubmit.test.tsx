import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";

vi.mock("next-intl", () => ({
  useTranslations: () => (k: string, v?: Record<string, unknown>) => (v ? `${k} ${Object.values(v).join(" ")}` : k),
  useLocale: () => "es",
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(""),
}));

import IntakeForm from "@/components/admin/intake/IntakeForm";
import { CATALOG, MANY_SIZES, ONE_SIZE, PROMO_CENTS, fillWholeOrder, press, saveButton, sent, stubServer } from "../helpers/intake-form";

/**
 * What an order sends, field by field. Written by hand from the form's rules
 * before its redesign, so a change of looks can never change an order.
 */
const customer = {
  phone: "(516) 555-0100", name: "Ana Pérez", email: "ana@example.com", messagingChannel: "whatsapp", locale: "es",
  buyerAddress: { street1: "12 Willis Ave", city: "Mineola", state: "NY", zip: "11501", country: "US" },
};
const recipient = { name: "Lola", phone: "5165550199" };
const address = { street1: "1 Main St", street2: "Apt 2", city: "Albertson", state: "NY", zip: "11507", country: "US" };
const when = { date: "2099-05-10", slot: "afternoon", time: "15:30" };
const cardMessage = "Feliz día, mamá";
const lines = [
  { kind: "catalog", productId: ONE_SIZE.id, variantId: ONE_SIZE.variants[0].id, addOnIds: [], qty: 1 },
  { kind: "catalog", productId: MANY_SIZES.id, variantId: MANY_SIZES.variants[1].id, addOnIds: [], qty: 2 },
  { kind: "custom", title: "Corona", priceCents: 8000, designerNotes: "Con lazo", qty: 1 },
];
const common = { source: "phone", customer, lines, totalsOverride: { discountCents: PROMO_CENTS }, promoCode: "FALL10" };

const EXPECTED: Record<string, unknown> = {
  delivery: {
    ...common, rememberDate: "birthday", payment: { status: "paid", method: "zelle" },
    fulfillment: { method: "delivery", recipient, address, window: when, cardMessage },
  },
  pickup: {
    ...common, rememberDate: "birthday", giftCardCode: "DIVA-AAAA-BBBB",
    payment: { status: "pending", deposit: { amountCents: 2000, method: "cash" } },
    fulfillment: { method: "pickup", recipient, window: when, cardMessage },
  },
  "in-store": {
    ...common, taxExempt: { taxExempt: true, cert: "ST-119" }, payment: { status: "paid", method: "cash" },
    fulfillment: { method: "in-store", recipient, cardMessage },
  },
};

const EXPECTED_DRAFT = {
  version: 1, channel: "phone", customer, lines,
  fulfillment: { method: "delivery", recipient, address, window: when, cardMessage, funeral: false, rememberDate: "birthday" },
  override: { discountCents: PROMO_CENTS }, giftCardCode: "", promoCode: "FALL10", payment: { status: "paid", method: "zelle" },
};

beforeEach(() => vi.restoreAllMocks());

describe("what the order form sends", () => {
  it.each(["delivery", "pickup", "in-store"] as const)("a full %s order sends exactly this", async (method) => {
    stubServer();
    render(<IntakeForm products={CATALOG} />);
    await fillWholeOrder(method);
    fireEvent.click(saveButton());
    await waitFor(() => expect(sent("/api/admin/orders", "POST")).toBeDefined());
    expect(sent("/api/admin/orders", "POST")).toEqual(EXPECTED[method]);
  });

  it("a draft keeps every field, and once resumed sends the same order", async () => {
    stubServer();
    render(<IntakeForm products={CATALOG} />);
    await fillWholeOrder("delivery");
    press("action_save_draft");
    await waitFor(() => expect(sent("/api/admin/orders/drafts", "POST")).toBeDefined());
    const draft = sent("/api/admin/orders/drafts", "POST");
    expect(draft).toEqual({
      payload: EXPECTED_DRAFT, label: "Ana Pérez", itemCount: 4,
      totalCents: ONE_SIZE.variants[0].priceCents + 2 * MANY_SIZES.variants[1].priceCents + 8000,
    });

    cleanup();
    const row = { id: "dr_1", label: draft.label, itemCount: 4, totalCents: draft.totalCents, createdAt: "2026-07-31T10:00:00Z", updatedAt: "2026-07-31T10:00:00Z" };
    stubServer({
      "/api/admin/orders/drafts": () => new Response(JSON.stringify({ drafts: [row] })),
      "/api/admin/orders/drafts/dr_1": () => new Response(JSON.stringify({ draft: { ...row, payload: draft.payload } })),
    });
    render(<IntakeForm products={CATALOG} />);
    press("drafts_button");
    fireEvent.click(await screen.findByRole("button", { name: "draft_resume" }));
    await waitFor(() => expect(saveButton()).toBeEnabled());
    fireEvent.click(saveButton());
    await waitFor(() => expect(sent("/api/admin/orders", "POST")).toEqual(EXPECTED.delivery));
  });
});
