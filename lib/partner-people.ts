// Who of each partner funeral home may sign in to the portal.
import "server-only";
import { randomUUID } from "node:crypto";
import { getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { withTransaction } from "@/lib/db-tx";
import { readPartner } from "@/lib/funeral-partners";
import { partnerPhone10 } from "@/lib/partner-phone";
import type { Partner, PartnerPerson } from "@/types/funeral-partner";

export { partnerPhone10 };

type PeopleErrorCode =
  | "phone_invalid" | "person_exists" | "person_not_found" | "partner_not_found" | "no_agreement";

export class PeopleError extends Error {
  code: PeopleErrorCode;
  constructor(code: PeopleErrorCode) {
    super(code);
    this.name = "PeopleError";
    this.code = code;
  }
}

type Row = { id: string; name: string; phone: string; locale: PartnerPerson["locale"]; created_at: string };

const toPerson = (r: Row): PartnerPerson => ({
  id: r.id, name: r.name, phone: r.phone, locale: r.locale, createdAt: r.created_at,
});

export function listPeople(homeId: string): PartnerPerson[] {
  runMigrations();
  const rows = getDb()
    .prepare("SELECT * FROM funeral_home_people WHERE home_id = ? AND removed_at IS NULL ORDER BY name COLLATE NOCASE")
    .all(homeId) as Row[];
  return rows.map(toPerson);
}

/** Someone who still has access to this home. Never migrates: the caller must have. */
export function readPerson(homeId: string, personId: string): PartnerPerson | null {
  const row = getDb()
    .prepare("SELECT * FROM funeral_home_people WHERE id = ? AND home_id = ? AND removed_at IS NULL")
    .get(personId, homeId) as Row | undefined;
  return row ? toPerson(row) : null;
}

/** Whoever signs in with this number, if they still have access to this home. */
export function personFor(homeId: string, phone: string): PartnerPerson | null {
  const digits = partnerPhone10(phone);
  if (!digits) return null;
  runMigrations();
  const row = getDb()
    .prepare("SELECT * FROM funeral_home_people WHERE home_id = ? AND phone = ? AND removed_at IS NULL")
    .get(homeId, digits) as Row | undefined;
  return row ? toPerson(row) : null;
}

/** Also of someone who no longer has access: what they sent keeps their name. */
export function personName(personId: string): string {
  runMigrations();
  const row = getDb().prepare("SELECT name FROM funeral_home_people WHERE id = ?").get(personId) as { name: string } | undefined;
  return row?.name ?? "";
}

export function addPerson(
  homeId: string,
  input: { name: string; phone: string; locale: PartnerPerson["locale"] },
): PartnerPerson {
  runMigrations();
  return withTransaction(() => {
    const home = readPartner(homeId);
    if (!home) throw new PeopleError("partner_not_found");
    if (home.status === "none") throw new PeopleError("no_agreement");
    const phone = partnerPhone10(input.phone);
    if (!phone) throw new PeopleError("phone_invalid");
    const db = getDb();
    if (db.prepare("SELECT 1 FROM funeral_home_people WHERE home_id = ? AND phone = ? AND removed_at IS NULL").get(homeId, phone)) {
      throw new PeopleError("person_exists");
    }
    const person: PartnerPerson = {
      id: randomUUID(), name: input.name, phone, locale: input.locale, createdAt: new Date().toISOString(),
    };
    db.prepare("INSERT INTO funeral_home_people (id, home_id, name, phone, locale, created_at) VALUES (?, ?, ?, ?, ?, ?)")
      .run(person.id, homeId, person.name, person.phone, person.locale, person.createdAt);
    return person;
  });
}

/** Also ends every session of that number, even if it is added again later. */
export function removePerson(homeId: string, personId: string, now: Date = new Date()): void {
  runMigrations();
  withTransaction(() => {
    if (!readPartner(homeId)) throw new PeopleError("partner_not_found");
    const db = getDb();
    const row = db
      .prepare("SELECT phone FROM funeral_home_people WHERE id = ? AND home_id = ? AND removed_at IS NULL")
      .get(personId, homeId) as { phone: string } | undefined;
    if (!row) throw new PeopleError("person_not_found");
    db.prepare("UPDATE funeral_home_people SET removed_at = ? WHERE id = ?").run(now.toISOString(), personId);
    db.prepare("DELETE FROM partner_login_codes WHERE phone = ?").run(row.phone);
    db.prepare(
      `INSERT INTO partner_session_cutoffs (phone, valid_after_ms) VALUES (?, ?)
       ON CONFLICT(phone) DO UPDATE SET valid_after_ms = excluded.valid_after_ms`,
    ).run(row.phone, now.getTime());
  });
}

/** The last day someone gets into an ended home: the day before the first anniversary. */
export function portalLastDay(endedOn: string): string {
  const [y, m, d] = endedOn.split("-").map(Number);
  return new Date(Date.UTC(y + 1, m - 1, d - 1)).toISOString().slice(0, 10);
}

export function portalOpen(p: Partner, today: string): boolean {
  if (p.status === "active" || p.status === "paused") return true;
  return p.status === "ended" && !!p.endedOn && today <= portalLastDay(p.endedOn);
}

/** The names of the homes each number gets into today. */
export function homeNamesByPhone(today: string): Map<string, string[]> {
  runMigrations();
  const rows = getDb()
    .prepare(
      `SELECT p.phone, h.id FROM funeral_home_people p JOIN funeral_homes h ON h.id = p.home_id
        WHERE p.removed_at IS NULL ORDER BY h.name COLLATE NOCASE`,
    )
    .all() as { phone: string; id: string }[];
  const names = new Map<string, string[]>();
  for (const { phone, id } of rows) {
    const home = readPartner(id) as Partner;
    if (portalOpen(home, today)) names.set(phone, [...(names.get(phone) ?? []), home.name]);
  }
  return names;
}

/** The homes this number gets into today, by name. */
export function homesForPhone(phone: string, today: string): Partner[] {
  const digits = partnerPhone10(phone);
  if (!digits) return [];
  runMigrations();
  const rows = getDb()
    .prepare(
      `SELECT h.id FROM funeral_home_people p JOIN funeral_homes h ON h.id = p.home_id
        WHERE p.phone = ? AND p.removed_at IS NULL ORDER BY h.name COLLATE NOCASE`,
    )
    .all(digits) as { id: string }[];
  return rows.map((r) => readPartner(r.id) as Partner).filter((h) => portalOpen(h, today));
}
