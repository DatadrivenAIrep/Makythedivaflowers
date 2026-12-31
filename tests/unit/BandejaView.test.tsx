import { it, expect, vi, afterEach, beforeEach } from "vitest";
import { cleanup, render, screen, waitFor, fireEvent } from "@testing-library/react";
import BandejaView from "@/components/admin/dashboard/BandejaView";

vi.mock("next-intl", () => ({
  useTranslations: () => (k: string, v?: Record<string, unknown>) => (v ? `${k}:${JSON.stringify(v)}` : k),
  useLocale: () => "es",
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/es/admin/dashboard",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/nav/LocaleSwitcher", () => ({ LocaleSwitcher: () => null }));

const order = {
  id: "do_abc123", source: "phone", locale: "es", lines: [],
  fulfillment: { method: "pickup", recipient: { name: "Maria Lopez", phone: "5165550100" }, window: { date: "2026-05-25", slot: "afternoon" } },
  contact: { phone: "5165550100" },
  totals: { subtotalCents: 1000, deliveryCents: 0, discountCents: 0, tipCents: 0, taxCents: 0, totalCents: 1000 },
  status: "pending", paymentStatus: "pending",
  createdAt: "2026-05-25T08:00:00Z", updatedAt: "2026-05-25T08:00:00Z",
};
const pending = { orderId: order.id, reason: "pickup_today_unpaid", order };
const failed = () => new Response("", { status: 500 });

/** Everything loaded: 1 pending, 5 deliveries, $412.50 owed, 2 unread SMS, 1 activity row. */
const ROUTES: Record<string, () => Response> = {
  "/orders/queue": () => Response.json({ items: [pending], deliveriesToday: 5, generatedAt: "x" }),
  "/orders/feed": () => Response.json({ events: [{ kind: "created", orderId: "do_feed", at: "2026-05-25T08:00:00Z", label: "Orden de Ana" }] }),
  "/orders/receivables": () => Response.json({ items: [], totalCents: 41250 }),
  "/attention": () => Response.json({ items: [{ kind: "sms", id: "s1", createdAt: "2026-05-25T08:00:00Z", label: "SMS · Ana", preview: "hola", count: 2, conversationKey: "k" }], generatedAt: "x" }),
};
function mockRoutes(over: Record<string, () => Response> = {}) {
  const routes = { ...ROUTES, ...over };
  return vi.spyOn(global, "fetch").mockImplementation(async (input) => {
    const hit = Object.keys(routes).find((r) => String(input).includes(r));
    return hit ? routes[hit]() : Response.json({ order, customer: null, messages: [] });
  });
}
const stat = (id: string) => screen.getByTestId(`stat-${id}`);

beforeEach(() => { localStorage.clear(); });
// Unmount first: a card still on screen would keep asking the server after its fake is gone.
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it("shows the four figures", async () => {
  mockRoutes();
  render(<BandejaView locale="es" />);
  await waitFor(() => expect(stat("pending")).toHaveTextContent(/^1$/));
  expect(stat("deliveries")).toHaveTextContent(/^5$/);
  await waitFor(() => expect(stat("receivables")).toHaveTextContent("$412.50"));
  expect(stat("messages")).toHaveTextContent(/^2$/);
});

it("shows a real zero as 0", async () => {
  mockRoutes({
    "/orders/queue": () => Response.json({ items: [], deliveriesToday: 0, generatedAt: "x" }),
    "/attention": () => Response.json({ items: [], generatedAt: "x" }),
  });
  render(<BandejaView locale="es" />);
  await waitFor(() => expect(stat("pending")).toHaveTextContent(/^0$/));
  expect(stat("deliveries")).toHaveTextContent(/^0$/);
  expect(stat("messages")).toHaveTextContent(/^0$/);
});

it("says — and never 0 for what could not load, and offers to retry", async () => {
  const fetchMock = mockRoutes({ "/orders/queue": failed, "/orders/receivables": failed });
  render(<BandejaView locale="es" />);
  expect(await screen.findByRole("alert")).toHaveTextContent("offline_notice");
  for (const id of ["pending", "deliveries", "receivables", "messages"]) expect(stat(id)).toHaveTextContent(/^—$/);
  const before = fetchMock.mock.calls.length;
  fireEvent.click(screen.getByRole("button", { name: "retry" }));
  await waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThan(before));
});

it("reads in the phone's order: pending, messages, requests, receivables, activity", async () => {
  mockRoutes();
  render(<BandejaView locale="es" />);
  await waitFor(() => expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent))
    .toEqual(["pending", "sms_widget_title", "new_requests", "receivables", "feed"]));
});

it("remembers that the sound is off", async () => {
  mockRoutes();
  render(<BandejaView locale="es" />);
  fireEvent.click(screen.getByRole("button", { name: "mute" }));
  expect(localStorage.getItem("diva_dashboard_muted")).toBe("1");
  expect(screen.getByRole("button", { name: "unmute" })).toBeInTheDocument();
});

it("«Marcar pagado» still records cash", async () => {
  const fetchMock = mockRoutes();
  render(<BandejaView locale="es" />);
  fireEvent.click(await screen.findByRole("button", { name: "action_mark_paid" }));
  await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => init?.method === "PATCH")).toBe(true));
  const [url, init] = fetchMock.mock.calls.find(([, i]) => i?.method === "PATCH")!;
  expect(url).toBe("/api/admin/orders/do_abc123/payment");
  expect(init?.body).toBe(JSON.stringify({ method: "cash" }));
});

it("an activity row opens that order", async () => {
  const fetchMock = mockRoutes();
  render(<BandejaView locale="es" />);
  fireEvent.click(await screen.findByRole("button", { name: /Orden de Ana/ }));
  expect(await screen.findByRole("dialog")).toBeInTheDocument();
  expect(fetchMock.mock.calls.some(([u]) => String(u).endsWith("/api/admin/orders/do_feed"))).toBe(true);
});

it("never says all is well before it has been able to look", async () => {
  mockRoutes({ "/orders/queue": failed });
  render(<BandejaView locale="es" />);
  await screen.findByRole("alert");
  for (const calm of ["all_caught_up", "sms_widget_empty", "no_new_requests", "no_recent_activity"]) {
    expect(screen.queryByText(calm)).toBeNull();
  }
});

it("retrying, and marking a card paid, bring «Por cobrar» up to date too", async () => {
  const fetchMock = mockRoutes({ "/orders/queue": failed, "/orders/receivables": failed });
  const asked = () => fetchMock.mock.calls.filter(([u]) => String(u).includes("/orders/receivables")).length;
  render(<BandejaView locale="es" />);
  await screen.findByRole("alert");
  await waitFor(() => expect(asked()).toBe(1));
  mockRoutes(); // the connection is back
  fireEvent.click(screen.getByRole("button", { name: "retry" }));
  await waitFor(() => expect(stat("receivables")).toHaveTextContent("$412.50"));
  mockRoutes({ "/orders/receivables": () => Response.json({ items: [], totalCents: 40250 }) });
  fireEvent.click(await screen.findByRole("button", { name: "action_mark_paid" }));
  await waitFor(() => expect(stat("receivables")).toHaveTextContent("$402.50"));
});

it("a funeral home's unpaid order is among the new requests and opens that home", async () => {
  mockRoutes({
    "/attention": () => Response.json({ items: [{
      kind: "partner_request", id: "partner_request:r1", createdAt: "2026-05-25T08:00:00Z",
      label: "Sin pagar · Funeraria Uno · hoy 2:00 p.m.", href: "/admin/funeral-homes/fh_1",
    }], generatedAt: "x" }),
  });
  render(<BandejaView locale="es" />);
  expect(await screen.findByRole("link", { name: "Sin pagar · Funeraria Uno · hoy 2:00 p.m." })).toHaveAttribute("href", "/es/admin/funeral-homes/fh_1");
  expect(screen.queryByText("no_new_requests")).toBeNull();
});
