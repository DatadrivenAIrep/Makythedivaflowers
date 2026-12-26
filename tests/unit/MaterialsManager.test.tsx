import { describe, it, expect, vi, afterEach } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import MaterialsManager from "@/components/admin/events/MaterialsManager";
import type { Material } from "@/lib/events";

type Row = Material & { usedInItems: number };

const white: Row = { id: "m1", kind: "flower", name: "Hydrangea", color: "blanca", unit: "stem", rentableDefault: false, usedInItems: 3 };
const typo: Row = { id: "m2", kind: "flower", name: "Hortensia", color: "blanca", unit: "stem", rentableDefault: false, usedInItems: 1 };
const eucalyptus: Row = { id: "m3", kind: "flower", name: "Eucalípto", color: null, unit: "bunch", rentableDefault: false, usedInItems: 0 };
const vase: Row = { id: "m4", kind: "base", name: "Base dorada", color: null, unit: "unit", rentableDefault: true, usedInItems: 2 };
const ALL = [eucalyptus, typo, white, vase];

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

function manager(rows: Row[] = ALL) {
  return render(
    <NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>
      <MaterialsManager locale="es" initial={rows} />
    </NextIntlClientProvider>,
  );
}

/** Answers each request with the next response. */
function serve(...responses: Response[]) {
  const mock = vi.fn(async (_url: string, _init?: RequestInit) => responses.shift() ?? json({}, 500));
  vi.stubGlobal("fetch", mock);
  return mock;
}

const row = (name: string) => screen.getByRole("listitem", { name });
const field = (label: string) => screen.getByLabelText(label) as HTMLInputElement;
const click = (el: HTMLElement) => act(async () => { fireEvent.click(el); });
const rename = (label: string, value: string) =>
  act(async () => {
    fireEvent.change(field(label), { target: { value } });
    fireEvent.blur(field(label));
  });

afterEach(() => { vi.unstubAllGlobals(); });

describe("MaterialsManager", () => {
  it("lists flowers then bases with their usage and a link back to the board", () => {
    manager();
    expect(screen.getAllByRole("region").map((r) => r.querySelector("h2")!.textContent)).toEqual(["Flores", "Bases"]);
    expect(within(row("Hydrangea · blanca")).getByText("usado en 3 piezas")).toBeDefined();
    expect(within(row("Hortensia · blanca")).getByText("usado en 1 pieza")).toBeDefined();
    expect(field("Base dorada: normalmente rentada").checked).toBe(true);
    expect(screen.queryByLabelText("Color de Base dorada")).toBeNull();
    expect(screen.getByRole("link", { name: "← Eventos" }).getAttribute("href")).toBe("/es/admin/events");
  });

  it("filters by name or color ignoring accents", () => {
    manager();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "eucalipto" } });
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
    expect(screen.getByText("Ningún material coincide con el filtro.")).toBeDefined();
  });

  it("saves only the edited field with PATCH", async () => {
    const fetchMock = serve(json({ material: { ...white, color: "marfil" } }));
    manager();
    await rename("Color de Hydrangea · blanca", "marfil");
    expect(fetchMock).toHaveBeenCalledWith("/api/admin/materials/m1", expect.objectContaining({
      method: "PATCH", body: JSON.stringify({ color: "marfil" }),
    }));
    expect(within(row("Hydrangea · marfil")).getByText("usado en 3 piezas")).toBeDefined();
  });

  it("saves the usually-rented mark of a base", async () => {
    const fetchMock = serve(json({ material: { ...vase, rentableDefault: false } }));
    manager();
    await click(field("Base dorada: normalmente rentada"));
    expect(fetchMock.mock.calls[0][1]!.body).toBe(JSON.stringify({ rentableDefault: false }));
    expect(field("Base dorada: normalmente rentada").checked).toBe(false);
  });

  it("offers to merge on a duplicate and posts intoId, then reloads", async () => {
    const fetchMock = serve(
      json({ error: "duplicate" }, 409),
      json({ ok: true }),
      json({ materials: [eucalyptus, { ...white, usedInItems: 4 }, vase] }),
    );
    manager();
    await rename("Nombre de Hortensia · blanca", "hydrangea");
    expect(field("Nombre de Hortensia · blanca").value).toBe("Hortensia");
    const notice = within(row("Hortensia · blanca")).getByRole("alert");
    expect(notice.textContent).toContain("Ya existe «Hydrangea · blanca». ¿Fusionar?");
    expect(notice.textContent).toContain("Todas las recetas que usan «Hortensia · blanca» pasarán a «Hydrangea · blanca»");
    expect(notice.textContent).toContain("No se puede deshacer");

    await click(within(notice).getByRole("button", { name: "Fusionar" }));
    expect(fetchMock.mock.calls[1]).toEqual(["/api/admin/materials/m2/merge", expect.objectContaining({
      method: "POST", body: JSON.stringify({ intoId: "m1" }),
    })]);
    expect(fetchMock.mock.calls[2][0]).toBe("/api/admin/materials?usage=1");
    expect(screen.queryByRole("listitem", { name: "Hortensia · blanca" })).toBeNull();
    expect(within(row("Hydrangea · blanca")).getByText("usado en 4 piezas")).toBeDefined();
  });

  it("reverts the unit and explains when recipes use the material", async () => {
    serve(json({ error: "in_use" }, 409));
    manager();
    await act(async () => { fireEvent.change(field("Unidad de Hydrangea · blanca"), { target: { value: "bunch" } }); });
    expect(field("Unidad de Hydrangea · blanca").value).toBe("stem");
    expect(within(row("Hydrangea · blanca")).getByRole("alert").textContent)
      .toContain("No se puede cambiar la unidad mientras haya recetas que usan este material.");
  });

  it("keeps the old value and says so when a save fails", async () => {
    serve(json({ error: "invalid" }, 400));
    manager();
    await rename("Nombre de Hydrangea · blanca", "Peonía");
    expect(field("Nombre de Hydrangea · blanca").value).toBe("Hydrangea");
    expect(within(row("Hydrangea · blanca")).getByRole("alert").textContent).toContain("No se pudo guardar");
  });

  it("merges with a material chosen from the picker after confirming", async () => {
    vi.useFakeTimers();
    try {
      const fetchMock = serve(json({ materials: [white, typo] }), json({ ok: true }), json({ materials: [white] }));
      manager();
      await click(screen.getByRole("button", { name: "Fusionar Hortensia · blanca con otro" }));
      await act(async () => { await vi.advanceTimersByTimeAsync(200); });
      expect(fetchMock.mock.calls[0][0]).toBe("/api/admin/materials?q=&kind=flower");
      await click(within(row("Hortensia · blanca")).getByRole("button", { name: "Hydrangea · blanca" }));
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const notice = within(row("Hortensia · blanca")).getByRole("alert");
      expect(notice.textContent).toContain("Todas las recetas que usan «Hortensia · blanca» pasarán a «Hydrangea · blanca»");
      await click(within(notice).getByRole("button", { name: "Fusionar" }));
      expect(fetchMock.mock.calls[1][1]!.body).toBe(JSON.stringify({ intoId: "m1" }));
      expect(screen.getAllByRole("listitem")).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("explains a merge between different units", async () => {
    serve(json({ error: "duplicate" }, 409), json({ error: "unit_mismatch" }, 400));
    manager();
    await rename("Nombre de Hortensia · blanca", "Hydrangea");
    await click(screen.getByRole("button", { name: "Fusionar" }));
    expect(within(row("Hortensia · blanca")).getByRole("alert").textContent)
      .toContain("No se pueden fusionar: usan unidades distintas.");
  });
});
