import { describe, it, expect, vi, beforeEach, type MockInstance } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import type { Order } from "@/types/order";

vi.mock("next-intl", () => ({
  useTranslations: () => (k: string, v?: Record<string, unknown>) => (v ? `${k} ${JSON.stringify(v)}` : k),
  useLocale: () => "es",
}));
const { replace, address } = vi.hoisted(() => ({ replace: vi.fn(), address: { search: "" } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams(address.search),
}));
vi.mock("@/components/admin/dashboard/DashboardShell", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/admin/dashboard/OrderDetailDrawer", () => ({
  default: ({ orderId }: { orderId: string }) => <div data-testid="drawer">{orderId}</div>,
}));

import LedgerView from "@/components/admin/dashboard/LedgerView";

const order = (id: string, name: string, over: Partial<Order> = {}): Order => ({
  id, source: "walk-in", locale: "es", lines: [],
  fulfillment: { method: "pickup", recipient: { name, phone: "5165550100" }, window: { date: "2026-10-16", slot: "midday" } },
  contact: { phone: "5165550100" },
  totals: { subtotalCents: 6000, deliveryCents: 0, discountCents: 0, tipCents: 0, taxCents: 0, totalCents: 6000 },
  status: "pending", paymentStatus: "pending",
  createdAt: "2026-10-15T15:00:00Z", updatedAt: "2026-10-15T15:00:00Z",
  ...over,
});
const page = (orders: Order[], nextCursor: string | null = null) =>
  new Response(JSON.stringify({ orders, nextCursor, approxTotal: orders.length, hiddenCount: 0 }));

let fetchMock: MockInstance<typeof fetch>;
beforeEach(() => {
  vi.restoreAllMocks();
  replace.mockReset();
  address.search = "";
  fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async () => page([order("o1", "Ana")]));
});
const asked = () => fetchMock.mock.calls.map(([u]) => new URL(String(u), "http://x").searchParams);

describe("LedgerView", () => {
  it("a failed search says so instead of «nothing matches», and can be retried", async () => {
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 500 }));
    render(<LedgerView locale="es" />);
    expect(screen.queryByText("empty")).toBeNull(); // not before there is an answer either
    expect(await screen.findByRole("alert")).toHaveTextContent("load_error");
    expect(screen.queryByText("empty")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "retry" }));
    expect(await screen.findByRole("button", { name: "Ana" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("if «load more» fails, the orders already there stay, and the retry asks for the same page", async () => {
    fetchMock.mockResolvedValueOnce(page([order("o1", "Ana")], "cur1")).mockRejectedValueOnce(new TypeError("offline"));
    render(<LedgerView locale="es" />);
    fireEvent.click(await screen.findByRole("button", { name: "load_more" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ana" })).toBeInTheDocument();
    fetchMock.mockResolvedValueOnce(page([order("o2", "Berta")]));
    fireEvent.click(screen.getByRole("button", { name: "retry" }));
    expect(await screen.findByRole("button", { name: "Berta" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ana" })).toBeInTheDocument();
    expect(asked().at(-1)!.get("cursor")).toBe("cur1");
  });

  it("orders of the previous search don't pass for the new one when it fails", async () => {
    render(<LedgerView locale="es" />);
    await screen.findByRole("button", { name: "Ana" });
    fetchMock.mockRejectedValueOnce(new TypeError("offline"));
    fireEvent.click(screen.getByRole("button", { name: "30d" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ana" })).toBeNull();
  });

  it("two quick ticks both count, before the address changes", async () => {
    const view = render(<LedgerView locale="es" />);
    await screen.findByRole("button", { name: "Ana" });
    fireEvent.click(screen.getByRole("button", { name: "payment" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "payment_status.paid" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "payment_status.pending" }));
    const last = new URL(replace.mock.lastCall![0], "http://x").searchParams;
    expect(last.getAll("paymentStatus")).toEqual(["paid", "pending"]);
    // The address catches up one step at a time: the older step must not undo the newer.
    for (const [url] of replace.mock.calls) {
      address.search = String(url).split("?")[1];
      await act(async () => view.rerender(<LedgerView locale="es" />));
      expect(screen.getByRole("button", { name: "payment: 2" })).toBeInTheDocument();
    }
    expect(asked().at(-1)!.getAll("paymentStatus")).toEqual(["paid", "pending"]);
  });

  it("follows the address when it changes from outside", async () => {
    const view = render(<LedgerView locale="es" />);
    await screen.findByRole("button", { name: "Ana" });
    address.search = "paymentStatus=paid&showHidden=1";
    await act(async () => view.rerender(<LedgerView locale="es" />));
    expect(screen.getByRole("button", { name: "payment: payment_status.paid" })).toBeInTheDocument();
    expect(asked().at(-1)!.get("paymentStatus")).toBe("paid");
    expect(asked().at(-1)!.has("hideInactive")).toBe(false);
  });

  it("ticking selects without opening; the name opens", async () => {
    render(<LedgerView locale="es" />);
    fireEvent.click(await screen.findByRole("checkbox", { name: /bulk_select_one/ }));
    expect(screen.getByRole("region", { name: "bulk_region" })).toBeInTheDocument();
    expect(screen.queryByTestId("drawer")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ana" }));
    expect(screen.getByTestId("drawer")).toHaveTextContent("o1");
  });

  it("an order on a house account reads «on account», not «pending»", async () => {
    fetchMock.mockResolvedValueOnce(page([order("o1", "Ana", { houseAccountId: "ha_1" })]));
    render(<LedgerView locale="es" />);
    expect(await screen.findByText("on_account_short")).toBeInTheDocument();
  });
});
