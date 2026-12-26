// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { applyEventOp, createEvent, getEvent, type EventOp } from "@/lib/event-storage";
import type { EventSheet, MaterialKind, MaterialUnit } from "@/lib/events";
import {
  findOrCreateMaterial, listMaterialsWithUsage, mergeMaterials, searchMaterials, updateMaterial,
} from "@/lib/material-storage";

beforeEach(() => { vi.stubEnv("SQLITE_FILE", ":memory:"); runMigrations(); });
afterEach(() => { closeDb(); vi.unstubAllEnvs(); });

const make = (name: string, kind: MaterialKind = "flower", color?: string, unit?: MaterialUnit) =>
  findOrCreateMaterial({ kind, name, color, unit }).material;

function ok(eventId: string, op: EventOp): EventSheet {
  const r = applyEventOp(eventId, op);
  if (!r.ok) throw new Error(`${op.op}: ${r.error}`);
  return r.sheet;
}

/** Event with one piece per recipe, all in the first section. */
function eventWith(quantity: number, ...recipes: { materialId: string; qtyPerItem: number; rented?: boolean }[][]) {
  const event = createEvent({ name: "Boda A", type: "wedding" });
  const sectionId = event.sections[0].id;
  const itemIds = recipes.map((lines, i) => {
    const itemId = ok(event.id, { op: "item.add", sectionId, name: `Pieza ${i}`, quantity }).sections[0].items[i].id;
    ok(event.id, { op: "recipe.set", itemId, lines: lines.map((l) => ({ rented: false, ...l })) });
    return itemId;
  });
  return { id: event.id, itemIds };
}

const recipeOf = (eventId: string, index = 0) =>
  getEvent(eventId)!.sections[0].items[index].recipe.map(({ materialId, qtyPerItem, rented }) => ({
    materialId, qtyPerItem, rented,
  }));

describe("findOrCreateMaterial", () => {
  it("no crea duplicados por mayúsculas, tildes o espacios", () => {
    const a = findOrCreateMaterial({ kind: "flower", name: "Hydrangea", color: "blanca" });
    const b = findOrCreateMaterial({ kind: "flower", name: " hydrángea ", color: "BLANCA" });
    expect(a.created).toBe(true);
    expect(b).toMatchObject({ created: false, material: { id: a.material.id } });
  });

  it("guarda el texto recortado y al encontrarlo no lo modifica", () => {
    const a = findOrCreateMaterial({ kind: "flower", name: "  Peonía ", color: " Rosada " }).material;
    expect(a).toEqual({
      id: expect.any(String), kind: "flower", name: "Peonía", color: "Rosada", unit: "stem", rentableDefault: false,
    });
    const b = findOrCreateMaterial({ kind: "flower", name: "peonia", color: "rosada", unit: "bunch", rentableDefault: true });
    expect(b.material).toEqual(a);
  });

  it("mismo tipo con otro color es otro material", () => {
    const white = make("Rosa", "flower", "blanca");
    const red = findOrCreateMaterial({ kind: "flower", name: "Rosa", color: "roja" });
    expect(red.created).toBe(true);
    expect(red.material.id).not.toBe(white.id);
  });

  it("una flor respeta manojo y nunca queda en unidad", () => {
    expect(make("Ruscus", "flower", undefined, "bunch").unit).toBe("bunch");
    expect(make("Rosa", "flower", "  ", "unit")).toMatchObject({ unit: "stem", color: null });
  });

  it("una base siempre es unidad y sin color", () => {
    expect(
      findOrCreateMaterial({ kind: "base", name: "Base dorada alta", color: "x", unit: "stem" }).material,
    ).toMatchObject({ unit: "unit", color: null });
  });
});

describe("searchMaterials", () => {
  const names = (opts: Parameters<typeof searchMaterials>[0]) => searchMaterials(opts).map((m) => m.name);

  it("buscar pone primero los que empiezan por el texto", () => {
    make("Mini rosa");
    make("Rosa spray");
    make("Astromelia", "flower", "rosada");
    make("Rosa");
    make("Lirio");
    expect(names({ q: "RÓS" })).toEqual(["Rosa", "Rosa spray", "Astromelia", "Mini rosa"]);
  });

  it("filtra por tipo, color y límite", () => {
    make("Rosa", "flower", "roja");
    make("Rosa", "flower", "blanca");
    make("Base rosa", "base");
    expect(names({ kind: "base" })).toEqual(["Base rosa"]);
    expect(searchMaterials({ q: "rosa roja" }).map((m) => m.color)).toEqual(["roja"]);
    expect(names({ q: "flower" })).toEqual([]);
    expect(names({ limit: 2 })).toEqual(["Base rosa", "Rosa"]);
    for (let i = 0; i < 25; i++) make(`Flor ${i}`);
    expect(names({})).toHaveLength(20);
  });
});

describe("listMaterialsWithUsage", () => {
  it("cuenta piezas distintas, no líneas", () => {
    const base = make("Florero", "base");
    make("Lirio");
    eventWith(3, [{ materialId: base.id, qtyPerItem: 1, rented: true }, { materialId: base.id, qtyPerItem: 1 }], [
      { materialId: base.id, qtyPerItem: 2 },
    ]);
    expect(listMaterialsWithUsage().map((m) => [m.name, m.usedInItems])).toEqual([["Florero", 2], ["Lirio", 0]]);
  });
});

describe("updateMaterial", () => {
  it("renombra, y la clave nueva es la que se busca", () => {
    const m = make("Rosa", "flower", "roja");
    const r = updateMaterial(m.id, { name: " Clavel ", color: null, unit: "bunch", rentableDefault: true });
    expect(r).toEqual({
      ok: true,
      material: { id: m.id, kind: "flower", name: "Clavel", color: null, unit: "bunch", rentableDefault: true },
    });
    expect(findOrCreateMaterial({ kind: "flower", name: "clavel" })).toMatchObject({ created: false, material: { id: m.id } });
    expect(updateMaterial(m.id, { name: "CLAVEL" })).toMatchObject({ ok: true, material: { name: "CLAVEL" } });
  });

  it("renombrar hacia uno existente da duplicate y no cambia nada", () => {
    make("Rosa", "flower", "roja");
    const m = make("Clavel", "flower", "roja");
    const before = listMaterialsWithUsage();
    expect(updateMaterial(m.id, { name: "rósa", unit: "bunch" })).toEqual({ ok: false, error: "duplicate" });
    expect(listMaterialsWithUsage()).toEqual(before);
  });

  it("rechaza nombre vacío, unidad ajena al tipo, color en base e id desconocido", () => {
    const flower = make("Rosa");
    const base = make("Florero", "base");
    const before = listMaterialsWithUsage();
    for (const [id, patch] of [
      [flower.id, { name: "  " }],
      [flower.id, { unit: "unit" }],
      [base.id, { unit: "stem" }],
      [base.id, { color: "dorado" }],
    ] as const) {
      expect(updateMaterial(id, patch), JSON.stringify(patch)).toEqual({ ok: false, error: "invalid" });
    }
    expect(updateMaterial("nope", { name: "X" })).toEqual({ ok: false, error: "not_found" });
    expect(listMaterialsWithUsage()).toEqual(before);
  });
});

describe("updateMaterial con recetas", () => {
  it("no cambia la unidad de un material usado en una receta, pero sí lo demás", () => {
    const used = make("Rosa");
    eventWith(1, [{ materialId: used.id, qtyPerItem: 3 }]);
    const before = listMaterialsWithUsage();
    expect(updateMaterial(used.id, { name: "Clavel", unit: "bunch" })).toEqual({ ok: false, error: "in_use" });
    expect(listMaterialsWithUsage()).toEqual(before);
    expect(updateMaterial(used.id, { name: "Clavel", unit: "stem" })).toMatchObject({ ok: true });
    const free = make("Ruscus");
    expect(updateMaterial(free.id, { unit: "bunch" })).toMatchObject({ ok: true, material: { unit: "bunch" } });
  });
});

describe("mergeMaterials", () => {
  it("fusionar consigo mismo da same", () => {
    const m = make("Rosa");
    expect(mergeMaterials(m.id, m.id)).toEqual({ ok: false, error: "same" });
    expect(listMaterialsWithUsage()).toHaveLength(1);
  });

  it("fusionar flor en tallos con flor en manojos da unit_mismatch", () => {
    const stem = make("Rosa");
    const bunch = make("Ruscus", "flower", undefined, "bunch");
    expect(mergeMaterials(stem.id, bunch.id)).toEqual({ ok: false, error: "unit_mismatch" });
    expect(listMaterialsWithUsage()).toHaveLength(2);
  });

  it("rechaza tipos distintos e ids desconocidos", () => {
    const flower = make("Rosa");
    const base = make("Florero", "base");
    expect(mergeMaterials(flower.id, base.id)).toEqual({ ok: false, error: "kind_mismatch" });
    expect(mergeMaterials("nope", flower.id)).toEqual({ ok: false, error: "not_found" });
    expect(mergeMaterials(flower.id, "nope")).toEqual({ ok: false, error: "not_found" });
  });

  it("fusionar suma líneas de la misma pieza y deja una", () => {
    const a = make("A");
    const b = make("B");
    const e = eventWith(
      2,
      [{ materialId: a.id, qtyPerItem: 3 }, { materialId: b.id, qtyPerItem: 2 }],
      [{ materialId: b.id, qtyPerItem: 4 }],
    );
    expect(mergeMaterials(b.id, a.id)).toEqual({ ok: true });
    expect(recipeOf(e.id, 0)).toEqual([{ materialId: a.id, qtyPerItem: 5, rented: false }]);
    expect(recipeOf(e.id, 1)).toEqual([{ materialId: a.id, qtyPerItem: 4, rented: false }]);
    expect(listMaterialsWithUsage().map((m) => m.id)).toEqual([a.id]);
  });

  it("no junta una línea rentada con una vendida", () => {
    const a = make("A", "base");
    const b = make("B", "base");
    const e = eventWith(1, [{ materialId: a.id, qtyPerItem: 1, rented: true }, { materialId: b.id, qtyPerItem: 1 }]);
    mergeMaterials(b.id, a.id);
    expect(recipeOf(e.id)).toEqual([
      { materialId: a.id, qtyPerItem: 1, rented: true },
      { materialId: a.id, qtyPerItem: 1, rented: false },
    ]);
  });

  it("fusionar suma las devueltas por evento", () => {
    const a = make("A", "base");
    const b = make("B", "base");
    const lines = [
      { materialId: a.id, qtyPerItem: 1, rented: true },
      { materialId: b.id, qtyPerItem: 1, rented: true },
    ];
    const both = eventWith(10, lines);
    ok(both.id, { op: "returns.set", materialId: a.id, returnedQty: 4 });
    ok(both.id, { op: "returns.set", materialId: b.id, returnedQty: 3 });
    const onlyFrom = eventWith(10, [lines[1]]);
    ok(onlyFrom.id, { op: "returns.set", materialId: b.id, returnedQty: 6 });
    mergeMaterials(b.id, a.id);
    expect(getEvent(both.id)!.baseReturns).toEqual({ [a.id]: 7 });
    expect(getEvent(onlyFrom.id)!.baseReturns).toEqual({ [a.id]: 6 });
  });

  it("las devueltas sumadas no superan lo que sale rentado", () => {
    const a = make("A", "base");
    const b = make("B", "base");
    // 0.5 + 0.5 sale como 1 sola base, aunque por separado eran 2.
    const e = eventWith(1, [
      { materialId: a.id, qtyPerItem: 0.5, rented: true },
      { materialId: b.id, qtyPerItem: 0.5, rented: true },
    ]);
    ok(e.id, { op: "returns.set", materialId: a.id, returnedQty: 1 });
    ok(e.id, { op: "returns.set", materialId: b.id, returnedQty: 1 });
    mergeMaterials(b.id, a.id);
    expect(getEvent(e.id)!.baseReturns).toEqual({ [a.id]: 1 });
    expect(getDb().prepare("SELECT COUNT(*) AS n FROM event_base_returns").get()).toEqual({ n: 1 });
  });
});
