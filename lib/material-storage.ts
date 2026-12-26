import "server-only";
import { getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { withTransaction } from "@/lib/db-tx";
import { pruneReturns } from "@/lib/event-storage";
import {
  normalizeMaterialKey,
  normalizeText,
  type Material,
  type MaterialKind,
  type MaterialUnit,
} from "@/lib/events";

type MaterialRow = {
  id: string; kind: string; name: string; color: string | null; unit: string;
  rentable_default: number; norm_key: string;
};

const UNITS: Record<MaterialKind, MaterialUnit[]> = { flower: ["stem", "bunch"], base: ["unit"] };

function toMaterial(row: MaterialRow): Material {
  return {
    id: row.id,
    kind: row.kind as MaterialKind,
    name: row.name,
    color: row.color,
    unit: row.unit as MaterialUnit,
    rentableDefault: row.rentable_default === 1,
  };
}

function findRow(column: "id" | "norm_key", value: string): MaterialRow | undefined {
  return getDb().prepare(`SELECT * FROM materials WHERE ${column} = ?`).get(value) as MaterialRow | undefined;
}

/** Name and color as searched and sorted: the normalized key without its kind. */
const label = (row: MaterialRow) => row.norm_key.slice(row.kind.length + 1).replace("|", " ").trim();

const byLabel = (a: MaterialRow, b: MaterialRow) => label(a).localeCompare(label(b), "es");

/** Substring match on name and color; names starting with the text come first. */
export function searchMaterials(opts: { q?: string; kind?: MaterialKind; limit?: number } = {}): Material[] {
  runMigrations();
  const q = normalizeText(opts.q ?? "");
  const startsWithQ = (row: MaterialRow) => Number(label(row).startsWith(q));
  return (getDb().prepare("SELECT * FROM materials").all() as MaterialRow[])
    .filter((row) => (!opts.kind || row.kind === opts.kind) && label(row).includes(q))
    .sort((a, b) => startsWithQ(b) - startsWithQ(a) || byLabel(a, b))
    .slice(0, opts.limit ?? 20)
    .map(toMaterial);
}

export function listMaterialsWithUsage(): (Material & { usedInItems: number })[] {
  runMigrations();
  const rows = getDb()
    .prepare(
      `SELECT m.*, COUNT(DISTINCT l.item_id) AS used_in_items
         FROM materials m LEFT JOIN event_item_materials l ON l.material_id = m.id
        GROUP BY m.id`,
    )
    .all() as (MaterialRow & { used_in_items: number })[];
  return rows.sort(byLabel).map((row) => ({ ...toMaterial(row), usedInItems: row.used_in_items }));
}

/** An existing material with the same key is returned untouched. */
export function findOrCreateMaterial(input: {
  kind: MaterialKind;
  name: string;
  color?: string | null;
  unit?: MaterialUnit;
  rentableDefault?: boolean;
}): { material: Material; created: boolean } {
  runMigrations();
  const { kind } = input;
  const name = input.name.trim();
  const color = kind === "base" ? null : input.color?.trim() || null;
  const unit = input.unit && UNITS[kind].includes(input.unit) ? input.unit : UNITS[kind][0];
  const key = normalizeMaterialKey(kind, name, color);
  return withTransaction(() => {
    const existing = findRow("norm_key", key);
    if (existing) return { material: toMaterial(existing), created: false };
    const id = `ma_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    getDb()
      .prepare(
        `INSERT INTO materials (id, kind, name, color, unit, rentable_default, norm_key, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(id, kind, name, color, unit, input.rentableDefault ? 1 : 0, key, new Date().toISOString());
    return { material: toMaterial(findRow("id", id)!), created: true };
  });
}

/** Keys left undefined are not touched. The kind never changes, nor the unit of a material in a recipe. */
export function updateMaterial(
  id: string,
  patch: { name?: string; color?: string | null; unit?: MaterialUnit; rentableDefault?: boolean },
): { ok: true; material: Material } | { ok: false; error: "not_found" | "duplicate" | "invalid" | "in_use" } {
  runMigrations();
  return withTransaction(() => {
    const row = findRow("id", id);
    if (!row) return { ok: false as const, error: "not_found" as const };
    const current = toMaterial(row);
    const name = patch.name === undefined ? current.name : patch.name.trim();
    const color = patch.color === undefined ? current.color : patch.color?.trim() || null;
    const unit = patch.unit ?? current.unit;
    if (!name || !UNITS[current.kind].includes(unit) || (current.kind === "base" && color !== null)) {
      return { ok: false as const, error: "invalid" as const };
    }
    // Recipe quantities are counted in the current unit; changing it would silently rewrite them.
    if (unit !== current.unit && getDb().prepare("SELECT 1 FROM event_item_materials WHERE material_id = ?").get(id)) {
      return { ok: false as const, error: "in_use" as const };
    }
    const key = normalizeMaterialKey(current.kind, name, color);
    const clash = findRow("norm_key", key);
    if (clash && clash.id !== id) return { ok: false as const, error: "duplicate" as const };
    const rentable = patch.rentableDefault ?? current.rentableDefault;
    getDb()
      .prepare("UPDATE materials SET name = ?, color = ?, unit = ?, rentable_default = ?, norm_key = ? WHERE id = ?")
      .run(name, color, unit, rentable ? 1 : 0, key, id);
    return { ok: true as const, material: toMaterial(findRow("id", id)!) };
  });
}

/** Moves every recipe line and returned base from `fromId` to `intoId`, then deletes `fromId`. */
export function mergeMaterials(
  fromId: string,
  intoId: string,
): { ok: true } | { ok: false; error: "not_found" | "same" | "kind_mismatch" | "unit_mismatch" } {
  runMigrations();
  return withTransaction(() => {
    const db = getDb();
    const from = findRow("id", fromId);
    const into = findRow("id", intoId);
    if (!from || !into) return { ok: false as const, error: "not_found" as const };
    if (fromId === intoId) return { ok: false as const, error: "same" as const };
    if (from.kind !== into.kind) return { ok: false as const, error: "kind_mismatch" as const };
    if (from.unit !== into.unit) return { ok: false as const, error: "unit_mismatch" as const };

    const eventIds = db
      .prepare(
        `SELECT s.event_id FROM event_item_materials l
           JOIN event_items i ON i.id = l.item_id
           JOIN event_sections s ON s.id = i.section_id
          WHERE l.material_id = ?
          UNION SELECT event_id FROM event_base_returns WHERE material_id = ?`,
      )
      .all(fromId, fromId) as { event_id: string }[];

    db.prepare("UPDATE event_item_materials SET material_id = ? WHERE material_id = ?").run(intoId, fromId);
    // A piece may now hold two lines of `into`: the first one takes the sum.
    const doubled = db
      .prepare(
        `SELECT MIN(rowid) AS keep, item_id, rented, SUM(qty_per_item) AS total
           FROM event_item_materials WHERE material_id = ?
          GROUP BY item_id, rented HAVING COUNT(*) > 1`,
      )
      .all(intoId) as { keep: number; item_id: string; rented: number; total: number }[];
    for (const d of doubled) {
      db.prepare("UPDATE event_item_materials SET qty_per_item = ? WHERE rowid = ?").run(d.total, d.keep);
      db.prepare(
        "DELETE FROM event_item_materials WHERE material_id = ? AND item_id = ? AND rented = ? AND rowid <> ?",
      ).run(intoId, d.item_id, d.rented, d.keep);
    }

    db.prepare(
      `INSERT INTO event_base_returns (event_id, material_id, returned_qty)
       SELECT event_id, ?, returned_qty FROM event_base_returns WHERE material_id = ?
       ON CONFLICT(event_id, material_id) DO UPDATE SET returned_qty = returned_qty + excluded.returned_qty`,
    ).run(intoId, fromId);
    db.prepare("DELETE FROM event_base_returns WHERE material_id = ?").run(fromId);
    db.prepare("DELETE FROM materials WHERE id = ?").run(fromId);

    for (const { event_id } of eventIds) pruneReturns(event_id);
    return { ok: true as const };
  });
}
