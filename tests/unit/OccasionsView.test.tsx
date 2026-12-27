import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import OccasionsView from "@/components/admin/occasions/OccasionsView";
import type { UpcomingOccasion } from "@/lib/customer-dates-storage";

function wrap(ui: React.ReactNode) {
  return render(
    <NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>
      {ui}
    </NextIntlClientProvider>,
  );
}

const occasions: UpcomingOccasion[] = [
  {
    dateId: "d1", customerId: "c1", customerName: "Ana Flores", phone: "5165550001",
    kind: "birthday", label: "esposa María", next: { date: "2026-07-04", daysUntil: 0 },
  },
  {
    dateId: "d2", customerId: "c2", customerName: "Bob Marchetti", phone: "5165550002",
    kind: "anniversary", next: { date: "2026-07-07", daysUntil: 3 },
  },
];

describe("OccasionsView", () => {
  it("renders urgency chips, kinds, labels, and profile links", () => {
    wrap(<OccasionsView locale="es" initial={occasions} />);
    expect(screen.getByText("HOY")).toBeDefined();
    expect(screen.getByText("en 3 días")).toBeDefined();
    expect(screen.getByText(/esposa María/)).toBeDefined();
    expect(screen.getByText("Próximos 7 días")).toBeDefined();
    const link = screen.getByRole("link", { name: "Ana Flores" });
    expect(link.getAttribute("href")).toBe("/es/admin/customers/c1");
  });

  it("shows the empty state", () => {
    wrap(<OccasionsView locale="es" initial={[]} />);
    expect(screen.getByText("No hay ocasiones en este rango.")).toBeDefined();
  });
});

it("each action says whom it is for, and only today's order button is primary", () => {
  wrap(<OccasionsView locale="es" initial={occasions} />);
  expect(screen.getByRole("link", { name: "Llamar a Ana Flores" })).toHaveAttribute("href", "tel:5165550001");
  expect(screen.getByRole("link", { name: "WhatsApp a Ana Flores" })).toHaveAttribute("href", "https://wa.me/15165550001");
  const today = screen.getByRole("link", { name: "Nueva orden para Ana Flores" });
  expect(today).toHaveAttribute("href", "/es/admin/intake?phone=5165550001");
  expect(today).toHaveAttribute("data-variant", "primary");
  expect(screen.getByRole("link", { name: "Nueva orden para Bob Marchetti" })).toHaveAttribute("data-variant", "secondary");
});

describe("changing the range", () => {
  let waiting: Map<string, (r: Response) => void>;
  beforeEach(() => {
    waiting = new Map();
    vi.stubGlobal("fetch", vi.fn((url: string) => new Promise<Response>((ok) => waiting.set(url.split("?")[1], ok))));
    wrap(<OccasionsView locale="es" initial={occasions} />);
  });
  afterEach(() => vi.unstubAllGlobals());

  const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  const answer = (query: string, list: UpcomingOccasion[], status = 200) => act(async () => {
    waiting.get(query)!(Response.json({ occasions: list }, { status }));
    await new Promise((r) => setTimeout(r, 10));
  });
  const range = () => within(screen.getByRole("group", { name: "Rango" })).getByRole("button", { pressed: true }).textContent;

  it("the range that is on is the one the list shows", async () => {
    press("Próximos 7 días"); press("Próximos 30 días");
    await answer("days=30", occasions); await answer("days=7", [occasions[0]]);
    expect(range()).toBe("Próximos 30 días");
    expect(screen.getByRole("link", { name: "Bob Marchetti" })).toBeInTheDocument();
  });

  it("a range that fails goes back to the one on screen and says so", async () => {
    press("Próximos 7 días");
    await answer("days=7", [], 500);
    expect(range()).toBe("Próximos 30 días");
    expect(screen.getByRole("alert")).toHaveTextContent("No se pudo cargar. Intenta de nuevo.");
    expect(screen.getByRole("link", { name: "Bob Marchetti" })).toBeInTheDocument();
  });
});
