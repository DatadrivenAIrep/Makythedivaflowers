// Pure, DB-free event sheet logic: types, material totals, base returns, charges.
// No server-only import — client components import these values/types directly.

export type MaterialKind = "flower" | "base";
export type MaterialUnit = "stem" | "bunch" | "unit"; // base ⇒ siempre "unit"
export type Material = {
  id: string;
  kind: MaterialKind;
  name: string;
  color: string | null;
  unit: MaterialUnit;
  rentableDefault: boolean;
};
export type RecipeLine = { id: string; materialId: string; qtyPerItem: number; rented: boolean };
export type Charge = { id: string; label: string; amountCents: number; per: "item" | "once" };
export type EventItem = {
  id: string;
  sectionId: string;
  name: string;
  quantity: number;
  description: string;
  instructions: string;
  position: number;
  recipe: RecipeLine[];
  charges: Charge[];
};
export type EventSection = { id: string; name: string; position: number; items: EventItem[] };
/** Longest text each kind of field takes: the API schemas and the inputs share it. */
export const TEXT_LIMITS = { name: 120, short: 200, long: 4000 } as const;

export type EventPerson = { id: string; role: string; name: string; note: string; position: number };
export type EventType = "wedding" | "event";
export type EventSheet = {
  id: string;
  inquiryId: string | null;
  name: string;
  type: EventType;
  eventDate: string | null;
  eventTime: string | null;
  venue: string;
  venueAddress: string;
  guests: number | null;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  people: EventPerson[];
  sections: EventSection[];
  baseReturns: Record<string, number>; // materialId → devueltas
  materials: Record<string, Material>; // los usados en la hoja
};
export type MaterialTotal = {
  materialId: string;
  rented: boolean; // solo distingue filas en las bases; en flores es false
  exact: number;
  display: number;
  breakdown: { itemId: string; itemName: string; qty: number }[];
};
export type BaseReturn = { materialId: string; out: number; returned: number; pending: number };

export const DEFAULT_SECTION_NAMES = ["Ramo", "Personal", "Reception"] as const;

export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeMaterialKey(kind: MaterialKind, name: string, color: string | null): string {
  return `${kind}|${normalizeText(name)}|${normalizeText(color ?? "")}`;
}

const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;

export function computeEventTotals(
  sections: EventSection[],
  materials: Record<string, Material>,
): { flowers: MaterialTotal[]; bases: MaterialTotal[] } {
  const rows = new Map<string, MaterialTotal>();
  const items = [...sections].sort(byPosition).flatMap((s) => [...s.items].sort(byPosition));

  for (const item of items) {
    for (const line of item.recipe) {
      const rented = materials[line.materialId].kind === "base" && line.rented;
      const key = `${line.materialId}|${rented}`;
      const row = rows.get(key) ?? { materialId: line.materialId, rented, exact: 0, display: 0, breakdown: [] };
      rows.set(key, row);

      const qty = line.qtyPerItem * item.quantity;
      row.exact += qty;
      // La tolerancia evita que 7.000000000000001 se redondee a 8.
      row.display = Math.ceil(row.exact - 1e-9);

      const entry = row.breakdown.find((b) => b.itemId === item.id);
      if (entry) entry.qty += qty;
      else row.breakdown.push({ itemId: item.id, itemName: item.name, qty });
    }
  }

  const sorted = [...rows.values()].sort((a, b) => {
    const x = materials[a.materialId];
    const y = materials[b.materialId];
    return (
      x.name.localeCompare(y.name, "es") ||
      Number(b.rented) - Number(a.rented) ||
      (x.color ?? "").localeCompare(y.color ?? "", "es")
    );
  });

  return {
    flowers: sorted.filter((r) => materials[r.materialId].kind === "flower"),
    bases: sorted.filter((r) => materials[r.materialId].kind === "base"),
  };
}

export function baseReturnStatus(bases: MaterialTotal[], returns: Record<string, number>): BaseReturn[] {
  return bases
    .filter((b) => b.rented)
    .map((b) => {
      const out = b.display;
      const returned = Math.min(returns[b.materialId] ?? 0, out);
      return { materialId: b.materialId, out, returned, pending: out - returned };
    });
}

export function specialChargesTotalCents(sections: EventSection[]): number {
  return sections
    .flatMap((s) => s.items)
    .reduce(
      (total, item) =>
        total + item.charges.reduce((sum, c) => sum + c.amountCents * (c.per === "item" ? item.quantity : 1), 0),
      0,
    );
}

/** `eventDate` y `today` en formato YYYY-MM-DD. */
export function classifyEvent(eventDate: string | null, today: string): "upcoming" | "archive" {
  return eventDate === null || eventDate >= today ? "upcoming" : "archive";
}

/** As it is read: the iPad types curly quotes by itself, and two spaces look like one. */
const asRead = (s: string) => s.normalize("NFC").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();

/** Whether what was typed to delete an event is its name; the server and the button both ask this. */
export const confirmsEventName = (typed: string, name: string) => asRead(typed) === asRead(name);

export const findItem = (sheet: EventSheet, itemId: string): EventItem | undefined =>
  sheet.sections.flatMap((s) => s.items).find((i) => i.id === itemId);
