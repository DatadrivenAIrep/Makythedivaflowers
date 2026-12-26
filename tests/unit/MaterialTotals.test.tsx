import { describe, it, expect, vi, afterEach } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import enMessages from "@/messages/en.json";
import EventSheetView from "@/components/admin/events/EventSheetView";
import type { EventSheet } from "@/lib/events";
import { emptySheet, fullSheet } from "./event-totals-fixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

function view(sheet: EventSheet, locale = "es") {
  render(
    <NextIntlClientProvider locale={locale} messages={(locale === "es" ? esMessages : enMessages) as Record<string, unknown>}>
      <EventSheetView locale={locale} today="2027-01-10" initial={{ sheet, files: [] }} />
    </NextIntlClientProvider>,
  );
}

const totals = (name = "Material del evento") => screen.getByRole("region", { name });
const row = (label: string) => within(totals()).getByText(label).closest("li")!;

afterEach(() => vi.unstubAllGlobals());

describe("MaterialTotals", () => {
  it("totals flowers and then bases with the breakdown per piece", () => {
    view(fullSheet());
    expect(row("Hydrangea · blanca")).toHaveTextContent("64 tallos");
    expect(row("Hydrangea · blanca")).toHaveTextContent("Centro de mesa alto 60 · Ramo novia 4");
    expect(row("Base dorada alta")).toHaveTextContent("12");
    expect(row("Base dorada alta")).not.toHaveTextContent("tallo");
    const headings = within(totals()).getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(headings).toEqual(["Flores", "Bases"]);
  });

  it("sums stems, bunches and bases in the bar that stays in sight", () => {
    view(fullSheet());
    const dock = screen.getByRole("link", { name: "Ver lista" });
    expect(dock).toHaveAttribute("href", "#event-material");
    expect(totals()).toHaveAttribute("id", "event-material");
    expect(dock.parentElement).toHaveTextContent(/^\d+ tallos · \d+ manojos · \d+ bases/);
  });

  it("shows the exact value only when the total was rounded up", () => {
    view(fullSheet());
    expect(row("Rosa · blush")).toHaveTextContent("1.5 → 2 manojos");
    expect(row("Hydrangea · blanca")).not.toHaveTextContent("→");
  });

  it("uses the singular for one stem or bunch", () => {
    const sheet = fullSheet();
    sheet.sections[0].items = [{ ...sheet.sections[0].items[1], recipe: [
      { id: "a", materialId: "m_hy", qtyPerItem: 1, rented: false },
      { id: "b", materialId: "m_ro", qtyPerItem: 1, rented: false },
    ] }];
    view(sheet);
    expect(row("Hydrangea · blanca")).toHaveTextContent(/1 tallo(?!s)/);
    expect(row("Rosa · blush")).toHaveTextContent(/1 manojo(?!s)/);
  });

  it("marks only rented bases as coming back", () => {
    view(fullSheet());
    expect(row("Base dorada alta")).toHaveTextContent("rentada → deben retornar");
    expect(row("Florero")).not.toHaveTextContent("retornar");
  });

  it("adds up the special charges, and hides the line when there are none", () => {
    view(fullSheet());
    expect(totals()).toHaveTextContent("Cobros especiales del evento: $180.00");
  });

  it("says when the total will appear on a sheet without recipes", () => {
    view(emptySheet());
    expect(totals()).toHaveTextContent("El total aparece cuando las piezas tengan receta.");
    expect(totals()).not.toHaveTextContent("Cobros especiales");
    expect(within(totals()).queryByRole("heading", { level: 3 })).toBeNull();
  });

  it("recalculates when the sheet changes", async () => {
    const next = fullSheet();
    next.sections[0].items[0].quantity = 13;
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) =>
      new Response(JSON.stringify({ event: init?.method ? next : fullSheet(), files: [], today: "2027-01-10" }))));
    view(fullSheet());
    await act(async () => {}); // the reload every sheet starts with
    await act(async () => { fireEvent.click(screen.getAllByRole("button", { name: "Una pieza más" })[0]); });
    expect(row("Hydrangea · blanca")).toHaveTextContent("69 tallos");
  });

  it("speaks English", () => {
    view(fullSheet(), "en");
    expect(totals("Event material")).toHaveTextContent("64 stems");
    expect(totals("Event material")).toHaveTextContent("1.5 → 2 bunches");
    expect(totals("Event material")).toHaveTextContent("rented → must come back");
    expect(totals("Event material")).toHaveTextContent("Event special charges: $180.00");
  });

  it("links to the print view in a new tab", () => {
    view(fullSheet());
    const link = screen.getByRole("link", { name: "Imprimir" });
    expect(link).toHaveAttribute("href", "/es/admin/events/ev_1/print");
    expect(link).toHaveAttribute("target", "_blank");
  });
});
