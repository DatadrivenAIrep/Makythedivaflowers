import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { createTranslator } from "next-intl";
import esMessages from "@/messages/es.json";
import { getEvent } from "@/lib/event-storage";
import PrintPage from "@/app/[locale]/admin/events/[id]/print/page";
import { emptySheet, fullSheet } from "./event-totals-fixture";

vi.mock("@/lib/event-storage", () => ({ getEvent: vi.fn() }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NOT_FOUND"); } }));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => createTranslator({ locale: "es", messages: esMessages, namespace: "admin_events" }),
}));

const page = async () => PrintPage({ params: Promise.resolve({ locale: "es", id: "ev_1" }) });
const print = vi.fn();

beforeEach(() => vi.stubGlobal("print", print));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("event print page", () => {
  it("prints the header, people, pieces and totals, without files or panel", async () => {
    vi.mocked(getEvent).mockReturnValue(fullSheet());
    const { container } = render(await page());
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Boda Ana");
    expect(container).toHaveTextContent("sábado, 16 de enero de 2027");
    expect(container).toHaveTextContent("Crest Hollow");
    expect(container).toHaveTextContent("Entrar por atrás");
    expect(container).toHaveTextContent("llega a las 3");
    const piece = screen.getByRole("article", { name: "12 × Centro de mesa alto" });
    expect(piece).toHaveTextContent("Alto y redondo");
    expect(piece).toHaveTextContent("Sin eucalipto");
    expect(within(piece).getByRole("row", { name: "Hydrangea · blanca 5 tallos" })).toBeInTheDocument();
    expect(piece).toHaveTextContent("Renta de base: $15.00 (por pieza)");
    const totals = screen.getByRole("region", { name: "Material del evento" });
    expect(totals).toHaveTextContent("64 tallos");
    expect(totals).toHaveTextContent("1.5 → 2 manojos");
    expect(totals).toHaveTextContent("rentada → deben retornar");
    expect(totals).toHaveTextContent("Cobros especiales del evento: $180.00");
    expect(container.querySelector("img, video, nav, button, input")).toBeNull();
    expect(print).toHaveBeenCalledTimes(1);
  });

  it("says when there is nothing to total", async () => {
    vi.mocked(getEvent).mockReturnValue(emptySheet());
    render(await page());
    expect(screen.getByRole("region", { name: "Material del evento" }))
      .toHaveTextContent("El total aparece cuando las piezas tengan receta.");
  });

  it("is a 404 for an unknown event", async () => {
    vi.mocked(getEvent).mockReturnValue(undefined);
    await expect(page()).rejects.toThrow("NOT_FOUND");
  });
});
