import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import type { Order } from "@/types/order";

// The shell (nav, SMS polling, router) and the drawer are out of scope here.
vi.mock("@/components/admin/dashboard/DashboardShell", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/admin/dashboard/OrderDetailDrawer", () => ({ default: () => null }));

import RunSheetView, { RUN_SHEET_VIEW_KEY } from "@/components/admin/dashboard/RunSheetView";

function deliveryOrder(id: string, name: string, zip: string): Order {
  return {
    id, source: "web", locale: "es", lines: [],
    fulfillment: {
      method: "delivery",
      recipient: { name, phone: "5551234567" },
      address: { street1: "1 Main St", city: "Elsewhere", state: "NY", zip, country: "US" },
      window: { date: "2026-07-04", slot: "midday" },
    },
    contact: { phone: "5551234567" },
    totals: { subtotalCents: 5000, deliveryCents: 1000, discountCents: 0, tipCents: 0, taxCents: 0, totalCents: 6000 },
    status: "pending", paymentStatus: "paid",
    createdAt: "2026-07-04T00:00:00Z", updatedAt: "2026-07-04T00:00:00Z",
  };
}

const orders = [deliveryOrder("r", "Reci Ros", "11576"), deliveryOrder("a", "Reci Alb", "11507")];

function wrap() {
  return render(
    <NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>
      <RunSheetView locale="es" />
    </NextIntlClientProvider>,
  );
}

/** Each group's name with the count that sits beside it. */
const groups = () => screen.queryAllByRole("heading", { level: 2 }).map((h) => [h.textContent, h.nextElementSibling?.textContent]);

const reply = (list: Order[], status = 200) =>
  new Response(JSON.stringify({ date: "2026-07-04", orders: list, photoOrderIds: [] }), { status });

function pending() {
  let resolve!: (r: Response) => void;
  const promise = new Promise<Response>((r) => { resolve = r; });
  return { promise, resolve };
}

describe("RunSheetView view toggle", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ date: "2026-07-04", orders }))));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("defaults to by-time, switches to by-zone and remembers the choice", async () => {
    wrap();
    await waitFor(() => expect(screen.getByText("Reci Ros")).toBeDefined());
    const byTime = screen.getByRole("button", { name: "Por hora" });
    const byZone = screen.getByRole("button", { name: "Por zona" });
    expect(byTime.getAttribute("aria-pressed")).toBe("true");
    expect(groups()).toEqual([["Mediodía", "2 entregas"]]);

    fireEvent.click(byZone);
    expect(byZone.getAttribute("aria-pressed")).toBe("true");
    expect(groups()).toEqual([["Albertson", "1 entrega"], ["Roslyn", "1 entrega"]]);
    expect(localStorage.getItem(RUN_SHEET_VIEW_KEY)).toBe("zone");

    fireEvent.click(byTime);
    expect(groups()).toEqual([["Mediodía", "2 entregas"]]);
    expect(localStorage.getItem(RUN_SHEET_VIEW_KEY)).toBe("time");
  });

  it("restores the remembered by-zone view on mount", async () => {
    localStorage.setItem(RUN_SHEET_VIEW_KEY, "zone");
    wrap();
    await waitFor(() => expect(groups()).toEqual([["Albertson", "1 entrega"], ["Roslyn", "1 entrega"]]));
    expect(screen.getByRole("button", { name: "Por zona" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("falls back to by-time when storage throws", async () => {
    const spy = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    const setSpy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    try {
      wrap();
      await waitFor(() => expect(screen.getByText("Reci Ros")).toBeDefined());
      expect(groups()).toEqual([["Mediodía", "2 entregas"]]);
      fireEvent.click(screen.getByRole("button", { name: "Por zona" }));
      expect(groups()).toEqual([["Albertson", "1 entrega"], ["Roslyn", "1 entrega"]]);
    } finally {
      spy.mockRestore();
      setSpy.mockRestore();
    }
  });
});

describe("RunSheetView deliver", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ date: "2026-07-04", orders, photoOrderIds: [] }))));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("Entregada opens the deliver sheet instead of PATCHing", async () => {
    wrap();
    await waitFor(() => expect(screen.getByText("Reci Ros")).toBeDefined());
    fireEvent.click(screen.getAllByRole("button", { name: "Entregada" })[0]);
    expect(screen.getByRole("dialog", { name: "Entregar pedido" })).toBeDefined();
    const calls = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls.map((c) => String(c[0]));
    expect(calls.some((u) => u.includes("/fulfillment"))).toBe(false);
  });
});

describe("RunSheetView days and failures", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal("fetch", vi.fn(async () => reply(orders)));
  });
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ["the server fails", () => Promise.resolve(new Response("{}", { status: 500 }))],
    ["there is no connection", () => Promise.reject(new TypeError("offline"))],
  ])("when %s it says so and can try again", async (_name, fail) => {
    const f = vi.fn<() => Promise<Response>>(fail);
    vi.stubGlobal("fetch", f);
    wrap();
    expect((await screen.findByRole("alert")).textContent).toContain("No se pudieron cargar las entregas.");
    expect(screen.queryByText("Sin entregas para esta fecha.")).toBeNull();
    f.mockImplementation(async () => reply(orders));
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("Reci Ros")).toBeDefined();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a late answer for another day never shows under the new date", async () => {
    const today = pending(), tomorrow = pending();
    vi.stubGlobal("fetch", vi.fn().mockReturnValueOnce(today.promise).mockReturnValueOnce(tomorrow.promise));
    wrap();
    fireEvent.click(screen.getByRole("button", { name: "Día siguiente" }));
    await act(async () => tomorrow.resolve(reply([deliveryOrder("m", "De Mañana", "11576")])));
    await act(async () => today.resolve(reply([deliveryOrder("h", "De Hoy", "11576")])));
    expect(await screen.findByText("De Mañana")).toBeDefined();
    expect(screen.queryByText("De Hoy")).toBeNull();
  });

  it("clearing the date field changes nothing", async () => {
    wrap();
    await screen.findByText("Reci Ros");
    const calls = vi.mocked(fetch).mock.calls.length;
    fireEvent.change(screen.getByLabelText("Fecha"), { target: { value: "" } });
    expect(vi.mocked(fetch).mock.calls.length).toBe(calls);
    expect(screen.getByText("Reci Ros")).toBeDefined();
  });

  it("shows progress in words, and is only titled «Entregas hoy» today", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => reply([{ ...orders[0], status: "delivered" }, orders[1]])));
    wrap();
    expect((await screen.findByTestId("deliveries-progress")).textContent).toBe("1 de 2 entregas completadas");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Entregas hoy");
    fireEvent.click(screen.getByRole("button", { name: "Día anterior" }));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Entregas");
    await screen.findByTestId("deliveries-progress");
  });

  it("an action that ends after changing days reloads the day on screen, not the one it left", async () => {
    const patch = pending();
    vi.stubGlobal("fetch", vi.fn((url: string, init?: RequestInit) =>
      init?.method === "PATCH" ? patch.promise : Promise.resolve(reply([deliveryOrder("x", `Día ${url.slice(-10)}`, "11576")]))));
    wrap();
    fireEvent.click(await screen.findByRole("button", { name: "En camino" }));
    fireEvent.click(screen.getByRole("button", { name: "Día siguiente" }));
    const next = (screen.getByLabelText("Fecha") as HTMLInputElement).value;
    expect(await screen.findByText(`Día ${next}`)).toBeDefined();
    await act(async () => patch.resolve(new Response("{}")));
    expect(screen.getByText(`Día ${next}`)).toBeDefined();
    expect(screen.queryByText("Cargando…")).toBeNull();
  });

  it("never says «no deliveries» next to «could not load»", async () => {
    const f = vi.fn<() => Promise<Response>>(async () => reply([]));
    vi.stubGlobal("fetch", f);
    wrap();
    await screen.findByText("Sin entregas para esta fecha.");
    f.mockImplementation(() => Promise.reject(new TypeError("offline")));
    fireEvent.click(screen.getByRole("button", { name: "Día siguiente" }));
    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "Día anterior" }));
    await screen.findByRole("alert");
    expect(screen.queryByText("Sin entregas para esta fecha.")).toBeNull();
  });
});
