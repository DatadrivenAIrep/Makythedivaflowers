import "server-only";
import { getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { withTransaction } from "@/lib/db-tx";
import { usPhone10 } from "@/lib/format";
import { DEFAULT_TERMS, SLUG_MAX, slugify, startProblem } from "@/lib/funeral-partner-defaults";
import { computeDeliveryCentsForZip } from "@/lib/totals";
import type { Address } from "@/types/address";
import type { Partner, PartnerStatus, Terms } from "@/types/funeral-partner";

export { DEFAULT_TERMS, slugify };

const MAX_PCT = 30;
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export class PartnerError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.name = "PartnerError";
    this.code = code;
  }
}

type Row = {
  id: string; name: string; phone: string | null; address_json: string;
  status: PartnerStatus; slug: string | null; started_on: string | null; ended_on: string | null;
  w9_received: number; notes: string | null;
};

type TermsRow = {
  effective_month: string; base_pct: number; top_pct: number;
  threshold_cents: number | null; pay_days: number;
};

function toPartner(r: Row): Partner {
  return {
    id: r.id,
    name: r.name,
    ...(r.phone ? { phone: r.phone } : {}),
    address: JSON.parse(r.address_json) as Address,
    status: r.status,
    slug: r.slug,
    startedOn: r.started_on,
    endedOn: r.ended_on,
    w9Received: r.w9_received === 1,
    notes: r.notes,
  };
}

/** Never migrates, so it is safe inside a transaction. The caller must have migrated. */
export function readPartner(id: string): Partner | null {
  const row = getDb().prepare("SELECT * FROM funeral_homes WHERE id = ?").get(id) as Row | undefined;
  return row ? toPartner(row) : null;
}

export function getPartner(id: string): Partner | null {
  runMigrations();
  return readPartner(id);
}

function requirePartner(id: string): Partner {
  const partner = readPartner(id);
  if (!partner) throw new PartnerError("partner_not_found");
  return partner;
}

export function getActivePartnerBySlug(slug: string): Partner | null {
  runMigrations();
  const row = getDb()
    .prepare("SELECT * FROM funeral_homes WHERE slug = ? AND status = 'active'")
    .get(slug.toLowerCase()) as Row | undefined;
  return row ? toPartner(row) : null;
}

export function listPartners(): Partner[] {
  runMigrations();
  const rows = getDb()
    .prepare("SELECT * FROM funeral_homes WHERE status != 'none' ORDER BY name COLLATE NOCASE")
    .all() as Row[];
  return rows.map(toPartner);
}

function slugTaken(slug: string, exceptId: string): boolean {
  return !!getDb().prepare("SELECT 1 FROM funeral_homes WHERE slug = ? AND id != ?").get(slug, exceptId);
}

function freeSlug(name: string, id: string): string {
  const base = slugify(name) || "funeraria";
  let slug = base;
  for (let n = 2; slugTaken(slug, id); n++) {
    const suffix = `-${n}`;
    slug = base.slice(0, SLUG_MAX - suffix.length).replace(/-+$/, "") + suffix;
  }
  return slug;
}

type PartnerFields = {
  slug?: string; w9Received?: boolean; notes?: string | null; name?: string; phone?: string; address?: Address;
};
type NextStatus = "active" | "paused" | "ended";

// The write* functions run inside the caller's transaction, so several changes
// can be saved together or not at all.

function writeFields(id: string, patch: PartnerFields): void {
  const cur = requirePartner(id);
  const sets: Record<string, string | number | null> = {};
  if (patch.slug !== undefined && patch.slug !== cur.slug) {
    // Once activated, the link may already be printed: it never changes.
    if (cur.startedOn) throw new PartnerError("slug_locked");
    if (patch.slug.length > SLUG_MAX || !SLUG_RE.test(patch.slug)) throw new PartnerError("slug_invalid");
    if (slugTaken(patch.slug, id)) throw new PartnerError("slug_taken");
    sets.slug = patch.slug;
  }
  if (patch.w9Received !== undefined) sets.w9_received = patch.w9Received ? 1 : 0;
  if (patch.notes !== undefined) sets.notes = patch.notes;
  if (patch.phone !== undefined) {
    const phone = usPhone10(patch.phone);
    if (!phone && patch.phone.trim()) throw new PartnerError("phone_invalid");
    sets.phone = phone;
  }
  // The slug keeps the old name: its link may already be printed.
  if (patch.name !== undefined) sets.name = patch.name;
  if (patch.address !== undefined) {
    if (cur.status === "active" && computeDeliveryCentsForZip(patch.address.zip) === null) {
      throw new PartnerError("address_not_in_zone");
    }
    sets.address_json = JSON.stringify(patch.address);
  }
  const columns = Object.keys(sets);
  if (columns.length > 0) {
    getDb()
      .prepare(`UPDATE funeral_homes SET ${columns.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`)
      .run(...Object.values(sets), id);
  }
}

export function updatePartner(id: string, patch: PartnerFields): Partner {
  runMigrations();
  return withTransaction(() => {
    writeFields(id, patch);
    return requirePartner(id);
  });
}

/** The day the agreement starts is chosen with the first activation and never moves. */
function startDay(cur: Partner, chosen: string | undefined, today: string): string {
  if (cur.startedOn) {
    if (chosen !== undefined && chosen !== cur.startedOn) throw new PartnerError("start_locked");
    return cur.startedOn;
  }
  const problem = chosen === undefined ? null : startProblem(chosen, today);
  if (problem) throw new PartnerError(problem);
  return chosen ?? today;
}

function writeStatus(id: string, status: NextStatus, today: string, chosenStart?: string): void {
  const cur = requirePartner(id);
  const db = getDb();
  if (status === "active") {
    const startedOn = startDay(cur, chosenStart, today);
    if (computeDeliveryCentsForZip(cur.address.zip) === null) throw new PartnerError("zip_not_in_zone");
    db.prepare("UPDATE funeral_homes SET status = 'active', slug = ?, started_on = ?, ended_on = NULL WHERE id = ?")
      .run(cur.slug ?? freeSlug(cur.name, id), startedOn, id);
    if (!db.prepare("SELECT 1 FROM funeral_home_terms WHERE home_id = ?").get(id)) {
      insertTerms(id, monthOf(startedOn), DEFAULT_TERMS);
    } else if (!cur.startedOn) {
      // Saved before activating: they must cover the agreement from its first month.
      db.prepare(
        `UPDATE funeral_home_terms SET effective_month = ?1
          WHERE home_id = ?2 AND effective_month > ?1
            AND effective_month = (SELECT MIN(effective_month) FROM funeral_home_terms WHERE home_id = ?2)`,
      ).run(monthOf(startedOn), id);
    }
  } else {
    // An ended partnership only goes back to active.
    if (cur.status === "none" || (cur.status === "ended" && status === "paused")) {
      throw new PartnerError("status_invalid");
    }
    db.prepare("UPDATE funeral_homes SET status = ?, ended_on = ? WHERE id = ?")
      .run(status, status === "ended" ? (cur.endedOn ?? today) : null, id);
  }
}

export function setPartnerStatus(id: string, status: NextStatus, today: string): Partner {
  runMigrations();
  return withTransaction(() => {
    writeStatus(id, status, today);
    return requirePartner(id);
  });
}

export function monthOf(day: string): string {
  return day.slice(0, 7);
}

export function nextMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

function toTerms(r: TermsRow): Terms {
  return { basePct: r.base_pct, topPct: r.top_pct, thresholdCents: r.threshold_cents, payDays: r.pay_days };
}

function insertTerms(homeId: string, month: string, t: Terms): void {
  getDb()
    .prepare(
      `INSERT OR REPLACE INTO funeral_home_terms
         (home_id, effective_month, base_pct, top_pct, threshold_cents, pay_days, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(homeId, month, t.basePct, t.topPct, t.thresholdCents, t.payDays, new Date().toISOString());
}

export function termsFor(homeId: string, month: string): Terms {
  runMigrations();
  const db = getDb();
  const row = (db
    .prepare("SELECT * FROM funeral_home_terms WHERE home_id = ? AND effective_month <= ? ORDER BY effective_month DESC LIMIT 1")
    .get(homeId, month) ??
    db
      .prepare("SELECT * FROM funeral_home_terms WHERE home_id = ? ORDER BY effective_month LIMIT 1")
      .get(homeId)) as TermsRow | undefined;
  return row ? toTerms(row) : { ...DEFAULT_TERMS };
}

export function upcomingTerms(homeId: string, today: string): { month: string; terms: Terms } | null {
  runMigrations();
  const row = getDb()
    .prepare("SELECT * FROM funeral_home_terms WHERE home_id = ? AND effective_month > ? ORDER BY effective_month LIMIT 1")
    .get(homeId, monthOf(today)) as TermsRow | undefined;
  return row ? { month: row.effective_month, terms: toTerms(row) } : null;
}

function validTerms({ basePct, topPct, thresholdCents, payDays }: Terms): boolean {
  return (
    Number.isInteger(basePct) && Number.isInteger(topPct) &&
    basePct >= 0 && basePct <= topPct && topPct <= MAX_PCT &&
    (thresholdCents === null || (Number.isInteger(thresholdCents) && thresholdCents > 0)) &&
    Number.isInteger(payDays) && payDays >= 0
  );
}

function hasCommissionHistory(homeId: string): boolean {
  return !!getDb()
    .prepare(
      `SELECT 1 FROM order_referrals WHERE home_id = ?
       UNION ALL SELECT 1 FROM commission_statements WHERE home_id = ?`,
    )
    .get(homeId, homeId);
}

/**
 * Once a home has referred orders or statements, new terms start next month so
 * what was already earned keeps its rate. Before that, they correct the
 * agreement from its first month, so an order from those days that is credited
 * later gets the corrected rate too.
 */
function startMonth(partner: Partner, hasHistory: boolean, today: string): string {
  return hasHistory ? nextMonth(monthOf(today)) : monthOf(partner.startedOn ?? today);
}

/** The month terms saved today would start in. */
export function termsApplyFrom(homeId: string, today: string): string {
  runMigrations();
  return startMonth(requirePartner(homeId), hasCommissionHistory(homeId), today);
}

function writeTerms(homeId: string, terms: Terms, today: string): { month: string } {
  const cur = requirePartner(homeId);
  if (!validTerms(terms)) throw new PartnerError("terms_invalid");
  const hasHistory = hasCommissionHistory(homeId);
  const month = startMonth(cur, hasHistory, today);
  if (!hasHistory) {
    getDb().prepare("DELETE FROM funeral_home_terms WHERE home_id = ? AND effective_month > ?").run(homeId, month);
  }
  insertTerms(homeId, month, terms);
  return { month };
}

export function setTerms(homeId: string, terms: Terms, today: string): { month: string } {
  runMigrations();
  return withTransaction(() => writeTerms(homeId, terms, today));
}

/** Slug before status, which uses it; terms last, because they start with the agreement. */
export function savePartnerChanges(
  id: string,
  { terms, status, startedOn, ...fields }: PartnerFields & { terms?: Terms; status?: NextStatus; startedOn?: string },
  today: string,
): void {
  runMigrations();
  withTransaction(() => {
    writeFields(id, fields);
    if (startedOn !== undefined && status !== "active") throw new PartnerError("start_locked");
    if (status) writeStatus(id, status, today, startedOn);
    if (terms) writeTerms(id, terms, today);
  });
}
