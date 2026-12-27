import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import PaymentBlock from "@/components/admin/intake/PaymentBlock";

vi.mock("next-intl", () => ({ useTranslations: () => (k: string) => k }));

describe("PaymentBlock", () => {
  it("says which payment is on, and nothing counts as paid until staff choose it", () => {
    render(<PaymentBlock value={{ status: "pending" }} onChange={() => {}} totalCents={10000} />);
    expect(screen.getByRole("button", { name: "payment_pending" })).toHaveAttribute("aria-pressed", "true");
    for (const method of ["payment_stripe", "payment_account"])
      expect(screen.getByRole("button", { name: method })).toHaveAttribute("aria-pressed", "false");
    // Twice: as the order's payment and as the deposit's method. Neither the first.
    expect(screen.getAllByRole("button", { name: "payment_cash" })[0]).toHaveAttribute("aria-pressed", "false");
  });

  it("a deposit as big as the total is marked on its own field", () => {
    render(<PaymentBlock value={{ status: "pending", deposit: { amountCents: 10000, method: "zelle" } }} onChange={() => {}} totalCents={10000} />);
    expect(screen.getByLabelText("deposit_label")).toHaveAccessibleDescription("deposit_too_big");
  });
});
