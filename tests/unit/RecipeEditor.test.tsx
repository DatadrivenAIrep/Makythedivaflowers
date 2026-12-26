import { describe, it, expect, vi, afterEach } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import RecipeEditor from "@/components/admin/events/RecipeEditor";
import type { SaveResult } from "@/components/admin/events/activity";
import type { OpInput } from "@/components/admin/events/useSheet";
import type { EventOp } from "@/lib/event-storage";
import type { EventItem, EventSheet, Material, RecipeLine } from "@/lib/events";

const rose: Material = { id: "ma_rose", kind: "flower", name: "Rosa", color: "blush", unit: "stem", rentableDefault: false };
const hydrangea: Material = { id: "ma_hy", kind: "flower", name: "Hydrangea", color: "blanca", unit: "stem", rentableDefault: false };
const gold: Material = { id: "ma_gold", kind: "base", name: "Base dorada alta", color: null, unit: "unit", rentableDefault: true };

const line = (materialId: string, qtyPerItem: number, rented = false): RecipeLine => ({ id: `em_${materialId}`, materialId, qtyPerItem, rented });

function item(recipe: RecipeLine[]): EventItem {
  return { id: "ei_1", sectionId: "es_1", name: "Centro", quantity: 12, description: "", instructions: "", position: 0, recipe, charges: [] };
}

/** Stands in for the sheet's queue: builds the op on the recipe the server holds. */
function editor(recipe: RecipeLine[], save: (op: EventOp | null) => Promise<SaveResult> = async () => "saved") {
  const sheet = { sections: [{ items: [item(recipe)] }] } as EventSheet;
  const saved = vi.fn(save);
  const runOp = (op: OpInput) => saved(typeof op === "function" ? op(sheet) : op);
  render(
    <NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>
      <RecipeEditor item={item(recipe)} materials={{ ma_rose: rose, ma_gold: gold }} runOp={runOp} />
    </NextIntlClientProvider>,
  );
  return saved;
}

const json = (body: unknown) => new Response(JSON.stringify(body));

/** GET answers with `found`; POST creates whatever was sent. */
function stubMaterials(found: Material[], created?: Material) {
  const mock = vi.fn(async (_url: string, init?: RequestInit) =>
    init?.method === "POST" ? json({ material: created, created: true }) : json({ materials: found }),
  );
  vi.stubGlobal("fetch", mock);
  return mock;
}

const click = async (name: string | RegExp) => {
  const button = await screen.findByRole("button", { name });
  await act(async () => { fireEvent.click(button); });
};

const sent = (saved: ReturnType<typeof editor>) => saved.mock.calls.at(-1)![0] as Extract<EventOp, { op: "recipe.set" }>;

afterEach(() => vi.unstubAllGlobals());

describe("RecipeEditor", () => {
  it("adds a flower with the whole recipe and focuses its quantity", async () => {
    const fetchMock = stubMaterials([hydrangea]);
    const runOp = editor([line("ma_rose", 8)]);
    await click("+ Flor");
    expect(screen.getByLabelText("Tipo de flor o follaje")).toHaveFocus();
    await click("Hydrangea · blanca");
    expect(fetchMock.mock.calls[0][0]).toBe("/api/admin/materials?q=&kind=flower");
    expect(runOp).toHaveBeenCalledWith({
      op: "recipe.set",
      itemId: "ei_1",
      base: [{ materialId: "ma_rose", qtyPerItem: 8, rented: false }],
      lines: [
        { materialId: "ma_rose", qtyPerItem: 8, rented: false },
        { materialId: "ma_hy", qtyPerItem: 1, rented: false },
      ],
    });
    // The save resolved; the sheet prop is what decides what stays on screen.
    expect(runOp).toHaveBeenCalledTimes(1);
  });

  it("focuses and selects the quantity of the picked line while it saves", async () => {
    stubMaterials([hydrangea]);
    const runOp = editor([], () => new Promise(() => {}));
    await click("+ Flor");
    await click("Hydrangea · blanca");
    expect(runOp).toHaveBeenCalledTimes(1);
    const qty = screen.getByRole("textbox", { name: "Cantidad de Hydrangea · blanca" });
    expect(qty).toHaveFocus();
    expect(qty).toHaveValue("1");
  });

  it("does not add a second line for a material already in the recipe", async () => {
    stubMaterials([rose]);
    const runOp = editor([line("ma_rose", 8)]);
    await click("+ Flor");
    await click("Rosa · blush");
    expect(runOp).not.toHaveBeenCalled();
    expect(screen.getByRole("textbox", { name: "Cantidad de Rosa · blush" })).toHaveFocus();
  });

  it("adds a base that is normally rented as rented", async () => {
    stubMaterials([gold]);
    const runOp = editor([]);
    await click("+ Base");
    await click("Base dorada alta");
    expect(sent(runOp).lines).toEqual([{ materialId: "ma_gold", qtyPerItem: 1, rented: true }]);
  });

  it("sends rented false when the box is unchecked, and offers it only on bases", async () => {
    const runOp = editor([line("ma_rose", 8), line("ma_gold", 1, true)]);
    expect(screen.getAllByRole("checkbox")).toHaveLength(1);
    await act(async () => { fireEvent.click(screen.getByRole("checkbox", { name: "rentada" })); });
    expect(sent(runOp).lines).toEqual([
      { materialId: "ma_rose", qtyPerItem: 8, rented: false },
      { materialId: "ma_gold", qtyPerItem: 1, rented: false },
    ]);
  });

  it("accepts a comma decimal and reverts empty or zero quantities without sending", async () => {
    const runOp = editor([line("ma_rose", 8)]);
    const qty = screen.getByRole("textbox", { name: "Cantidad de Rosa · blush" });
    for (const bad of ["", "0", "-2", "abc"]) {
      fireEvent.change(qty, { target: { value: bad } });
      await act(async () => { fireEvent.blur(qty); });
      expect(qty).toHaveValue("8");
    }
    expect(runOp).not.toHaveBeenCalled();
    fireEvent.change(qty, { target: { value: "0,5" } });
    await act(async () => { fireEvent.blur(qty); });
    expect(sent(runOp).lines).toEqual([{ materialId: "ma_rose", qtyPerItem: 0.5, rented: false }]);
  });

  it("shows a second change on top of the one still saving", async () => {
    editor([line("ma_rose", 8), line("ma_gold", 1, true)], () => new Promise(() => {}));
    const qty = screen.getByRole("textbox", { name: "Cantidad de Rosa · blush" });
    fireEvent.change(qty, { target: { value: "9" } });
    fireEvent.blur(qty);
    fireEvent.click(screen.getByRole("checkbox", { name: "rentada" }));
    expect(qty).toHaveValue("9");
    expect(screen.getByRole("checkbox", { name: "rentada" })).not.toBeChecked();
  });

  it("removes a line", async () => {
    const runOp = editor([line("ma_rose", 8), line("ma_gold", 1, true)]);
    await click("Quitar Rosa · blush");
    expect(sent(runOp).lines).toEqual([{ materialId: "ma_gold", qtyPerItem: 1, rented: true }]);
  });

  it("offers to create a flower when nothing matches exactly, with its unit", async () => {
    const lila: Material = { ...hydrangea, id: "ma_lila", color: "lila", unit: "bunch" };
    const fetchMock = stubMaterials([hydrangea], lila);
    const runOp = editor([]);
    await click("+ Flor");
    fireEvent.change(screen.getByLabelText("Tipo de flor o follaje"), { target: { value: "Hydrangea" } });
    fireEvent.change(screen.getByLabelText("Color"), { target: { value: "lila" } });
    const create = await screen.findByRole("button", { name: "Crear «Hydrangea · lila»" });
    expect(screen.queryByRole("button", { name: "Hydrangea · blanca" })).toBeNull();
    expect(screen.getByLabelText("Unidad")).toHaveValue("stem");
    fireEvent.change(screen.getByLabelText("Unidad"), { target: { value: "bunch" } });
    await act(async () => { fireEvent.click(create); });
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === "POST")!;
    expect(JSON.parse(post[1]!.body as string)).toEqual({ kind: "flower", name: "Hydrangea", color: "lila", unit: "bunch" });
    expect(sent(runOp).lines).toEqual([{ materialId: "ma_lila", qtyPerItem: 1, rented: false }]);
  });

  it("creates with Enter when creating is the only option, once", async () => {
    const fetchMock = stubMaterials([], hydrangea);
    const saved = editor([]);
    await click("+ Flor");
    const name = screen.getByLabelText("Tipo de flor o follaje");
    fireEvent.change(name, { target: { value: "Hydrangea" } });
    await screen.findByRole("button", { name: "Crear «Hydrangea»" });
    await act(async () => {
      fireEvent.keyDown(name, { key: "Enter" });
      fireEvent.keyDown(name, { key: "Enter" });
    });
    expect(fetchMock.mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(1);
    expect(sent(saved).lines).toEqual([{ materialId: "ma_hy", qtyPerItem: 1, rented: false }]);
  });

  it("does not offer to create what already exists, ignoring case and accents", async () => {
    stubMaterials([hydrangea]);
    editor([]);
    await click("+ Flor");
    fireEvent.change(screen.getByLabelText("Tipo de flor o follaje"), { target: { value: "hydrángea" } });
    fireEvent.change(screen.getByLabelText("Color"), { target: { value: "BLANCA" } });
    await screen.findByRole("button", { name: "Hydrangea · blanca" });
    await waitFor(() => expect(fetch).toHaveBeenLastCalledWith(
      "/api/admin/materials?q=hydr%C3%A1ngea&kind=flower", expect.anything()));
    expect(screen.queryByRole("button", { name: /^Crear/ })).toBeNull();
  });

  it("creates a base that is normally rented", async () => {
    const urn: Material = { id: "ma_urn", kind: "base", name: "Urna", color: null, unit: "unit", rentableDefault: true };
    const fetchMock = stubMaterials([], urn);
    const runOp = editor([]);
    await click("+ Base");
    fireEvent.change(screen.getByLabelText("Nombre de la base"), { target: { value: "Urna" } });
    const create = await screen.findByRole("button", { name: "Crear «Urna»" });
    fireEvent.click(screen.getByRole("checkbox", { name: "normalmente rentada" }));
    await act(async () => { fireEvent.click(create); });
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === "POST")!;
    expect(JSON.parse(post[1]!.body as string)).toEqual({ kind: "base", name: "Urna", rentableDefault: true });
    expect(sent(runOp).lines).toEqual([{ materialId: "ma_urn", qtyPerItem: 1, rented: true }]);
  });

  it("says so when the search or the creation fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => new Response("{}", { status: 500 })));
    const runOp = editor([]);
    await click("+ Flor");
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo consultar la lista de materiales.");
    expect(runOp).not.toHaveBeenCalled();
  });
});
