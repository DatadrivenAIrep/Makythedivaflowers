import type { EventItem, EventSheet, Material } from "@/lib/events";

const material = (id: string, extra: Partial<Material> & Pick<Material, "name">): Material => ({
  id, kind: "flower", color: null, unit: "stem", rentableDefault: false, ...extra,
});

const item = (id: string, name: string, quantity: number, extra: Partial<EventItem> = {}): EventItem => ({
  id, sectionId: "es_1", name, quantity, description: "", instructions: "", position: 0, recipe: [], charges: [], ...extra,
});

const line = (materialId: string, qtyPerItem: number, rented = false) => ({ id: `l_${materialId}`, materialId, qtyPerItem, rented });

export function emptySheet(extra: Partial<EventSheet> = {}): EventSheet {
  return {
    id: "ev_1", inquiryId: null, name: "Boda Ana", type: "wedding", eventDate: "2027-01-16", eventTime: "17:30",
    venue: "Crest Hollow", venueAddress: "8325 Jericho Tpke", guests: 120, contactName: "Ana", contactPhone: "5165550100",
    contactEmail: "", notes: "Entrar por atrás", createdAt: "", updatedAt: "", people: [], sections: [],
    baseReturns: {}, materials: {}, ...extra,
  };
}

/** 64 hydrangea stems, 1.5 rose bunches, 12 rented gold bases and 2 vases that stay. */
export function fullSheet(extra: Partial<EventSheet> = {}): EventSheet {
  return emptySheet({
    people: [{ id: "ep_1", role: "novia", name: "Ana", note: "llega a las 3", position: 0 }],
    materials: {
      m_hy: material("m_hy", { name: "Hydrangea", color: "blanca" }),
      m_ro: material("m_ro", { name: "Rosa", color: "blush", unit: "bunch" }),
      m_base: material("m_base", { name: "Base dorada alta", kind: "base", unit: "unit", rentableDefault: true }),
      m_vase: material("m_vase", { name: "Florero", kind: "base", unit: "unit" }),
    },
    sections: [
      {
        id: "es_1", name: "Reception", position: 0, items: [
          item("ei_1", "Centro de mesa alto", 12, {
            description: "Alto y redondo", instructions: "Sin eucalipto",
            recipe: [line("m_hy", 5), line("m_base", 1, true)],
            charges: [{ id: "c_1", label: "Renta de base", amountCents: 1500, per: "item" }],
          }),
          item("ei_2", "Ramo novia", 1, { position: 1, recipe: [line("m_hy", 4), line("m_ro", 1.5), line("m_vase", 2)] }),
        ],
      },
    ],
    ...extra,
  });
}
