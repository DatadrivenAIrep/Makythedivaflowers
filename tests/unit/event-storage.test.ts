// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { createInquiry, getInquiry } from "@/lib/inquiry-storage-db";
import type { EventSheet, MaterialKind } from "@/lib/events";
import {
  applyEventOp, createEvent, createEventFromInquiry, deleteEvent, getEvent, getEventIdForInquiry,
  listEvents, updateEventHeader, type EventOp,
} from "@/lib/event-storage";
import { findOrCreateMaterial, mergeMaterials } from "@/lib/material-storage";

beforeEach(() => { vi.stubEnv("SQLITE_FILE", ":memory:"); runMigrations(); });
afterEach(() => { vi.useRealTimers(); closeDb(); vi.unstubAllEnvs(); });

function material(name: string, kind: MaterialKind): string {
  return findOrCreateMaterial({ kind, name, rentableDefault: kind === "base" }).material.id;
}

function ok(eventId: string, op: EventOp): EventSheet {
  const r = applyEventOp(eventId, op);
  if (!r.ok) throw new Error(`${op.op}: ${r.error}`);
  return r.sheet;
}

const items = (s: EventSheet) => s.sections.flatMap((x) => x.items);

/** Event with one piece ×12, one rented base per piece, all 12 marked returned. */
function centerpieces() {
  const event = createEvent({ name: "Boda A", type: "wedding" });
  const sectionId = event.sections[2].id;
  const baseId = material("base", "base");
  const itemId = items(ok(event.id, { op: "item.add", sectionId, name: "Centro", quantity: 12 }))[0].id;
  ok(event.id, { op: "recipe.set", itemId, lines: [{ materialId: baseId, qtyPerItem: 1, rented: true }] });
  const sheet = ok(event.id, { op: "returns.set", materialId: baseId, returnedQty: 12 });
  return { id: event.id, sectionId, itemId, baseId, sheet };
}

function inquiry(type: "wedding" | "event" = "wedding") {
  return createInquiry({
    type, contactName: "Ana Pérez", contactEmail: "ana@x.com", contactPhone: "5165550100",
    venue: "The Carltun", guests: 120, eventDate: "2027-01-16", notes: "Jardín", sourceChannel: "manual",
  });
}

describe("createEvent", () => {
  it("una hoja nueva trae Ramo, Personal y Reception", () => {
    expect(createEvent({ name: "Boda A", type: "wedding" }).sections.map((s) => s.name)).toEqual(["Ramo", "Personal", "Reception"]);
  });

  it("guarda la cabecera y se puede volver a leer", () => {
    const e = createEvent({ name: "  Gala ", type: "event", venue: "Hall", guests: 80, eventTime: "18:30" });
    expect(getEvent(e.id)).toEqual(e);
    expect(e).toMatchObject({
      name: "Gala", type: "event", venue: "Hall", guests: 80, eventTime: "18:30",
      eventDate: null, inquiryId: null, notes: "", people: [], baseReturns: {}, materials: {},
    });
    expect(getEvent("nope")).toBeUndefined();
  });
});

describe("createEventFromInquiry", () => {
  it("crear desde solicitud copia datos y es idempotente", () => {
    const inq = inquiry();
    const before = getInquiry(inq.id);
    const a = createEventFromInquiry(inq.id)!;
    const b = createEventFromInquiry(inq.id)!;
    expect(b.id).toBe(a.id);
    expect(a).toMatchObject({
      name: "Boda Ana Pérez", type: "wedding", inquiryId: inq.id, venue: "The Carltun", guests: 120,
      eventDate: "2027-01-16", contactName: "Ana Pérez", contactEmail: "ana@x.com",
      contactPhone: inq.contactPhone, notes: "Jardín",
    });
    expect(getEventIdForInquiry(inq.id)).toBe(a.id);
    expect(listEvents()).toHaveLength(1);
    expect(getInquiry(inq.id)).toEqual(before);
  });

  it("un evento que no es boda se llama Evento", () => {
    expect(createEventFromInquiry(inquiry("event").id)).toMatchObject({ name: "Evento Ana Pérez", type: "event" });
  });

  it("las notas reúnen lo que escribió el cliente, las notas y la empresa", () => {
    const base = {
      type: "event" as const, contactName: "Ana", contactEmail: "a@x.com", contactPhone: "5165550100", sourceChannel: "web" as const,
    };
    const notes = (extra: { vibe?: string; notes?: string; company?: string }) =>
      createEventFromInquiry(createInquiry({ ...base, ...extra }).id)!.notes;
    expect(notes({ vibe: " Jardín romántico ", notes: "Llamar martes", company: "Acme" }))
      .toBe("Jardín romántico\n\nLlamar martes\n\nEmpresa: Acme");
    expect(notes({ vibe: "Solo flores blancas", notes: "  " })).toBe("Solo flores blancas");
    expect(notes({ company: "Acme" })).toBe("Empresa: Acme");
    expect(notes({})).toBe("");
    expect(notes({ vibe: "v".repeat(2000), notes: "n".repeat(4000) })).toHaveLength(4000);
  });

  it("solicitud inexistente no crea nada", () => {
    expect(createEventFromInquiry("nope")).toBeUndefined();
    expect(getEventIdForInquiry("nope")).toBeUndefined();
    expect(listEvents()).toEqual([]);
  });
});

describe("updateEventHeader", () => {
  it("cambia solo lo enviado y permite vaciar fecha e invitados", () => {
    vi.useFakeTimers({ now: new Date("2026-12-25T10:00:00Z") });
    const e = createEvent({ name: "A", type: "event", venue: "Hall", eventDate: "2027-01-01", guests: 5 });
    vi.setSystemTime(new Date("2026-12-25T11:00:00Z"));
    const u = updateEventHeader(e.id, { eventDate: null, guests: null, notes: "x", name: "  " })!;
    expect(u).toMatchObject({ name: "A", venue: "Hall", eventDate: null, guests: null, notes: "x" });
    expect(u.updatedAt).toBe("2026-12-25T11:00:00.000Z");
    expect(updateEventHeader("nope", { notes: "x" })).toBeUndefined();
  });
});

describe("personas, bloques y piezas", () => {
  it("agrega, edita y quita personas", () => {
    const e = createEvent({ name: "A", type: "wedding" });
    const added = ok(e.id, { op: "person.add", role: "Novia", name: " Ana " });
    const id = added.people[0].id;
    expect(added.people[0]).toMatchObject({ role: "Novia", name: "Ana", note: "" });
    expect(ok(e.id, { op: "person.update", id, note: "alergia" }).people[0]).toMatchObject({ name: "Ana", note: "alergia" });
    expect(ok(e.id, { op: "person.remove", id }).people).toEqual([]);
  });

  it("mueve bloques intercambiando posiciones y en el borde no hace nada", () => {
    const e = createEvent({ name: "A", type: "wedding" });
    const [ramo, , reception] = e.sections;
    const names = (s: EventSheet) => s.sections.map((x) => x.name);
    expect(names(ok(e.id, { op: "section.move", id: ramo.id, direction: "up" }))).toEqual(["Ramo", "Personal", "Reception"]);
    expect(names(ok(e.id, { op: "section.move", id: ramo.id, direction: "down" }))).toEqual(["Personal", "Ramo", "Reception"]);
    expect(names(ok(e.id, { op: "section.move", id: reception.id, direction: "down" }))).toEqual(["Personal", "Ramo", "Reception"]);
    expect(names(ok(e.id, { op: "section.rename", id: ramo.id, name: "Novia" }))).toEqual(["Personal", "Novia", "Reception"]);
    expect(names(ok(e.id, { op: "section.add", name: "Iglesia" }))).toEqual(["Personal", "Novia", "Reception", "Iglesia"]);
  });

  it("mueve y edita piezas dentro de su bloque", () => {
    const e = createEvent({ name: "A", type: "wedding" });
    const sectionId = e.sections[0].id;
    ok(e.id, { op: "item.add", sectionId, name: "Uno" });
    const two = ok(e.id, { op: "item.add", sectionId, name: "Dos" });
    const [uno, dos] = two.sections[0].items;
    expect(uno).toMatchObject({ quantity: 1, description: "", instructions: "" });
    const moved = ok(e.id, { op: "item.move", id: dos.id, direction: "up" });
    expect(moved.sections[0].items.map((i) => i.name)).toEqual(["Dos", "Uno"]);
    const edited = ok(e.id, { op: "item.update", id: uno.id, description: "alto", instructions: "sin lirios" });
    expect(edited.sections[0].items[1]).toMatchObject({ name: "Uno", quantity: 1, description: "alto", instructions: "sin lirios" });
  });

  it("borrar un bloque borra sus piezas, recetas, cobros y devoluciones", () => {
    const c = centerpieces();
    ok(c.id, { op: "charges.set", itemId: c.itemId, charges: [{ label: "Montaje", amountCents: 500, per: "once" }] });
    const sheet = ok(c.id, { op: "section.remove", id: c.sectionId });
    expect(items(sheet)).toEqual([]);
    expect(sheet.baseReturns).toEqual({});
    for (const table of ["event_items", "event_item_materials", "event_item_charges", "event_base_returns"]) {
      expect(getDb().prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()).toEqual({ n: 0 });
    }
  });
});

describe("receta, cobros y devoluciones", () => {
  it("la hoja incluye los materiales de sus recetas", () => {
    const c = centerpieces();
    expect(c.sheet.materials).toEqual({
      [c.baseId]: { id: c.baseId, kind: "base", name: "base", color: null, unit: "unit", rentableDefault: true },
    });
    expect(c.sheet.baseReturns).toEqual({ [c.baseId]: 12 });
  });

  it("bajar la cantidad de la pieza recorta las devueltas", () => {
    const c = centerpieces();
    const sheet = ok(c.id, { op: "item.update", id: c.itemId, quantity: 8 });
    expect(sheet.baseReturns[c.baseId]).toBe(8);
  });

  it("no permite devolver más de lo que salió", () => {
    const c = centerpieces();
    expect(ok(c.id, { op: "returns.set", materialId: c.baseId, returnedQty: 99 }).baseReturns[c.baseId]).toBe(12);
  });

  it("quitar la base de la receta borra su devolución", () => {
    const c = centerpieces();
    const sheet = ok(c.id, { op: "recipe.set", itemId: c.itemId, lines: [] });
    expect(sheet.baseReturns[c.baseId]).toBeUndefined();
    expect(sheet.materials).toEqual({});
  });

  it("dejar la base como vendida o borrar la pieza borra su devolución", () => {
    const c = centerpieces();
    const sold = ok(c.id, { op: "recipe.set", itemId: c.itemId, lines: [{ materialId: c.baseId, qtyPerItem: 1, rented: false }] });
    expect(sold.baseReturns).toEqual({});
    ok(c.id, { op: "recipe.set", itemId: c.itemId, lines: [{ materialId: c.baseId, qtyPerItem: 1, rented: true }] });
    ok(c.id, { op: "returns.set", materialId: c.baseId, returnedQty: 3 });
    expect(ok(c.id, { op: "item.remove", id: c.itemId }).baseReturns).toEqual({});
  });

  it("recipe.set suma líneas repetidas", () => {
    const c = centerpieces();
    const rose = material("rose", "flower");
    const sheet = ok(c.id, {
      op: "recipe.set", itemId: c.itemId,
      lines: [
        { materialId: rose, qtyPerItem: 2, rented: false },
        { materialId: rose, qtyPerItem: 3, rented: false },
        { materialId: c.baseId, qtyPerItem: 1, rented: true },
        { materialId: c.baseId, qtyPerItem: 1, rented: false },
      ],
    });
    expect(items(sheet)[0].recipe.map(({ materialId, qtyPerItem, rented }) => ({ materialId, qtyPerItem, rented }))).toEqual([
      { materialId: rose, qtyPerItem: 5, rented: false },
      { materialId: c.baseId, qtyPerItem: 1, rented: true },
      { materialId: c.baseId, qtyPerItem: 1, rented: false },
    ]);
  });

  it("charges.set reemplaza los cobros de la pieza", () => {
    const c = centerpieces();
    ok(c.id, { op: "charges.set", itemId: c.itemId, charges: [{ label: "Viejo", amountCents: 1, per: "once" }] });
    const sheet = ok(c.id, { op: "charges.set", itemId: c.itemId, charges: [{ label: " Renta ", amountCents: 0, per: "item" }] });
    expect(items(sheet)[0].charges).toEqual([{ id: expect.any(String), label: "Renta", amountCents: 0, per: "item" }]);
  });
});

describe("base de la edición", () => {
  const recipe = (id: string) => items(getEvent(id)!)[0].recipe.map(({ materialId, qtyPerItem, rented }) => ({ materialId, qtyPerItem, rented }));

  it("recipe.set con la receta guardada como base se aplica; con otra es stale y no escribe", () => {
    const c = centerpieces();
    const rose = { materialId: material("rose", "flower"), qtyPerItem: 5, rented: false };
    const old = recipe(c.id);
    ok(c.id, { op: "recipe.set", itemId: c.itemId, base: old, lines: [...old, rose] });
    const before = getEvent(c.id);
    expect(applyEventOp(c.id, { op: "recipe.set", itemId: c.itemId, base: old, lines: [{ ...old[0], qtyPerItem: 2 }] }))
      .toEqual({ ok: false, error: "stale" });
    expect(applyEventOp(c.id, { op: "recipe.set", itemId: c.itemId, base: [], lines: [rose] })).toEqual({ ok: false, error: "stale" });
    expect(getEvent(c.id)).toEqual(before);
  });

  it("repetir un guardado cuya respuesta se perdió no es un conflicto", () => {
    const c = centerpieces();
    const base = recipe(c.id);
    const op: EventOp = { op: "recipe.set", itemId: c.itemId, base, lines: [{ ...base[0], qtyPerItem: 3 }] };
    ok(c.id, op);
    expect(items(ok(c.id, op))[0].recipe).toMatchObject([{ qtyPerItem: 3 }]);
    const charge = { label: "Renta", amountCents: 100, per: "item" as const };
    const add: EventOp = { op: "charges.set", itemId: c.itemId, base: [], charges: [charge] };
    ok(c.id, add);
    expect(items(ok(c.id, add))[0].charges).toMatchObject([charge]);
  });

  it("charges.set con otra base es stale y no escribe", () => {
    const c = centerpieces();
    const charge = { label: "Renta", amountCents: 100, per: "item" as const };
    ok(c.id, { op: "charges.set", itemId: c.itemId, base: [], charges: [charge] });
    const before = getEvent(c.id);
    expect(applyEventOp(c.id, { op: "charges.set", itemId: c.itemId, base: [], charges: [{ ...charge, label: "Montaje" }] }))
      .toEqual({ ok: false, error: "stale" });
    expect(getEvent(c.id)).toEqual(before);
  });

  it("fusionar un material de la receta vuelve vieja la base", () => {
    const c = centerpieces();
    const [rose, pink] = [material("rose", "flower"), material("pink", "flower")];
    ok(c.id, { op: "recipe.set", itemId: c.itemId, lines: [{ materialId: rose, qtyPerItem: 5, rented: false }] });
    const base = recipe(c.id);
    expect(mergeMaterials(rose, pink)).toEqual({ ok: true });
    expect(applyEventOp(c.id, { op: "recipe.set", itemId: c.itemId, base, lines: [{ ...base[0], qtyPerItem: 6 }] }))
      .toEqual({ ok: false, error: "stale" });
    expect(recipe(c.id)).toEqual([{ materialId: pink, qtyPerItem: 5, rented: false }]);
  });
});

describe("validación", () => {
  it("rechaza cantidad 0, qty negativa y flor marcada rentada", () => {
    const c = centerpieces();
    const rose = material("rose", "flower");
    const before = getEvent(c.id);
    const bad: EventOp[] = [
      { op: "item.add", sectionId: c.sectionId, name: "X", quantity: 0 },
      { op: "item.update", id: c.itemId, name: "Nuevo", quantity: 0 },
      { op: "item.update", id: c.itemId, quantity: 1.5 },
      { op: "recipe.set", itemId: c.itemId, lines: [{ materialId: rose, qtyPerItem: -1, rented: false }] },
      { op: "recipe.set", itemId: c.itemId, lines: [{ materialId: rose, qtyPerItem: 0, rented: false }] },
      { op: "recipe.set", itemId: c.itemId, lines: [{ materialId: rose, qtyPerItem: 1, rented: true }] },
      { op: "charges.set", itemId: c.itemId, charges: [{ label: "A", amountCents: -1, per: "once" }] },
      { op: "charges.set", itemId: c.itemId, charges: [{ label: "A", amountCents: 1.5, per: "once" }] },
      { op: "charges.set", itemId: c.itemId, charges: [{ label: " ", amountCents: 1, per: "once" }] },
      { op: "returns.set", materialId: c.baseId, returnedQty: -1 },
      { op: "returns.set", materialId: c.baseId, returnedQty: 1.5 },
      { op: "person.add", role: "Novia", name: "  " },
      { op: "section.add", name: "" },
      { op: "item.add", sectionId: c.sectionId, name: " " },
    ];
    for (const op of bad) expect(applyEventOp(c.id, op), JSON.stringify(op)).toEqual({ ok: false, error: "invalid" });
    expect(getEvent(c.id)).toEqual(before);
  });

  it("un material que ya no existe es stale, no un dato inválido", () => {
    const c = centerpieces();
    const before = getEvent(c.id);
    const ops: EventOp[] = [
      { op: "recipe.set", itemId: c.itemId, lines: [{ materialId: "nope", qtyPerItem: 1, rented: false }] },
      { op: "returns.set", materialId: "nope", returnedQty: 1 },
    ];
    for (const op of ops) expect(applyEventOp(c.id, op), op.op).toEqual({ ok: false, error: "stale" });
    expect(getEvent(c.id)).toEqual(before);
  });

  it("una op con id de otro evento es not_found", () => {
    const c = centerpieces();
    const person = ok(c.id, { op: "person.add", role: "Novia", name: "Ana" }).people[0].id;
    const other = createEvent({ name: "B", type: "event" });
    const before = getEvent(c.id);
    const ops: EventOp[] = [
      { op: "person.update", id: person, name: "Z" },
      { op: "person.remove", id: person },
      { op: "section.rename", id: c.sectionId, name: "Z" },
      { op: "section.move", id: c.sectionId, direction: "up" },
      { op: "section.remove", id: c.sectionId },
      { op: "item.add", sectionId: c.sectionId, name: "Z" },
      { op: "item.update", id: c.itemId, name: "Z" },
      { op: "item.move", id: c.itemId, direction: "up" },
      { op: "item.remove", id: c.itemId },
      { op: "recipe.set", itemId: c.itemId, lines: [] },
      { op: "charges.set", itemId: c.itemId, charges: [] },
    ];
    for (const op of ops) expect(applyEventOp(other.id, op), op.op).toEqual({ ok: false, error: "not_found" });
    expect(applyEventOp("nope", { op: "section.add", name: "Z" })).toEqual({ ok: false, error: "not_found" });
    expect(getEvent(c.id)).toEqual(before);
  });

  it("una op aplicada actualiza updatedAt", () => {
    vi.useFakeTimers({ now: new Date("2026-12-25T10:00:00Z") });
    const e = createEvent({ name: "A", type: "event" });
    vi.setSystemTime(new Date("2026-12-25T11:00:00Z"));
    expect(ok(e.id, { op: "section.add", name: "Z" }).updatedAt).toBe("2026-12-25T11:00:00.000Z");
  });
});

describe("listEvents", () => {
  it("resume piezas y bases pendientes", () => {
    const c = centerpieces();
    ok(c.id, { op: "returns.set", materialId: c.baseId, returnedQty: 5 });
    expect(listEvents()).toEqual([
      { id: c.id, name: "Boda A", type: "wedding", eventDate: null, venue: "", itemCount: 1, pendingBases: 7, coverToken: null },
    ]);
  });

  it("buscar encuentra por nombre de persona sin tildes", () => {
    const { id } = createEvent({ name: "Boda A", type: "wedding" });
    createEvent({ name: "Otra", type: "event" });
    ok(id, { op: "person.add", role: "Novia", name: "Ana Pérez" });
    expect(listEvents({ q: "perez" }).map((e) => e.id)).toEqual([id]);
  });

  it("busca por nombre del evento y venue sin distinguir mayúsculas", () => {
    const a = createEvent({ name: "Gala Ñandú", type: "event" });
    const b = createEvent({ name: "B", type: "event", venue: "The Carltun" });
    expect(listEvents({ q: "NANDU" }).map((e) => e.id)).toEqual([a.id]);
    expect(listEvents({ q: "carlt" }).map((e) => e.id)).toEqual([b.id]);
    expect(listEvents({ q: "zzz" })).toEqual([]);
    expect(listEvents({ q: "  " })).toHaveLength(2);
  });
});

describe("deleteEvent", () => {
  it("deleteEvent no deja filas huérfanas", () => {
    const c = centerpieces();
    ok(c.id, { op: "person.add", role: "Novia", name: "Ana" });
    ok(c.id, { op: "charges.set", itemId: c.itemId, charges: [{ label: "Montaje", amountCents: 5, per: "once" }] });
    getDb().prepare(
      `INSERT INTO event_files (id, event_id, item_id, kind, token, mime, bytes, original_name, created_at)
       VALUES ('f1', ?, ?, 'photo', 't', 'image/jpeg', 1, 'a.jpg', 'now')`,
    ).run(c.id, c.itemId);
    getDb().prepare(
      `INSERT INTO event_uploads (id, event_id, item_id, kind, mime, original_name, total_bytes, received_bytes, next_index, created_at)
       VALUES ('u1', ?, NULL, 'photo', 'image/jpeg', 'a.jpg', 1, 0, 0, 'now')`,
    ).run(c.id);
    expect(deleteEvent(c.id)).toBe(true);
    for (const table of [
      "events", "event_people", "event_sections", "event_items", "event_item_materials",
      "event_item_charges", "event_base_returns", "event_files", "event_uploads",
    ]) {
      expect(getDb().prepare(`SELECT COUNT(*) AS n FROM ${table}`).get(), table).toEqual({ n: 0 });
    }
    expect(getDb().prepare("SELECT COUNT(*) AS n FROM materials").get()).toEqual({ n: 1 });
    expect(deleteEvent(c.id)).toBe(false);
  });
});
