import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PromosView from "@/components/admin/promos/PromosView";
import type { PromoListItem } from "@/lib/promo";

vi.mock("next-intl", () => ({ useTranslations: () => (k: string) => k }));

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ promos: [] }) });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const promo = (over: Partial<PromoListItem> = {}): PromoListItem => ({
  id: "promo_1",
  code: "WELCOME10",
  kind: "percent",
  value: 10,
  firstOrderOnly: false,
  active: true,
  createdAt: "2026-09-01T00:00:00Z",
  updatedAt: "2026-09-01T00:00:00Z",
  redemptionCount: 0,
  discountedCents: 0,
  ...over,
});

describe("PromosView", () => {
  it("lists a code with its usage and money discounted", () => {
    render(
      <PromosView
        initialPromos={[promo({ redemptionCount: 3, discountedCents: 6000 })]}
        locale="en"
      />,
    );
    const row = screen.getByText("WELCOME10").closest("tr")!;
    expect(within(row).getByText("10%")).toBeInTheDocument();
    expect(within(row).getByText("3")).toBeInTheDocument();
    expect(within(row).getByText("$60.00")).toBeInTheDocument();
  });

  it("spells out the rules attached to a code", () => {
    render(
      <PromosView
        initialPromos={[
          promo({ minSubtotalCents: 7500, maxRedemptions: 50, firstOrderOnly: true }),
        ]}
        locale="en"
      />,
    );
    const row = screen.getByText("WELCOME10").closest("tr")!;
    expect(row.textContent).toContain("$75");
    expect(row.textContent).toContain("50");
    expect(row.textContent).toContain("rule_first_order");
  });

  it("shows a fixed-amount code in dollars, not cents", () => {
    render(<PromosView initialPromos={[promo({ kind: "fixed", value: 2000 })]} locale="en" />);
    // 2000 cents must read as $20, never as "2000".
    expect(screen.getByText("$20")).toBeInTheDocument();
    expect(screen.queryByText("2000")).not.toBeInTheDocument();
  });

  it("deactivates a code through the API", async () => {
    const user = userEvent.setup();
    render(<PromosView initialPromos={[promo()]} locale="en" />);
    await user.click(screen.getByRole("switch", { name: "WELCOME10" }));

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/admin/promos/promo_1");
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(init.body)).toEqual({ active: false });
  });

  it("sends a percent code as a whole number and a fixed code in cents", async () => {
    const user = userEvent.setup();
    render(<PromosView initialPromos={[]} locale="en" />);

    await user.type(screen.getByLabelText("field_code"), "SAVE20");
    await user.selectOptions(screen.getByLabelText("field_kind"), "fixed");
    const amount = screen.getByLabelText("field_amount");
    await user.clear(amount);
    await user.type(amount, "20");
    await user.type(screen.getByLabelText("field_min_subtotal"), "75");
    await user.click(screen.getByRole("button", { name: "create_cta" }));

    const [, init] = fetchMock.mock.calls[0];
    expect(JSON.parse(init.body)).toMatchObject({
      code: "SAVE20",
      kind: "fixed",
      value: 2000,
      minSubtotalCents: 7500,
    });
  });

  it("tells the owner when the code already exists", async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ errors: { formErrors: ["duplicate_code"] } }),
    });
    render(<PromosView initialPromos={[]} locale="en" />);

    await user.type(screen.getByLabelText("field_code"), "DUP");
    await user.click(screen.getByRole("button", { name: "create_cta" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("error_duplicate");
  });

  it("shows an empty state when there are no codes", () => {
    render(<PromosView initialPromos={[]} locale="en" />);
    expect(screen.getByText("empty")).toBeInTheDocument();
  });

  const answer = (body: unknown, ok = true) => ({ ok, status: ok ? 200 : 500, json: async () => body });
  const patches = () => fetchMock.mock.calls.filter(([, init]) => init?.method === "PATCH");
  const createCode = async (user: ReturnType<typeof userEvent.setup>, code: string) => {
    await user.type(screen.getByLabelText("field_code"), code);
    await user.click(screen.getByRole("button", { name: "create_cta" }));
  };

  it.each([
    ["the server refuses", () => fetchMock.mockResolvedValueOnce(answer({}, false))],
    ["there is no connection", () => fetchMock.mockRejectedValueOnce(new Error("offline"))],
  ])("a code that could not be switched off stays on, and says so: %s", async (_why, fail) => {
    const user = userEvent.setup();
    render(<PromosView initialPromos={[promo()]} locale="en" />);
    fail();
    await user.click(screen.getByRole("switch", { name: "WELCOME10" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("toggle_error_on");
    expect(screen.getByRole("switch", { name: "WELCOME10" })).toBeChecked();
  });

  it("switched off, but the list did not come back: shows it off and keeps the table", async () => {
    const user = userEvent.setup();
    render(<PromosView initialPromos={[promo({ redemptionCount: 3 })]} locale="en" />);
    fetchMock.mockResolvedValueOnce(answer({ promo: { ...promo(), active: false } })).mockResolvedValueOnce(answer({}, false));
    await user.click(screen.getByRole("switch", { name: "WELCOME10" }));
    await waitFor(() => expect(screen.getByRole("switch", { name: "WELCOME10" })).not.toBeChecked());
    expect(within(screen.getByText("WELCOME10").closest("tr")!).getByText("3")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("two quick presses send one change", async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation(() => new Promise(() => {}));
    render(<PromosView initialPromos={[promo()]} locale="en" />);
    await user.dblClick(screen.getByRole("switch", { name: "WELCOME10" }));
    expect(patches()).toHaveLength(1);
  });

  it("created, but the list did not come back: never says the code was not created", async () => {
    const user = userEvent.setup();
    render(<PromosView initialPromos={[]} locale="en" />);
    fetchMock.mockResolvedValueOnce(answer({ promo: promo({ id: "p2", code: "NEW" }) })).mockRejectedValueOnce(new Error("offline"));
    await createCode(user, "NEW");
    expect(await screen.findByRole("switch", { name: "NEW" })).toBeInTheDocument();
    expect(screen.queryByText("error_generic")).toBeNull();
    expect(screen.getByLabelText("field_code")).toHaveValue("");
  });

  it("a code that was not created keeps what was typed", async () => {
    const user = userEvent.setup();
    render(<PromosView initialPromos={[]} locale="en" />);
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    await createCode(user, "NEW");
    expect(await screen.findByRole("alert")).toHaveTextContent("error_generic");
    expect(screen.getByLabelText("field_code")).toHaveValue("NEW");
  });

  it("a code's note is in sight", () => {
    render(<PromosView initialPromos={[promo({ note: "Tarjeta de la tienda" })]} locale="en" />);
    expect(screen.getByText("Tarjeta de la tienda")).toBeInTheDocument();
  });

  it("free delivery is said in full", () => {
    render(<PromosView initialPromos={[promo({ kind: "free_delivery", value: 0 })]} locale="es" />);
    expect(within(screen.getByText("WELCOME10").closest("tr")!).getByText("Envío gratis")).toBeInTheDocument();
  });
});
