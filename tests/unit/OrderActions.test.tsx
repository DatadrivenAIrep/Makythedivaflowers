import { it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import OrderActions, { primaryStep } from "@/components/admin/dashboard/OrderActions";

vi.mock("next-intl", () => ({ useTranslations: () => (k: string) => k, useLocale: () => "es" }));

const base = {
  id: "o1", source: "phone", locale: "es", lines: [],
  fulfillment: { method: "delivery", recipient: { name: "Maria Lopez", phone: "" },
    address: { street1: "1 A", city: "Albertson", state: "NY", zip: "11507", country: "US" }, window: { date: "2026-05-30", slot: "midday" } },
  contact: { phone: "5165550100" },
  totals: { subtotalCents: 10000, deliveryCents: 0, discountCents: 0, tipCents: 0, taxCents: 0, totalCents: 10000 },
  status: "pending", paymentStatus: "pending", createdAt: "x", updatedAt: "x",
};
const pickup = { method: "pickup", recipient: { name: "Maria Lopez", phone: "" }, window: { date: "2026-05-30", slot: "midday" } };

function setup(over: object = {}, props: object = {}) {
  const fns = {
    onPay: vi.fn(), onResendLink: vi.fn(), onDeposit: vi.fn(async (): Promise<string | null> => null),
    onMoveToAccount: vi.fn(async () => null), onLeaveAccount: vi.fn(async () => null),
    onStatus: vi.fn(), onDelivered: vi.fn(), onRequestReview: vi.fn(async () => ({ ok: true, text: "review_sent" })), onCancel: vi.fn(async () => {}),
  };
  const view = render(<OrderActions order={{ ...base, ...over } as never} balanceCents={10000} canLeaveAccount={false} busy={false} {...fns} {...props} />);
  return { ...fns, ...view };
}

/** What the footer offered before the redesign, order by order. */
const ROWS: [string, object, object, string[], string[]][] = [
  ["pending, unpaid", {}, {}, ["cash", "zelle"],
    ["record_deposit", "resend_link", "move_to_account", "prepare", "out_for_delivery", "delivered", "whatsapp", "cancel_order"]],
  ["preparing, paid", { status: "preparing", paymentStatus: "paid" }, {}, ["delivered"], ["out_for_delivery", "whatsapp", "cancel_order"]],
  ["on account, not billed", { houseAccountId: "h1" }, { canLeaveAccount: true }, ["delivered"],
    ["remove_from_account", "prepare", "out_for_delivery", "whatsapp", "cancel_order"]],
  ["pickup, paid, pending", { fulfillment: pickup, paymentStatus: "paid" }, {}, ["picked_up"], ["prepare", "ready_for_pickup", "whatsapp", "cancel_order"]],
  ["delivered, paid", { status: "delivered", paymentStatus: "paid" }, {}, [], ["whatsapp", "request_review"]],
  ["canceled, refunded", { status: "canceled", paymentStatus: "refunded" }, {}, ["cash", "zelle"], ["resend_link", "whatsapp"]],
];

it.each(ROWS)("%s: every button is there, and only the next step stands out", (_n, order, props, primaries, others) => {
  const { container } = setup(order, props);
  const names = (els: Iterable<Element>) => [...els].map((e) => e.textContent).sort();
  expect(names(container.querySelectorAll("[data-variant=primary]"))).toEqual([...primaries].sort());
  expect(names(container.querySelectorAll("button, a"))).toEqual([...primaries, ...others].sort());
});

it("collects first, unless it is paid or goes to an account", () => {
  expect(primaryStep(base as never)).toBe("collect");
  expect(primaryStep({ ...base, paymentStatus: "paid" } as never)).toBe("deliver");
  expect(primaryStep({ ...base, houseAccountId: "h1" } as never)).toBe("deliver");
});

it("a deposit goes out in cents with its method, and the form closes", async () => {
  const { onDeposit } = setup();
  fireEvent.click(screen.getByRole("button", { name: "record_deposit" }));
  fireEvent.change(screen.getByLabelText("deposit_amount"), { target: { value: "25.50" } });
  fireEvent.click(screen.getByRole("button", { name: "card_terminal" }));
  fireEvent.click(screen.getByRole("button", { name: "save_deposit" }));
  expect(onDeposit).toHaveBeenCalledWith(2550, "card-terminal");
  await waitFor(() => expect(screen.queryByLabelText("deposit_amount")).toBeNull());
});

it("a refused deposit keeps the form open and says why", async () => {
  setup({}, { onDeposit: async () => "deposit_error_exceeds" });
  fireEvent.click(screen.getByRole("button", { name: "record_deposit" }));
  fireEvent.change(screen.getByLabelText("deposit_amount"), { target: { value: "999" } });
  fireEvent.click(screen.getByRole("button", { name: "save_deposit" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("deposit_error_exceeds");
  expect(screen.getByLabelText("deposit_amount")).toHaveValue("999");
});

it("canceling asks first, and a paid order can be marked refunded", async () => {
  const { onCancel } = setup({ paymentStatus: "paid" });
  fireEvent.click(screen.getByRole("button", { name: "cancel_order" }));
  expect(onCancel).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("cancel_reason_placeholder"), { target: { value: " llamó " } });
  fireEvent.click(screen.getByRole("checkbox", { name: "mark_refunded" }));
  fireEvent.click(screen.getByRole("button", { name: "confirm_cancel" }));
  expect(onCancel).toHaveBeenCalledWith({ refund: true, reason: "llamó" });
  await waitFor(() => expect(screen.queryByRole("button", { name: "confirm_cancel" })).toBeNull());
});
