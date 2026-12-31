import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { localYmd } from "@/lib/format-datetime";
import PendingCard from "@/components/admin/dashboard/PendingCard";

vi.mock("next-intl", () => ({
  useTranslations: () => (k: string) => k,
  useLocale: () => "es",
}));

const baseOrder = {
  id: "do_xyz", source: "walk-in", locale: "es",
  fulfillment: { method: "delivery", recipient: { name: "Maria Lopez", phone: "5165550100" },
    address: { street1: "1 A", city: "Great Neck", state: "NY", zip: "11020", country: "US" },
    window: { date: "2026-05-25", slot: "afternoon" } },
  contact: { phone: "5165550100" },
  totals: { subtotalCents: 18000, deliveryCents: 2500, taxCents: 1640, totalCents: 22140 },
  lines: [], status: "pending", paymentStatus: "paid",
  createdAt: "2026-05-25T08:00:00Z", updatedAt: "2026-05-25T08:00:00Z",
};

it("renders the channel + customer + total", () => {
  render(<PendingCard order={{ ...baseOrder, source: "web" } as never} reason="web_unacknowledged" onAction={() => {}} onOpen={() => {}} />);
  expect(screen.getByText(/source_web/)).toBeInTheDocument();
  expect(screen.getByText("Maria Lopez")).toBeInTheDocument();
  expect(screen.getByText("$221.40")).toBeInTheDocument();
});

it("shows correct buttons for intake_unpaid_stale", () => {
  render(<PendingCard order={baseOrder as never} reason="intake_unpaid_stale" onAction={() => {}} onOpen={() => {}} />);
  expect(screen.getByRole("button", { name: /WhatsApp/i })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /action_resend_link/i })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /action_mark_paid/i })).toBeInTheDocument();
});

it("shows correct buttons for delivery_today_undispatched", () => {
  render(<PendingCard order={baseOrder as never} reason="delivery_today_undispatched" onAction={() => {}} onOpen={() => {}} />);
  expect(screen.getByRole("button", { name: /action_prepare/i })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /action_en_route/i })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /action_delivered/i })).toBeInTheDocument();
});

it("calls onOpen when clicking the card body", () => {
  const onOpen = vi.fn();
  render(<PendingCard order={baseOrder as never} reason="web_unacknowledged" onAction={() => {}} onOpen={onOpen} />);
  fireEvent.click(screen.getByTestId("pending-card-body"));
  expect(onOpen).toHaveBeenCalledWith("do_xyz");
});

it("calls onAction with the action id when clicking a button", () => {
  const onAction = vi.fn();
  render(<PendingCard order={baseOrder as never} reason="intake_unpaid_stale" onAction={onAction} onOpen={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: /action_mark_paid/i }));
  expect(onAction).toHaveBeenCalledWith("do_xyz", "mark_paid");
});

it.each([
  ["delivery_today_unpaid", "urgent", "action_mark_paid"],
  ["pickup_today_unpaid", "urgent", "action_mark_paid"],
  ["intake_unpaid_stale", "attention", "action_mark_paid"],
  ["delivery_today_undispatched", "attention", "action_delivered"],
  ["web_unacknowledged", "brand", "action_open_detail"],
] as const)("%s says why in words and has one main button", (reason, tone, main) => {
  const today = { ...baseOrder, fulfillment: { ...baseOrder.fulfillment, window: { date: localYmd(), slot: "afternoon" } } };
  const { container } = render(<PendingCard order={today as never} reason={reason} onAction={() => {}} onOpen={() => {}} />);
  expect(screen.getByText(`reason_${reason}`).closest("[data-tone]")).toHaveAttribute("data-tone", tone);
  expect([...container.querySelectorAll("[data-variant=primary]")].map((b) => b.textContent)).toEqual([main]);
});

it("an order with no photo and no phone shows the neutral flower and no call link", () => {
  const bare = { ...baseOrder, lines: [{ kind: "custom", title: "A medida", priceCents: 100, qty: 1 }],
    fulfillment: { ...baseOrder.fulfillment, recipient: { name: "Maria Lopez", phone: "" } } };
  const { container } = render(<PendingCard order={bare as never} reason="web_unacknowledged" onAction={() => {}} onOpen={() => {}} />);
  expect(screen.getByTestId("no-photo")).toBeInTheDocument();
  expect(container.querySelector("a[href^='tel:']")).toBeNull();
});

it("opens once from the recipient's name, which the keyboard can reach", () => {
  const onOpen = vi.fn();
  render(<PendingCard order={baseOrder as never} reason="web_unacknowledged" onAction={() => {}} onOpen={onOpen} />);
  fireEvent.click(screen.getByRole("button", { name: "Maria Lopez" }));
  expect(onOpen).toHaveBeenCalledTimes(1);
});

it("writes thousands with their comma", () => {
  const big = { ...baseOrder, totals: { ...baseOrder.totals, totalCents: 119315 } };
  render(<PendingCard order={big as never} reason="web_unacknowledged" onAction={() => {}} onOpen={() => {}} />);
  expect(screen.getByText("$1,193.15")).toBeInTheDocument();
});

it.each(["delivery_today_unpaid", "pickup_today_unpaid", "delivery_today_undispatched"] as const)(
  "%s doesn't say «today» about another day's order", (reason) => {
    render(<PendingCard order={baseOrder as never} reason={reason} onAction={() => {}} onOpen={() => {}} />);
    expect(screen.queryByText(`reason_${reason}`)).toBeNull();
    expect(screen.getByText(`reason_${reason.replace("_today", "")}`)).toBeInTheDocument();
  });

it("an unseen funeral-home order is not called a web order", async () => {
  render(<PendingCard order={{ ...baseOrder, source: "funeral-home" } as never} reason="web_unacknowledged" onAction={() => {}} onOpen={() => {}} />);
  expect(screen.getByText("reason_funeral_unacknowledged")).toBeInTheDocument();
  expect(screen.queryByText("reason_web_unacknowledged")).toBeNull();
  const es = (await import("@/messages/es.json")).default.admin_dashboard;
  const en = (await import("@/messages/en.json")).default.admin_dashboard;
  expect([es.reason_funeral_unacknowledged, en.reason_funeral_unacknowledged])
    .toEqual(["Pedido de funeraria nuevo", "New funeral home order"]);
});
