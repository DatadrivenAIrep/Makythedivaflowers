import "server-only";
import { getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { withTransaction } from "@/lib/db-tx";
import { getInquiry } from "@/lib/inquiry-storage-db";
import {
  DEFAULT_SECTION_NAMES,
  TEXT_LIMITS,
  baseReturnStatus,
  computeEventTotals,
  normalizeText,
  type Charge,
  type EventItem,
  type EventPerson,
  type EventSection,
  type EventSheet,
  type EventType,
  type Material,
  type MaterialKind,
  type MaterialUnit,
  type RecipeLine,
} from "@/lib/events";

export type EventSummary = {
  id: string;
  name: string;
  type: EventType;
  eventDate: string | null;
  venue: string;
  itemCount: number;
  pendingBases: number;
  /** Token of the event's oldest photo, for the board's picture. */
  coverToken: string | null;
};

export type EventHeaderPatch = Partial<
  Pick<
    EventSheet,
    | "name" | "type" | "eventDate" | "eventTime" | "venue" | "venueAddress"
    | "guests" | "contactName" | "contactPhone" | "contactEmail" | "notes"
  >
>;

export type RecipeInput = Omit<RecipeLine, "id">;
export type ChargeInput = Omit<Charge, "id">;

export type EventOp =
  | { op: "person.add"; role: string; name: string; note?: string }
  | { op: "person.update"; id: string; role?: string; name?: string; note?: string }
  | { op: "person.remove"; id: string }
  | { op: "section.add"; name: string }
  | { op: "section.rename"; id: string; name: string }
  | { op: "section.move"; id: string; direction: "up" | "down" }
  | { op: "section.remove"; id: string }
  | { op: "item.add"; sectionId: string; name: string; quantity?: number }
  | { op: "item.update"; id: string; name?: string; quantity?: number; description?: string; instructions?: string }
  | { op: "item.move"; id: string; direction: "up" | "down" }
  | { op: "item.remove"; id: string }
  // `base` is the list the edit was made on: if the stored one is different by now, nothing is written.
  | { op: "recipe.set"; itemId: string; lines: RecipeInput[]; base?: RecipeInput[] }
  | { op: "charges.set"; itemId: string; charges: ChargeInput[]; base?: ChargeInput[] }
  | { op: "returns.set"; materialId: string; returnedQty: number };

/** `stale`: the sheet changed under the edit (another list, or a material that is gone). */
export type OpError = "not_found" | "invalid" | "stale";

const HEADER_COLUMNS: Record<keyof EventHeaderPatch, string> = {
  name: "name",
  type: "type",
  eventDate: "event_date",
  eventTime: "event_time",
  venue: "venue",
  venueAddress: "venue_address",
  guests: "guests",
  contactName: "contact_name",
  contactPhone: "contact_phone",
  contactEmail: "contact_email",
  notes: "notes",
};

type EventRow = {
  id: string; inquiry_id: string | null; name: string; type: string; event_date: string | null;
  event_time: string | null; venue: string; venue_address: string; guests: number | null;
  contact_name: string; contact_phone: string; contact_email: string; notes: string;
  created_at: string; updated_at: string;
};
type ItemRow = {
  id: string; section_id: string; name: string; quantity: number; description: string;
  instructions: string; position: number;
};
type RecipeRow = {
  id: string; item_id: string; material_id: string; qty_per_item: number; rented: number;
  kind: string; name: string; color: string | null; unit: string; rentable_default: number;
};
type ChargeRow = { id: string; item_id: string; label: string; amount_cents: number; per: string };

function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/** Ids of one event's items; used to scope item, recipe and charge queries. */
const EVENT_ITEM_IDS = `SELECT i.id FROM event_items i
  JOIN event_sections s ON s.id = i.section_id WHERE s.event_id = ?`;

function loadSheet(id: string): EventSheet | undefined {
  const db = getDb();
  const row = db.prepare("SELECT * FROM events WHERE id = ?").get(id) as EventRow | undefined;
  if (!row) return undefined;

  const people = (
    db.prepare("SELECT id, role, name, note, position FROM event_people WHERE event_id = ? ORDER BY position")
      .all(id) as EventPerson[]
  ).map((p) => ({ ...p })); // node:sqlite rows have a null prototype

  const materials: Record<string, Material> = {};
  const recipes = new Map<string, RecipeLine[]>();
  const recipeRows = db
    .prepare(
      `SELECT l.id, l.item_id, l.material_id, l.qty_per_item, l.rented,
              m.kind, m.name, m.color, m.unit, m.rentable_default
         FROM event_item_materials l JOIN materials m ON m.id = l.material_id
        WHERE l.item_id IN (${EVENT_ITEM_IDS})
        ORDER BY l.rowid`,
    )
    .all(id) as RecipeRow[];
  for (const r of recipeRows) {
    materials[r.material_id] = {
      id: r.material_id,
      kind: r.kind as MaterialKind,
      name: r.name,
      color: r.color,
      unit: r.unit as MaterialUnit,
      rentableDefault: r.rentable_default === 1,
    };
    const lines = recipes.get(r.item_id) ?? [];
    lines.push({ id: r.id, materialId: r.material_id, qtyPerItem: r.qty_per_item, rented: r.rented === 1 });
    recipes.set(r.item_id, lines);
  }

  const charges = new Map<string, Charge[]>();
  const chargeRows = db
    .prepare(`SELECT * FROM event_item_charges WHERE item_id IN (${EVENT_ITEM_IDS}) ORDER BY rowid`)
    .all(id) as ChargeRow[];
  for (const c of chargeRows) {
    const list = charges.get(c.item_id) ?? [];
    list.push({ id: c.id, label: c.label, amountCents: c.amount_cents, per: c.per as Charge["per"] });
    charges.set(c.item_id, list);
  }

  const items: EventItem[] = (
    db.prepare(`SELECT * FROM event_items WHERE id IN (${EVENT_ITEM_IDS}) ORDER BY position`).all(id) as ItemRow[]
  ).map((i) => ({
    id: i.id,
    sectionId: i.section_id,
    name: i.name,
    quantity: i.quantity,
    description: i.description,
    instructions: i.instructions,
    position: i.position,
    recipe: recipes.get(i.id) ?? [],
    charges: charges.get(i.id) ?? [],
  }));

  const sections: EventSection[] = (
    db.prepare("SELECT id, name, position FROM event_sections WHERE event_id = ? ORDER BY position")
      .all(id) as { id: string; name: string; position: number }[]
  ).map((s) => ({ id: s.id, name: s.name, position: s.position, items: items.filter((i) => i.sectionId === s.id) }));

  const baseReturns = Object.fromEntries(
    (
      db.prepare("SELECT material_id, returned_qty FROM event_base_returns WHERE event_id = ?")
        .all(id) as { material_id: string; returned_qty: number }[]
    ).map((r) => [r.material_id, r.returned_qty]),
  );

  return {
    id: row.id,
    inquiryId: row.inquiry_id,
    name: row.name,
    type: row.type as EventType,
    eventDate: row.event_date,
    eventTime: row.event_time,
    venue: row.venue,
    venueAddress: row.venue_address,
    guests: row.guests,
    contactName: row.contact_name,
    contactPhone: row.contact_phone,
    contactEmail: row.contact_email,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    people,
    sections,
    baseReturns,
    materials,
  };
}

function baseStatus(sheet: EventSheet) {
  return baseReturnStatus(computeEventTotals(sheet.sections, sheet.materials).bases, sheet.baseReturns);
}

function insertEvent(input: { name: string; type: EventType } & EventHeaderPatch, inquiryId: string | null): string {
  const db = getDb();
  const id = newId("ev");
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO events (id, inquiry_id, name, type, event_date, event_time, venue, venue_address,
       guests, contact_name, contact_phone, contact_email, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id, inquiryId, input.name.trim(), input.type, input.eventDate ?? null, input.eventTime ?? null,
    input.venue ?? "", input.venueAddress ?? "", input.guests ?? null, input.contactName ?? "",
    input.contactPhone ?? "", input.contactEmail ?? "", input.notes ?? "", now, now,
  );
  const section = db.prepare("INSERT INTO event_sections (id, event_id, name, position) VALUES (?, ?, ?, ?)");
  DEFAULT_SECTION_NAMES.forEach((name, position) => section.run(newId("es"), id, name, position));
  return id;
}

export function createEvent(input: { name: string; type: EventType } & EventHeaderPatch): EventSheet {
  runMigrations();
  return withTransaction(() => loadSheet(insertEvent(input, null))!);
}

/** `vibe` is what the client wrote on the website; `notes` is what the shop added. */
function inquiryNotes({ vibe, notes, company }: { vibe?: string; notes?: string; company?: string }): string {
  const employer = company?.trim();
  return [vibe?.trim(), notes?.trim(), employer && `Empresa: ${employer}`]
    .filter(Boolean)
    .join("\n\n")
    .slice(0, TEXT_LIMITS.long);
}

/** One sheet per inquiry: the data is copied once and never resynced. */
export function createEventFromInquiry(inquiryId: string): EventSheet | undefined {
  runMigrations();
  return withTransaction(() => {
    const existing = getEventIdForInquiry(inquiryId);
    if (existing) return loadSheet(existing);
    const inquiry = getInquiry(inquiryId)?.inquiry;
    if (!inquiry) return undefined;
    // A sheet is either a wedding or an event; "contact" inquiries count as events.
    const type: EventType = inquiry.type === "wedding" ? "wedding" : "event";
    const id = insertEvent(
      {
        name: `${type === "wedding" ? "Boda" : "Evento"} ${inquiry.contactName}`,
        type,
        eventDate: inquiry.eventDate,
        venue: inquiry.venue,
        guests: inquiry.guests,
        contactName: inquiry.contactName,
        contactPhone: inquiry.contactPhone,
        contactEmail: inquiry.contactEmail,
        notes: inquiryNotes(inquiry),
      },
      inquiryId,
    );
    return loadSheet(id);
  });
}

export function getEvent(id: string): EventSheet | undefined {
  runMigrations();
  return loadSheet(id);
}

export function getEventIdForInquiry(inquiryId: string): string | undefined {
  runMigrations();
  const row = getDb().prepare("SELECT id FROM events WHERE inquiry_id = ?").get(inquiryId) as
    | { id: string }
    | undefined;
  return row?.id;
}

/** inquiryId → sheet id, for those of `inquiryIds` that have a sheet. */
export function getEventIdsForInquiries(inquiryIds: string[]): Record<string, string> {
  return Object.fromEntries(
    inquiryIds.flatMap((inquiryId) => {
      const eventId = getEventIdForInquiry(inquiryId);
      return eventId ? [[inquiryId, eventId]] : [];
    }),
  );
}

/** eventId → token of its oldest photo. */
function coverTokens(): Map<string, string> {
  const rows = getDb()
    .prepare("SELECT event_id, token FROM event_files WHERE kind = 'photo' ORDER BY created_at DESC, rowid DESC")
    .all() as { event_id: string; token: string }[];
  return new Map(rows.map((r) => [r.event_id, r.token])); // the last write per event is its oldest photo
}

/** Dated events first (soonest first), then the undated ones. */
export function listEvents(opts: { q?: string } = {}): EventSummary[] {
  runMigrations();
  const q = normalizeText(opts.q ?? "");
  const ids = getDb()
    .prepare("SELECT id FROM events ORDER BY event_date IS NULL, event_date, created_at")
    .all() as { id: string }[];
  const covers = coverTokens();
  return ids
    .map(({ id }) => loadSheet(id)!)
    .filter((e) => [e.name, e.venue, ...e.people.map((p) => p.name)].some((text) => normalizeText(text).includes(q)))
    .map((e) => ({
      id: e.id,
      name: e.name,
      type: e.type,
      eventDate: e.eventDate,
      venue: e.venue,
      itemCount: e.sections.reduce((n, s) => n + s.items.length, 0),
      pendingBases: baseStatus(e).reduce((n, b) => n + b.pending, 0),
      coverToken: covers.get(e.id) ?? null,
    }));
}

/** Keys left undefined are not touched; a blank name is ignored. */
export function updateEventHeader(id: string, patch: EventHeaderPatch): EventSheet | undefined {
  runMigrations();
  const sets = ["updated_at = ?"];
  const values: unknown[] = [new Date().toISOString()];
  for (const key of Object.keys(HEADER_COLUMNS) as (keyof EventHeaderPatch)[]) {
    let value = patch[key];
    if (value === undefined) continue;
    if (key === "name") {
      value = String(value).trim();
      if (!value) continue;
    }
    sets.push(`${HEADER_COLUMNS[key]} = ?`);
    values.push(value);
  }
  getDb().prepare(`UPDATE events SET ${sets.join(", ")} WHERE id = ?`).run(...values, id);
  return loadSheet(id);
}

type OrderedTable = "event_people" | "event_sections" | "event_items";

function nextPosition(table: OrderedTable, parentColumn: string, parentId: string): number {
  const row = getDb()
    .prepare(`SELECT COALESCE(MAX(position), -1) + 1 AS n FROM ${table} WHERE ${parentColumn} = ?`)
    .get(parentId) as { n: number };
  return row.n;
}

/** Swap positions with the neighbour under the same parent; no-op at the edge. */
function move(table: OrderedTable, parentColumn: string, id: string, direction: "up" | "down"): void {
  const db = getDb();
  const self = db.prepare(`SELECT ${parentColumn} AS parent, position FROM ${table} WHERE id = ?`).get(id) as {
    parent: string;
    position: number;
  };
  const [compare, order] = direction === "up" ? ["<", "DESC"] : [">", "ASC"];
  const other = db
    .prepare(
      `SELECT id, position FROM ${table} WHERE ${parentColumn} = ? AND position ${compare} ?
        ORDER BY position ${order} LIMIT 1`,
    )
    .get(self.parent, self.position) as { id: string; position: number } | undefined;
  if (!other) return;
  const update = db.prepare(`UPDATE ${table} SET position = ? WHERE id = ?`);
  update.run(other.position, id);
  update.run(self.position, other.id);
}

/** UPDATE only the columns whose value is not undefined. */
function updateRow(table: OrderedTable, id: string, columns: Record<string, string | number | undefined>): void {
  const entries = Object.entries(columns).filter(([, value]) => value !== undefined);
  if (entries.length === 0) return;
  getDb()
    .prepare(`UPDATE ${table} SET ${entries.map(([c]) => `${c} = ?`).join(", ")} WHERE id = ?`)
    .run(...entries.map(([, value]) => value), id);
}

const isBlank = (value: string) => value.trim() === "";
const isQuantity = (value: number) => Number.isInteger(value) && value >= 1;
const isCount = (value: number) => Number.isInteger(value) && value >= 0;

const exists = (sql: string, ...params: string[]) => getDb().prepare(sql).get(...params) !== undefined;
const hasPerson = (eventId: string, id: string) =>
  exists("SELECT 1 FROM event_people WHERE event_id = ? AND id = ?", eventId, id);
const hasSection = (eventId: string, id: string) =>
  exists("SELECT 1 FROM event_sections WHERE event_id = ? AND id = ?", eventId, id);
const hasItem = (eventId: string, id: string) =>
  exists(`${EVENT_ITEM_IDS} AND i.id = ?`, eventId, id);

function materialKind(id: string): MaterialKind | undefined {
  const row = getDb().prepare("SELECT kind FROM materials WHERE id = ?").get(id) as { kind: MaterialKind } | undefined;
  return row?.kind;
}

type Values = (string | number | boolean)[][];
const recipeValues = (lines: RecipeInput[]): Values => lines.map((l) => [l.materialId, l.qtyPerItem, l.rented]);
const chargeValues = (charges: ChargeInput[]): Values => charges.map((c) => [c.label, c.amountCents, c.per]);

/**
 * How a list about to be replaced compares with the one the edit was made on.
 * "done": it already holds the new values, as when the answer to an earlier try got lost.
 */
function checkBase(stored: Values, base: Values | undefined, next: Values): "ok" | "done" | "stale" {
  const same = (a: Values, b: Values) => JSON.stringify(a) === JSON.stringify(b);
  if (!base || same(stored, base)) return "ok";
  return same(stored, next) ? "done" : "stale";
}

/** Every check runs before the first write, so a rejected op changes nothing. */
function runOp(eventId: string, op: EventOp): OpError | null {
  const db = getDb();
  switch (op.op) {
    case "person.add":
      if (isBlank(op.name)) return "invalid";
      db.prepare("INSERT INTO event_people (id, event_id, role, name, note, position) VALUES (?, ?, ?, ?, ?, ?)").run(
        newId("ep"), eventId, op.role.trim(), op.name.trim(), op.note ?? "",
        nextPosition("event_people", "event_id", eventId),
      );
      return null;
    case "person.update":
      if (!hasPerson(eventId, op.id)) return "not_found";
      if (op.name !== undefined && isBlank(op.name)) return "invalid";
      updateRow("event_people", op.id, { role: op.role?.trim(), name: op.name?.trim(), note: op.note });
      return null;
    case "person.remove":
      if (!hasPerson(eventId, op.id)) return "not_found";
      db.prepare("DELETE FROM event_people WHERE id = ?").run(op.id);
      return null;
    case "section.add":
      if (isBlank(op.name)) return "invalid";
      db.prepare("INSERT INTO event_sections (id, event_id, name, position) VALUES (?, ?, ?, ?)").run(
        newId("es"), eventId, op.name.trim(), nextPosition("event_sections", "event_id", eventId),
      );
      return null;
    case "section.rename":
      if (!hasSection(eventId, op.id)) return "not_found";
      if (isBlank(op.name)) return "invalid";
      updateRow("event_sections", op.id, { name: op.name.trim() });
      return null;
    case "section.move":
      if (!hasSection(eventId, op.id)) return "not_found";
      move("event_sections", "event_id", op.id, op.direction);
      return null;
    case "section.remove":
      if (!hasSection(eventId, op.id)) return "not_found";
      db.prepare("DELETE FROM event_sections WHERE id = ?").run(op.id); // cascades to items
      return null;
    case "item.add": {
      if (!hasSection(eventId, op.sectionId)) return "not_found";
      const quantity = op.quantity ?? 1;
      if (isBlank(op.name) || !isQuantity(quantity)) return "invalid";
      db.prepare("INSERT INTO event_items (id, section_id, name, quantity, position) VALUES (?, ?, ?, ?, ?)").run(
        newId("ei"), op.sectionId, op.name.trim(), quantity,
        nextPosition("event_items", "section_id", op.sectionId),
      );
      return null;
    }
    case "item.update":
      if (!hasItem(eventId, op.id)) return "not_found";
      if (op.name !== undefined && isBlank(op.name)) return "invalid";
      if (op.quantity !== undefined && !isQuantity(op.quantity)) return "invalid";
      updateRow("event_items", op.id, {
        name: op.name?.trim(),
        quantity: op.quantity,
        description: op.description,
        instructions: op.instructions,
      });
      return null;
    case "item.move":
      if (!hasItem(eventId, op.id)) return "not_found";
      move("event_items", "section_id", op.id, op.direction);
      return null;
    case "item.remove":
      if (!hasItem(eventId, op.id)) return "not_found";
      db.prepare("DELETE FROM event_items WHERE id = ?").run(op.id); // cascades to recipe and charges
      return null;
    case "recipe.set": {
      if (!hasItem(eventId, op.itemId)) return "not_found";
      const merged = new Map<string, RecipeInput>();
      for (const line of op.lines) {
        const key = `${line.materialId}|${line.rented}`;
        const previous = merged.get(key);
        merged.set(key, { ...line, qtyPerItem: line.qtyPerItem + (previous?.qtyPerItem ?? 0) });
      }
      const rows = db
        .prepare("SELECT material_id, qty_per_item, rented FROM event_item_materials WHERE item_id = ? ORDER BY rowid")
        .all(op.itemId) as Pick<RecipeRow, "material_id" | "qty_per_item" | "rented">[];
      const check = checkBase(
        rows.map((r) => [r.material_id, r.qty_per_item, r.rented === 1]),
        op.base && recipeValues(op.base),
        recipeValues([...merged.values()]),
      );
      if (check !== "ok") return check === "done" ? null : "stale";
      for (const line of op.lines) {
        const kind = materialKind(line.materialId);
        if (!kind) return "stale";
        if (!(Number.isFinite(line.qtyPerItem) && line.qtyPerItem > 0)) return "invalid";
        if (kind === "flower" && line.rented) return "invalid";
      }
      db.prepare("DELETE FROM event_item_materials WHERE item_id = ?").run(op.itemId);
      const insert = db.prepare(
        "INSERT INTO event_item_materials (id, item_id, material_id, qty_per_item, rented) VALUES (?, ?, ?, ?, ?)",
      );
      for (const line of merged.values()) {
        insert.run(newId("em"), op.itemId, line.materialId, line.qtyPerItem, line.rented ? 1 : 0);
      }
      return null;
    }
    case "charges.set": {
      if (!hasItem(eventId, op.itemId)) return "not_found";
      const valid = op.charges.every(
        (c) => !isBlank(c.label) && isCount(c.amountCents) && (c.per === "item" || c.per === "once"),
      );
      if (!valid) return "invalid";
      const charges = op.charges.map((c) => ({ ...c, label: c.label.trim() }));
      const rows = db
        .prepare("SELECT label, amount_cents, per FROM event_item_charges WHERE item_id = ? ORDER BY rowid")
        .all(op.itemId) as Pick<ChargeRow, "label" | "amount_cents" | "per">[];
      const check = checkBase(
        rows.map((r) => [r.label, r.amount_cents, r.per]), op.base && chargeValues(op.base), chargeValues(charges),
      );
      if (check !== "ok") return check === "done" ? null : "stale";
      db.prepare("DELETE FROM event_item_charges WHERE item_id = ?").run(op.itemId);
      const insert = db.prepare(
        "INSERT INTO event_item_charges (id, item_id, label, amount_cents, per) VALUES (?, ?, ?, ?, ?)",
      );
      for (const c of charges) insert.run(newId("ec"), op.itemId, c.label, c.amountCents, c.per);
      return null;
    }
    case "returns.set":
      if (!isCount(op.returnedQty)) return "invalid";
      if (!materialKind(op.materialId)) return "stale";
      // Clamped to what went out by pruneReturns, which runs after every op.
      db.prepare(
        `INSERT INTO event_base_returns (event_id, material_id, returned_qty) VALUES (?, ?, ?)
         ON CONFLICT(event_id, material_id) DO UPDATE SET returned_qty = excluded.returned_qty`,
      ).run(eventId, op.materialId, op.returnedQty);
      return null;
    default:
      return "invalid";
  }
}

/** Returned bases can never exceed what goes out rented; drop rows with nothing out. */
// Internal: assumes the event exists and must run inside a transaction.
export function pruneReturns(eventId: string): void {
  const db = getDb();
  const sheet = loadSheet(eventId)!;
  const status = new Map(baseStatus(sheet).map((b) => [b.materialId, b]));
  for (const materialId of Object.keys(sheet.baseReturns)) {
    const base = status.get(materialId);
    if (base) {
      db.prepare("UPDATE event_base_returns SET returned_qty = ? WHERE event_id = ? AND material_id = ?")
        .run(base.returned, eventId, materialId);
    } else {
      db.prepare("DELETE FROM event_base_returns WHERE event_id = ? AND material_id = ?").run(eventId, materialId);
    }
  }
}

export function applyEventOp(
  eventId: string,
  op: EventOp,
): { ok: true; sheet: EventSheet } | { ok: false; error: OpError } {
  runMigrations();
  return withTransaction(() => {
    if (!exists("SELECT 1 FROM events WHERE id = ?", eventId)) return { ok: false as const, error: "not_found" as const };
    const error = runOp(eventId, op);
    if (error) return { ok: false as const, error };
    pruneReturns(eventId);
    getDb().prepare("UPDATE events SET updated_at = ? WHERE id = ?").run(new Date().toISOString(), eventId);
    return { ok: true as const, sheet: loadSheet(eventId)! };
  });
}

/** Rows only (children cascade). Files on disk are the caller's: see detachEventFiles. */
export function deleteEvent(id: string): boolean {
  runMigrations();
  return getDb().prepare("DELETE FROM events WHERE id = ?").run(id).changes > 0;
}
