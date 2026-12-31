import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import OrderDetailDrawer from "@/components/admin/dashboard/OrderDetailDrawer";

vi.mock("next-intl", () => ({
  useTranslations: () => (k: string) => k,
  useLocale: () => "es",
}));

const order = {
  id: "o1", source: "web", locale: "es",
  fulfillment: { method: "delivery", recipient: { name: "Maria Lopez", phone: "5165550100" },
    address: { street1: "1 A", city: "Albertson", state: "NY", zip: "11507", country: "US" },
    window: { date: "2026-05-30", slot: "midday" },
    cardMessage: "Feliz cumple" },
  contact: { phone: "5165550100", email: "maria@example.com" },
  totals: { subtotalCents: 10000, deliveryCents: 1000, taxCents: 880, totalCents: 11880 },
  lines: [], status: "pending", paymentStatus: "pending",
  createdAt: "2026-05-25T10:00:00Z", updatedAt: "2026-05-25T10:00:00Z",
};

beforeEach(() => {
  vi.spyOn(global, "fetch").mockImplementation((input) => {
    const url = String(input);
    if (url.endsWith("/o1") && !url.includes("/ack")) {
      return Promise.resolve(new Response(JSON.stringify({ order, customer: null, messages: [] }), { status: 200 }));
    }
    return Promise.resolve(new Response("{}", { status: 200 }));
  });
});

it("fetches the order and renders the timeline + customer info", async () => {
  render(<OrderDetailDrawer orderId="o1" onClose={() => {}} onChanged={() => {}} />);
  await waitFor(() => expect(screen.getAllByText(/Maria Lopez/).length).toBeGreaterThan(0));
  expect(screen.getByText(/Feliz cumple/)).toBeInTheDocument();
  expect(screen.getByText(/Albertson/)).toBeInTheDocument();
  expect(screen.getAllByText(/\$118\.80/)).toHaveLength(2); // the header and the totals
});

it("calls /ack for unacknowledged web orders", async () => {
  render(<OrderDetailDrawer orderId="o1" onClose={() => {}} onChanged={() => {}} />);
  await waitFor(() => expect(screen.getAllByText(/Maria Lopez/).length).toBeGreaterThan(0));
  const calls = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.map((c) => String(c[0]));
  expect(calls.some((u) => u.endsWith("/o1/ack"))).toBe(true);
});

it("shows fulfillment-advance actions for an unpaid phone order", async () => {
  const phoneOrder = { ...order, id: "o2", source: "phone", status: "pending", paymentStatus: "pending" };
  vi.spyOn(global, "fetch").mockImplementation((input) => {
    const url = String(input);
    if (url.endsWith("/o2") && !url.includes("/ack")) {
      return Promise.resolve(new Response(JSON.stringify({ order: phoneOrder, customer: null, messages: [] }), { status: 200 }));
    }
    return Promise.resolve(new Response("{}", { status: 200 }));
  });
  render(<OrderDetailDrawer orderId="o2" onClose={() => {}} onChanged={() => {}} />);
  await waitFor(() => expect(screen.getAllByText(/Maria Lopez/).length).toBeGreaterThan(0));
  // payment-collection actions stay available for the unpaid order…
  expect(screen.getByRole("button", { name: /cash/ })).toBeInTheDocument();
  // …and fulfillment can be advanced even though it isn't paid yet.
  expect(screen.getByRole("button", { name: /prepare/ })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^delivered$/ })).toBeInTheDocument();
});

it("shows fulfillment-advance actions for an unpaid walk-in order", async () => {
  const walkInOrder = { ...order, id: "o3", source: "walk-in", status: "pending", paymentStatus: "pending" };
  vi.spyOn(global, "fetch").mockImplementation((input) => {
    const url = String(input);
    if (url.endsWith("/o3") && !url.includes("/ack")) {
      return Promise.resolve(new Response(JSON.stringify({ order: walkInOrder, customer: null, messages: [] }), { status: 200 }));
    }
    return Promise.resolve(new Response("{}", { status: 200 }));
  });
  render(<OrderDetailDrawer orderId="o3" onClose={() => {}} onChanged={() => {}} />);
  await waitFor(() => expect(screen.getAllByText(/Maria Lopez/).length).toBeGreaterThan(0));
  expect(screen.getByRole("button", { name: /cash/ })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /prepare/ })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^delivered$/ })).toBeInTheDocument();
});

it("closes on Esc", async () => {
  const onClose = vi.fn();
  render(<OrderDetailDrawer orderId="o1" onClose={onClose} onChanged={() => {}} />);
  await waitFor(() => expect(screen.getAllByText(/Maria Lopez/).length).toBeGreaterThan(0));
  fireEvent.keyDown(document, { key: "Escape" });
  expect(onClose).toHaveBeenCalled();
});

it("the header says whose it is, where it stands and how much", async () => {
  render(<OrderDetailDrawer orderId="o1" onClose={() => {}} onChanged={() => {}} />);
  const amount = await screen.findByTestId("order-amount");
  expect(amount).toHaveTextContent("$118.80");
  const tones = [...document.querySelectorAll("header [data-tone]")].map((e) => [e.textContent, e.getAttribute("data-tone")]);
  expect(tones).toEqual([["fulfillment_status.pending", "neutral"], ["payment_pending_dot", "attention"]]);
});

it("the detail reads in order, each block under its own heading", async () => {
  render(<OrderDetailDrawer orderId="o1" onClose={() => {}} onChanged={() => {}} />);
  await screen.findByTestId("order-amount");
  expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(
    ["contact", "delivery_section", "digital_card_title", "items", "totals", "status", "messages", "internal_notes", "history"]);
});

it("the edit form names its fields", async () => {
  render(<OrderDetailDrawer orderId="o1" onClose={() => {}} onChanged={() => {}} />);
  fireEvent.click(await screen.findByRole("button", { name: "edit" }));
  expect(screen.getAllByLabelText("phone")[0]).toHaveValue("5165550100");
  expect(screen.getAllByLabelText("email")[0]).toHaveValue("maria@example.com");
  expect(screen.getByRole("button", { name: "save_changes" })).toHaveAttribute("data-variant", "primary");
});

it.each(["edit", "invoice_send"])("%s opens in view even after scrolling down", async (button) => {
  render(<OrderDetailDrawer orderId="o1" onClose={() => {}} onChanged={() => {}} />);
  await screen.findByTestId("order-amount");
  const body = document.querySelector("[role=dialog] > header")!.nextElementSibling!;
  body.scrollTop = 900;
  fireEvent.click(screen.getByRole("button", { name: button }));
  expect(body.scrollTop).toBe(0);
});

it("shows the place name above the address and keeps it out of the map link", async () => {
  const placed = { ...order, fulfillment: { ...order.fulfillment, address: { ...order.fulfillment.address, placeName: "Fairchild Chapel", street2: "Room 2" } } };
  vi.spyOn(global, "fetch").mockImplementation(() =>
    Promise.resolve(new Response(JSON.stringify({ order: placed, customer: null, messages: [] }), { status: 200 })));
  render(<OrderDetailDrawer orderId="o1" onClose={() => {}} onChanged={() => {}} />);
  const place = await screen.findByText("Fairchild Chapel");
  const link = screen.getByRole("link", { name: "1 A, Room 2, Albertson, NY 11507" });
  expect(place.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(link.getAttribute("href")).not.toContain("Fairchild");
  expect(link.getAttribute("href")).not.toContain("Room");
});

it("no repite claves entre sus bloques", async () => {
  const logged = vi.spyOn(console, "error");
  render(<OrderDetailDrawer orderId="o1" onClose={() => {}} onChanged={() => {}} />);
  await waitFor(() => expect(screen.getByText(/Feliz cumple/)).toBeInTheDocument());
  expect(logged.mock.calls.filter(([message]) => String(message).includes("same key"))).toEqual([]);
  logged.mockRestore();
});

it("calls /ack for a funeral-home order", async () => {
  vi.spyOn(global, "fetch").mockImplementation((input) =>
    Promise.resolve(new Response(
      String(input).endsWith("/o4")
        ? JSON.stringify({ order: { ...order, id: "o4", source: "funeral-home", paymentStatus: "paid" }, customer: null, messages: [] })
        : "{}",
      { status: 200 },
    )));
  render(<OrderDetailDrawer orderId="o4" onClose={() => {}} onChanged={() => {}} />);
  await waitFor(() => expect(screen.getAllByText(/Maria Lopez/).length).toBeGreaterThan(0));
  const calls = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.map((c) => String(c[0]));
  expect(calls.some((u) => u.endsWith("/o4/ack"))).toBe(true);
});
