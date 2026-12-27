import { it, expect, vi, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import BandejaView from "@/components/admin/dashboard/BandejaView";

vi.mock("next-intl", () => ({
  useTranslations: () => (k: string, v?: Record<string, unknown>) => (v ? `${k}:${JSON.stringify(v)}` : k),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/es/admin/dashboard",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/nav/LocaleSwitcher", () => ({ LocaleSwitcher: () => null }));

/** `queue` answers the queue route; every other route answers empty. */
function mockRoutes(queue: () => Response) {
  vi.spyOn(global, "fetch").mockImplementation(async (input) => {
    const url = String(input);
    if (url.includes("/orders/queue")) return queue();
    if (url.includes("/orders/feed")) return Response.json({ events: [] });
    if (url.includes("/orders/receivables")) return Response.json({ items: [], totalCents: 0 });
    return Response.json({ items: [], generatedAt: "x" });
  });
}
const queueWith = (deliveriesToday: number) => () => Response.json({ items: [], deliveriesToday, generatedAt: "x" });

afterEach(() => { vi.restoreAllMocks(); });

it("shows how many deliveries there are today, under the same name as their screen", async () => {
  mockRoutes(queueWith(5));
  render(<BandejaView locale="es" />);
  const value = screen.getByTestId("stat-deliveries");
  await waitFor(() => expect(value).toHaveTextContent(/^5$/));
  expect(screen.getByRole("term")).toHaveTextContent("nav_run_sheet");
});

it("shows a real zero as 0", async () => {
  mockRoutes(queueWith(0));
  render(<BandejaView locale="es" />);
  await waitFor(() => expect(screen.getByTestId("stat-deliveries")).toHaveTextContent(/^0$/));
});

it("says — and not 0 when the count could not load", async () => {
  mockRoutes(() => new Response("", { status: 500 }));
  render(<BandejaView locale="es" />);
  expect(await screen.findByText("offline_notice")).toBeInTheDocument();
  expect(screen.getByTestId("stat-deliveries")).toHaveTextContent(/^—$/);
});
