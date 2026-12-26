import { describe, expect, it } from "vitest";
import {
  baseReturnStatus,
  classifyEvent,
  computeEventTotals,
  normalizeMaterialKey,
  specialChargesTotalCents,
  type EventItem,
  type EventSection,
  type Material,
  type RecipeLine,
} from "@/lib/events";

function material(id: string, kind: Material["kind"], name: string, color: string | null = null): Material {
  const unit = kind === "base" ? "unit" : "stem";
  return { id, kind, name, color, unit, rentableDefault: kind === "base" };
}

function line(materialId: string, qtyPerItem: number, rented = false): RecipeLine {
  return { id: `${materialId}-${qtyPerItem}-${rented}`, materialId, qtyPerItem, rented };
}

function item(id: string, name: string, quantity: number, position: number, extra: Partial<EventItem> = {}): EventItem {
  return {
    id, sectionId: "", name, quantity, position,
    description: "", instructions: "", recipe: [], charges: [], ...extra,
  };
}

function section(id: string, position: number, items: EventItem[]): EventSection {
  return { id, name: id, position, items: items.map((i) => ({ ...i, sectionId: id })) };
}

const materials: Record<string, Material> = {
  hyd: material("hyd", "flower", "Hydrangea", "Blanca"),
  euc: material("euc", "flower", "Eucalipto"),
  base: material("base", "base", "Base dorada alta"),
};

const ramo = item("ramo", "Ramo novia", 1, 0, { recipe: [line("hyd", 4)] });
const centro = item("centro", "Centro de mesa alto", 12, 0, {
  recipe: [line("hyd", 5), line("base", 1, true)],
  charges: [
    { id: "c1", label: "Montaje", amountCents: 1500, per: "item" },
    { id: "c2", label: "Entrega", amountCents: 5000, per: "once" },
  ],
});

// Reception va primero en el arreglo para comprobar que manda `position`.
const sections: EventSection[] = [section("reception", 2, [centro]), section("bouquet", 0, [ramo])];

function withItem(extra: EventItem): EventSection[] {
  return [...sections, section("extra", 3, [extra])];
}

function totalOf(materialId: string) {
  const arch = item("arch", "Arco", 3, 0, { recipe: [line("euc", 0.5)] });
  const totals = computeEventTotals(withItem(arch), materials);
  return [...totals.flowers, ...totals.bases].find((t) => t.materialId === materialId);
}

describe("normalizeMaterialKey", () => {
  it("normaliza mayúsculas, tildes y espacios", () => {
    expect(normalizeMaterialKey("flower", "  hydrangea ", "Blanca")).toBe("flower|hydrangea|blanca");
    expect(normalizeMaterialKey("flower", "Hydrángea", "  BLANCA  ")).toBe("flower|hydrangea|blanca");
    expect(normalizeMaterialKey("base", "Base  dorada alta", null)).toBe("base|base dorada alta|");
  });
});

describe("computeEventTotals", () => {
  it("suma receta × cantidad con desglose", () => {
    // Centro (×12): 5 hydrangea, 1 base dorada rentada · Ramo (×1): 4 hydrangea
    const t = computeEventTotals(sections, materials);
    expect(t.flowers[0]).toMatchObject({ materialId: "hyd", exact: 64, display: 64 });
    expect(t.flowers[0].breakdown).toEqual([
      { itemId: "ramo", itemName: "Ramo novia", qty: 4 },
      { itemId: "centro", itemName: "Centro de mesa alto", qty: 60 },
    ]);
    expect(t.bases).toEqual([expect.objectContaining({ materialId: "base", rented: true, display: 12 })]);
  });

  it("junta en una sola entrada del desglose las líneas repetidas de una pieza", () => {
    const doble = item("doble", "Doble", 2, 0, { recipe: [line("euc", 1), line("euc", 2)] });
    const t = computeEventTotals([section("s", 0, [doble])], materials);
    expect(t.flowers[0].breakdown).toEqual([{ itemId: "doble", itemName: "Doble", qty: 6 }]);
  });

  it("redondea hacia arriba y conserva el exacto", () => {
    // 0.5 manojo × 3 piezas
    expect(totalOf("euc")).toMatchObject({ exact: 1.5, display: 2 });
  });

  it("no sube un entero por error de coma flotante", () => {
    // 0.07 × 100 = 7.000000000000001
    const pieza = item("p", "Pieza", 100, 0, { recipe: [line("euc", 0.07)] });
    const t = computeEventTotals([section("s", 0, [pieza])], materials);
    expect(t.flowers[0].display).toBe(7);
  });

  it("separa la misma base rentada y vendida", () => {
    const venta = item("venta", "Centro vendido", 3, 0, { recipe: [line("base", 1, false)] });
    const t = computeEventTotals(withItem(venta), materials);
    expect(t.bases.map((b) => [b.rented, b.display])).toEqual([
      [true, 12],
      [false, 3],
    ]);
  });

  it("ordena por nombre y luego color", () => {
    const list: Record<string, Material> = {
      rr: material("rr", "flower", "Rosa", "Roja"),
      rb: material("rb", "flower", "Rosa", "Blanca"),
      an: material("an", "flower", "Ánemona"),
    };
    const pieza = item("p", "Pieza", 1, 0, { recipe: [line("rr", 1), line("rb", 1), line("an", 1)] });
    const t = computeEventTotals([section("s", 0, [pieza])], list);
    expect(t.flowers.map((f) => f.materialId)).toEqual(["an", "rb", "rr"]);
  });
});

describe("baseReturnStatus", () => {
  const venta = item("venta", "Centro vendido", 3, 0, { recipe: [line("base", 1, false)] });
  const { bases } = computeEventTotals(withItem(venta), materials);

  it("devueltas nunca supera salieron", () => {
    expect(baseReturnStatus(bases, { base: 99 })).toEqual([{ materialId: "base", out: 12, returned: 12, pending: 0 }]);
  });

  it("sin devoluciones todo queda pendiente", () => {
    expect(baseReturnStatus(bases, {})).toEqual([{ materialId: "base", out: 12, returned: 0, pending: 12 }]);
  });
});

describe("specialChargesTotalCents", () => {
  it("cobros: por pieza multiplica, único no", () => {
    expect(specialChargesTotalCents(sections)).toBe(12 * 1500 + 5000);
  });
});

describe("classifyEvent", () => {
  it("sin fecha u hoy es próximo; ayer es archivo", () => {
    expect(classifyEvent(null, "2026-12-25")).toBe("upcoming");
    expect(classifyEvent("2026-12-25", "2026-12-25")).toBe("upcoming");
    expect(classifyEvent("2026-12-24", "2026-12-25")).toBe("archive");
  });
});
