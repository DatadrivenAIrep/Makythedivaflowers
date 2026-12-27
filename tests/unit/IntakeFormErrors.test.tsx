import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";

vi.mock("next-intl", () => ({
  useTranslations: () => (k: string, v?: Record<string, unknown>) => (v ? `${k} ${Object.values(v).join(" ")}` : k),
  useLocale: () => "es",
}));
const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams(""),
}));

import IntakeForm from "@/components/admin/intake/IntakeForm";
import { money } from "@/components/admin/ui/money";
import { CATALOG, ONE_SIZE, addCustomLine, field, fillWholeOrder, press, saveButton, stubServer, type } from "../helpers/intake-form";

beforeEach(() => { vi.restoreAllMocks(); replace.mockReset(); });

describe("an order that can't be saved", () => {
  it.each([
    ["the connection is gone", () => Promise.reject(new TypeError("offline"))],
    ["the server fails halfway", () => new Response("Bad gateway", { status: 502 })],
  ])("when %s, it says it isn't sure and keeps everything typed", async (_, answer) => {
    stubServer({ "/api/admin/orders": answer });
    render(<IntakeForm products={CATALOG} />);
    await fillWholeOrder("delivery");
    fireEvent.click(saveButton());
    expect(await screen.findByRole("alert")).toHaveTextContent("save_error.offline");
    expect(field("fulfillment_recipient_name_placeholder")).toHaveValue("Lola");
    expect(saveButton()).toBeEnabled();
    expect(replace).not.toHaveBeenCalled();
  });

  it("when the server refuses it, it names what to correct", async () => {
    stubServer({ "/api/admin/orders": () => new Response(JSON.stringify({ errors: { formErrors: [], fieldErrors: { fulfillment: ["Invalid"] } } }), { status: 400 }) });
    render(<IntakeForm products={CATALOG} />);
    await fillWholeOrder("delivery");
    type("fulfillment_zip_placeholder", "115", -1);
    fireEvent.click(saveButton());
    expect(await screen.findByRole("alert")).toHaveTextContent(/save_error\.fields fulfillment_zip_placeholder$/);
  });
});

it("when the session has ended, it says to sign in, not to try again", async () => {
  stubServer({ "/api/admin/orders": () => new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 }) });
  render(<IntakeForm products={CATALOG} />);
  await fillWholeOrder("delivery");
  fireEvent.click(saveButton());
  expect(await screen.findByRole("alert")).toHaveTextContent("save_error.session");
  expect(field("fulfillment_recipient_name_placeholder")).toHaveValue("Lola");
});

describe("the amount on the save button", () => {
  const sameTotal = () => expect(saveButton()).toHaveTextContent(screen.getByTestId("order-total").textContent!);

  it("is the block's total: with a promo, a corrected amount and an exemption", async () => {
    stubServer();
    render(<IntakeForm products={CATALOG} />);
    await fillWholeOrder("delivery");
    sameTotal();
    const before = saveButton().textContent;
    fireEvent.click(screen.getByRole("button", { name: /^totals_subtotal/ }));
    const input = screen.getByRole("textbox", { name: "totals_subtotal" });
    fireEvent.change(input, { target: { value: "1000" } });
    fireEvent.blur(input);
    sameTotal();
    const corrected = saveButton().textContent;
    expect(corrected).not.toBe(before);
    fireEvent.click(screen.getByRole("checkbox", { name: "toggle" }));
    await waitFor(() => expect(saveButton().textContent).not.toBe(corrected));
    sameTotal();
  });

  it("isn't there without products, and says when delivery is still to be added", () => {
    stubServer();
    render(<IntakeForm products={CATALOG} />);
    expect(saveButton()).toHaveTextContent(/^action_save$/);
    addCustomLine();
    expect(saveButton()).toHaveTextContent("action_save_plus_delivery");
    press("fulfillment_pickup");
    expect(saveButton()).toHaveTextContent(/^action_save · \$/);
  });

  it("is the block's total also when a price changed while the panel was open", () => {
    stubServer();
    // The page brings today's price; the layout around it may still hold yesterday's.
    const dearer = { ...ONE_SIZE, variants: ONE_SIZE.variants.map((v) => ({ ...v, priceCents: v.priceCents + 2000 })) };
    render(<IntakeForm products={[dearer]} />);
    press("fulfillment_pickup");
    fireEvent.click(screen.getByRole("button", { name: new RegExp(ONE_SIZE.title.es) }));
    sameTotal();
    expect(within(screen.getByRole("listitem")).getByText(money(dearer.variants[0].priceCents))).toBeInTheDocument();
  });
});
