// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { addFuneralHome } from "@/lib/funeral-homes";
import { setPartnerStatus } from "@/lib/funeral-partners";
import { PeopleError, addPerson, homesForPhone, listPeople, portalLastDay, portalOpen, removePerson } from "@/lib/partner-people";
import type { Address } from "@/types/address";

const ROSLYN: Address = { street1: "75 Mineola Ave", city: "Roslyn Heights", state: "NY", zip: "11577", country: "US" };
const PHONE = "5165550199";

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  runMigrations();
});
afterEach(() => {
  closeDb();
  vi.unstubAllEnvs();
});

const saved = (name: string) => addFuneralHome({ name, address: ROSLYN });
const home = (name = "Roslyn Heights Funeral Home") => setPartnerStatus(saved(name).id, "active", "2026-01-10");
const person = (homeId: string, over: { name?: string; phone?: string } = {}) =>
  addPerson(homeId, { name: "Ana Director", phone: PHONE, locale: "en", ...over });

function expectCode(fn: () => unknown, code: string) {
  let caught: unknown;
  try {
    fn();
  } catch (e) {
    caught = e;
  }
  expect(caught).toBeInstanceOf(PeopleError);
  expect((caught as PeopleError).code).toBe(code);
}

const codes = () => getDb().prepare("SELECT phone FROM partner_login_codes ORDER BY phone").all();
const cutoffs = () => getDb().prepare("SELECT phone, valid_after_ms FROM partner_session_cutoffs").all();
const seedCode = (phone: string) =>
  getDb()
    .prepare("INSERT INTO partner_login_codes (phone, code_hash, expires_at, created_at) VALUES (?, 'h', 'x', 'x')")
    .run(phone);

describe("alta", () => {
  it("guarda 10 cifras; el mismo número con otro formato es la misma persona en esa funeraria", () => {
    const a = home();
    const b = home("Otra");
    const added = person(a.id, { phone: "+1 (516) 555-0199" });
    expect(added).toEqual({
      id: expect.any(String), name: "Ana Director", phone: PHONE, locale: "en", createdAt: expect.any(String),
    });
    expectCode(() => person(a.id, { phone: "516.555.0199" }), "person_exists");
    expect(person(b.id, { phone: "516.555.0199" }).phone).toBe(PHONE);
    expect(listPeople(a.id)).toEqual([added]);
  });

  it("la lista va por nombre", () => {
    const a = home();
    person(a.id, { name: "zoe", phone: "5165550101" });
    person(a.id, { name: "Bea", phone: "5165550102" });
    person(a.id, { name: "ana", phone: "5165550103" });
    expect(listPeople(a.id).map((p) => p.name)).toEqual(["ana", "Bea", "zoe"]);
  });

  it("rechaza el teléfono corto, la funeraria sin convenio y la que no existe", () => {
    expectCode(() => person(home().id, { phone: "123" }), "phone_invalid");
    expectCode(() => person(saved("Sin Convenio").id), "no_agreement");
    expectCode(() => person("nope"), "partner_not_found");
  });
});

describe("un número mal escrito se rechaza, nunca se recorta", () => {
  it.each(["+1 (516) 555-0199", "(+1) 516-555-0199", "516.555.0199"])("acepta %s", (phone) => {
    expect(person(home().id, { phone }).phone).toBe(PHONE);
  });

  it.each(["51655501990", "+44 20 7946 0958", "15165550199 9", "+44 12345678", " +44 12345678", "+5165550199", "(+45) 12 34 56 78", "tel:+4512345678", "\uFF0B45 12 34 56 78", "\u200E+4512345678"])("rechaza %s", (phone) => {
    const { id } = home();
    expectCode(() => person(id, { phone }), "phone_invalid");
    expect(listPeople(id)).toEqual([]);
  });

  it("un número demasiado largo no entra a ninguna funeraria", () => {
    person(home().id);
    expect(homesForPhone("995165550199", "2027-01-02")).toEqual([]);
    expect(homesForPhone("+1 (516) 555-0199", "2027-01-02")).toHaveLength(1);
  });
});

describe("baja", () => {
  it("quita, borra el código vigente, cierra las sesiones del número y deja volver a agregar", () => {
    const a = home();
    const added = person(a.id);
    seedCode(PHONE);
    seedCode("5165550100");
    removePerson(a.id, added.id, new Date("2027-01-02T00:00:00.000Z"));
    expect(listPeople(a.id)).toEqual([]);
    expect(homesForPhone(PHONE, "2027-01-02")).toEqual([]);
    expect(codes()).toEqual([{ phone: "5165550100" }]);
    expect(cutoffs()).toEqual([{ phone: PHONE, valid_after_ms: Date.parse("2027-01-02T00:00:00.000Z") }]);

    const again = person(a.id);
    expect(again.id).not.toBe(added.id);
    removePerson(a.id, again.id, new Date("2027-01-03T00:00:00.000Z"));
    expect(cutoffs()).toEqual([{ phone: PHONE, valid_after_ms: Date.parse("2027-01-03T00:00:00.000Z") }]);
  });

  it("no toca a la persona de otra funeraria, ni quita dos veces", () => {
    const a = home();
    const b = home("Otra");
    const added = person(a.id);
    seedCode(PHONE);
    expectCode(() => removePerson(b.id, added.id), "person_not_found");
    expect(listPeople(a.id)).toEqual([added]);
    expect(codes()).toHaveLength(1);
    expect(cutoffs()).toEqual([]);
    removePerson(a.id, added.id);
    expectCode(() => removePerson(a.id, added.id), "person_not_found");
  });
});

describe("a qué funerarias entra un número", () => {
  it("activas y pausadas por nombre; terminada solo durante 12 meses", () => {
    const active = home("Zeta");
    const paused = home("alfa");
    const ended = home("Beta");
    const other = home("Ajena");
    for (const h of [active, paused, ended]) person(h.id);
    person(other.id, { phone: "5165550100" });
    setPartnerStatus(paused.id, "paused", "2026-02-01");
    setPartnerStatus(ended.id, "ended", "2026-03-10");

    const names = (today: string) => homesForPhone(PHONE, today).map((h) => h.name);
    expect(names("2027-03-09")).toEqual(["alfa", "Beta", "Zeta"]);
    expect(names("2027-03-10")).toEqual(["alfa", "Zeta"]);
    expect(homesForPhone("+1 (516) 555-0199", "2027-03-10")).toHaveLength(2);
    expect(homesForPhone("123", "2027-03-10")).toEqual([]);
  });

  it.each([
    ["2026-03-10", "2027-03-09", "2027-03-10"],
    ["2026-01-01", "2026-12-31", "2027-01-01"],
    ["2027-03-01", "2028-02-29", "2028-03-01"],
    ["2028-02-29", "2029-02-28", "2029-03-01"],
  ])("terminada el %s: el último día es %s y el %s ya no abre", (endedOn, last, next) => {
    const ended = { ...home(), status: "ended" as const, endedOn };
    expect(portalLastDay(endedOn)).toBe(last);
    expect(portalOpen(ended, last)).toBe(true);
    expect(portalOpen(ended, next)).toBe(false);
  });

  it("sin convenio nunca se entra", () => {
    const none = { ...home(), status: "none" as const };
    expect(portalOpen(none, "2026-02-01")).toBe(false);
  });
});
