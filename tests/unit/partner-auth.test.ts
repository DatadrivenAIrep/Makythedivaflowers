// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import crypto from "node:crypto";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { signSession, verifySession } from "@/lib/admin-auth";
import { verifySessionEdge } from "@/lib/admin-auth-edge";
import { signCustomerSession, verifyCustomerSession } from "@/lib/customer-auth";
import { addFuneralHome } from "@/lib/funeral-homes";
import { setPartnerStatus } from "@/lib/funeral-partners";
import { addPerson, removePerson } from "@/lib/partner-people";
import {
  PARTNER_SESSION_COOKIE,
  PARTNER_SESSION_TTL_SECONDS,
  checkPartnerCode,
  issuePartnerCode,
  partnerPhone,
  partnerPhoneFromToken,
  portalAccess,
  signPartnerSession,
} from "@/lib/partner-auth";
import type { Address } from "@/types/address";

const SECRET = "c".repeat(48);
const ROSLYN: Address = { street1: "75 Mineola Ave", city: "Roslyn Heights", state: "NY", zip: "11577", country: "US" };
const PHONE = "5165550199";
const NOW = new Date("2027-01-02T15:00:00.000Z");
const TODAY = "2027-01-02";
const later = (ms: number) => new Date(NOW.getTime() + ms);

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("INTAKE_SESSION_SECRET", SECRET);
  runMigrations();
});
afterEach(() => {
  closeDb();
  vi.unstubAllEnvs();
});

const home = (name: string) =>
  setPartnerStatus(addFuneralHome({ name, address: ROSLYN }).id, "active", "2026-01-10");
const person = (homeId: string, phone = PHONE) =>
  addPerson(homeId, { name: "Ana Director", phone, locale: "en" });

/** A person with a home, ready to sign in. */
function member() {
  const a = home("Alfa");
  return { a, added: person(a.id) };
}

const issued = (now = NOW) => issuePartnerCode(PHONE, now)!.code;
const wrong = (code: string) => (code === "000000" ? "000001" : "000000");
const rows = () => getDb().prepare("SELECT * FROM partner_login_codes").all() as Record<string, unknown>[];

/** A token with a genuine partner signature over any body. */
function forge(payload: string): string {
  const key = crypto.createHmac("sha256", SECRET).update("diva-partner-session-v1").digest();
  const body = Buffer.from(payload, "utf8").toString("base64url");
  return `${body}.${crypto.createHmac("sha256", key).update(body).digest("base64url")}`;
}

describe("códigos", () => {
  it("seis cifras para quien entra hoy, con el número en 10 cifras", () => {
    member();
    expect(issuePartnerCode("+1 (516) 555-0199", NOW)).toEqual({ code: expect.stringMatching(/^\d{6}$/), phone: PHONE });
  });

  it("nada para un desconocido, un número mal escrito o una funeraria terminada hace un año", () => {
    const { a } = member();
    expect(issuePartnerCode("5165550100", NOW)).toBeNull();
    expect(issuePartnerCode("+44 12345678", NOW)).toBeNull();
    setPartnerStatus(a.id, "ended", "2026-01-15");
    expect(issuePartnerCode(PHONE, new Date("2027-01-16T15:00:00Z"))).toBeNull();
    expect(rows()).toEqual([]);
  });

  it("el día es el de Nueva York", () => {
    const { a } = member();
    setPartnerStatus(a.id, "ended", "2026-01-15");
    // 03:00 UTC on the 15th is still the 14th in New York.
    expect(issuePartnerCode(PHONE, new Date("2027-01-15T03:00:00Z"))).not.toBeNull();
    expect(issuePartnerCode(PHONE, new Date("2027-01-15T06:00:00Z"))).toBeNull();
  });

  it("no queda en claro en la tabla", () => {
    member();
    const code = issued();
    expect(rows()).toHaveLength(1);
    expect(rows()[0].code_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(Object.values(rows()[0]).map(String)).not.toContain(code);
  });

  it("sirve una sola vez", () => {
    member();
    const code = issued();
    expect(checkPartnerCode("+1 516 555 0199", code, NOW)).toBe(true);
    expect(checkPartnerCode(PHONE, code, NOW)).toBe(false);
  });

  it("a los 10 minutos y un segundo ya no sirve; un segundo antes sí", () => {
    member();
    expect(checkPartnerCode(PHONE, issued(), later(601_000))).toBe(false);
    expect(checkPartnerCode(PHONE, issued(), later(599_000))).toBe(true);
  });

  it("tras 5 fallos ni el correcto sirve; con 4 todavía", () => {
    member();
    let code = issued();
    for (let i = 0; i < 4; i++) expect(checkPartnerCode(PHONE, wrong(code), NOW)).toBe(false);
    expect(checkPartnerCode(PHONE, code, NOW)).toBe(true);
    code = issued();
    for (let i = 0; i < 7; i++) expect(checkPartnerCode(PHONE, wrong(code), NOW)).toBe(false);
    expect(checkPartnerCode(PHONE, code, NOW)).toBe(false);
    expect(rows()[0].attempts).toBe(5);
  });

  it("pedir otro invalida el anterior", () => {
    member();
    const first = issued();
    let second = issued();
    while (second === first) second = issued();
    expect(checkPartnerCode(PHONE, first, NOW)).toBe(false);
    expect(checkPartnerCode(PHONE, second, NOW)).toBe(true);
  });

  it("sin secreto no se emite ni se comprueba, sea o no conocido el número", () => {
    member();
    vi.stubEnv("INTAKE_SESSION_SECRET", "");
    expect(() => issuePartnerCode(PHONE, NOW)).toThrow(/INTAKE_SESSION_SECRET/);
    expect(() => issuePartnerCode("5165550100", NOW)).toThrow(/INTAKE_SESSION_SECRET/);
    expect(() => checkPartnerCode(PHONE, "123456", NOW)).toThrow(/INTAKE_SESSION_SECRET/);
    expect(() => signPartnerSession(PHONE, NOW)).toThrow(/INTAKE_SESSION_SECRET/);
  });

  it("sin secreto una sesión ya firmada deja de valer, sin reventar", () => {
    const token = signPartnerSession(PHONE, NOW);
    expect(partnerPhoneFromToken(token, NOW)).toBe(PHONE);
    vi.stubEnv("INTAKE_SESSION_SECRET", "");
    expect(partnerPhoneFromToken(token, NOW)).toBeNull();
  });
});

describe("sesión", () => {
  it("lleva el teléfono, milisegundos de inicio y 30 días", () => {
    const token = signPartnerSession("+1 (516) 555-0199", NOW);
    const payload = JSON.parse(Buffer.from(token.split(".")[0], "base64url").toString());
    expect(payload).toEqual({ sub: PHONE, iat: NOW.getTime(), exp: NOW.getTime() / 1000 + 2_592_000 });
    expect(PARTNER_SESSION_TTL_SECONDS).toBe(2_592_000);
    expect(PARTNER_SESSION_COOKIE).toBe("diva_partner");
    expect(partnerPhoneFromToken(token, NOW)).toBe(PHONE);
    expect(() => signPartnerSession("+44 12345678", NOW)).toThrow();
  });

  it("vence a los 30 días", () => {
    const token = signPartnerSession(PHONE, NOW);
    expect(partnerPhoneFromToken(token, later(2_592_000_000 - 1000))).toBe(PHONE);
    expect(partnerPhoneFromToken(token, later(2_592_000_000))).toBeNull();
  });

  it("con una letra cambiada no vale, en ningún sitio", () => {
    const token = signPartnerSession(PHONE, NOW);
    for (let i = 0; i < token.length; i++) {
      const swapped = token.slice(0, i) + (token[i] === "A" ? "B" : "A") + token.slice(i + 1);
      expect(partnerPhoneFromToken(swapped, NOW), `posición ${i}`).toBeNull();
    }
  });

  it.each(["", ".", "a.b", "nope", "%%%.%%%", "a.b.c", "ñ.ñ"])("la basura %j da null", (token) => {
    expect(partnerPhoneFromToken(token, NOW)).toBeNull();
  });

  const iat = NOW.getTime();
  const exp = iat / 1000 + 60;
  it.each([
    "null", "7", '"x"', "[]", "{}", "no-json",
    JSON.stringify({ sub: 5165550199, iat, exp }),
    JSON.stringify({ sub: "+15165550199", iat, exp }),
    JSON.stringify({ sub: "", iat, exp }),
    JSON.stringify({ sub: PHONE, exp }),
    JSON.stringify({ sub: PHONE, iat: String(iat), exp }),
    JSON.stringify({ sub: PHONE, iat }),
    JSON.stringify({ sub: PHONE, iat, exp: String(exp) }),
  ])("bien firmado pero mal formado (%s) da null", (payload) => {
    expect(partnerPhoneFromToken(forge(payload), NOW)).toBeNull();
  });

  it("el molde de las pruebas anteriores sí firma bien", () => {
    expect(partnerPhoneFromToken(forge(JSON.stringify({ sub: PHONE, iat, exp })), NOW)).toBe(PHONE);
  });

  it("lee la cookie diva_partner y ninguna otra", () => {
    const token = signPartnerSession(PHONE);
    const req = (cookie: string) => new Request("http://t", { headers: { cookie } });
    expect(partnerPhone(req(`a=1; diva_partner=${token}; b=2`))).toBe(PHONE);
    expect(partnerPhone(req(`diva_customer=${token}`))).toBeNull();
    expect(partnerPhone(req(`xdiva_partner=${token}`))).toBeNull();
    expect(partnerPhone(req("diva_partner=%E0%A4%A"))).toBeNull();
    expect(partnerPhone(new Request("http://t"))).toBeNull();
  });
});

describe("las tres sesiones no se cruzan", () => {
  it("el token de panel solo abre el panel", async () => {
    const token = signSession();
    expect(verifySession(token)).toBe(true);
    expect(verifyCustomerSession(token)).toBeNull();
    expect(partnerPhoneFromToken(token)).toBeNull();
  });

  it("un payload de funeraria firmado con el secreto sin derivar no abre el portal", () => {
    const iat = Date.now();
    const body = Buffer.from(JSON.stringify({ sub: PHONE, iat, exp: Math.floor(iat / 1000) + 60 })).toString("base64url");
    const token = `${body}.${crypto.createHmac("sha256", SECRET).update(body).digest("base64url")}`;
    // The panel accepts that signature, so only the derived key keeps it out.
    expect(verifySession(token)).toBe(true);
    expect(partnerPhoneFromToken(token)).toBeNull();
  });

  it("el token de cliente solo abre la cuenta de cliente", async () => {
    // A phone as subject, so only the signature can keep it out of the portal.
    const token = signCustomerSession(PHONE);
    expect(verifyCustomerSession(token)).toBe(PHONE);
    expect(verifySession(token)).toBe(false);
    expect(partnerPhoneFromToken(token)).toBeNull();
  });

  it("el token de funeraria solo abre el portal", async () => {
    const token = signPartnerSession(PHONE);
    expect(partnerPhoneFromToken(token)).toBe(PHONE);
    expect(verifySession(token)).toBe(false);
    expect(await verifySessionEdge(token)).toBe(false);
    expect(verifyCustomerSession(token)).toBeNull();
  });
});

describe("portalAccess", () => {
  it("abre cada funeraria de la persona y lista las dos", () => {
    const a = home("Alfa");
    const b = home("Beta");
    person(a.id);
    person(b.id);
    const homes = [{ slug: a.slug, name: "Alfa" }, { slug: b.slug, name: "Beta" }];
    expect(portalAccess(PHONE, a.slug!, TODAY)).toEqual({ ok: true, phone: PHONE, home: a, homes });
    expect(portalAccess(PHONE, b.slug!, TODAY)).toEqual({ ok: true, phone: PHONE, home: b, homes });
  });

  it("la funeraria ajena y la inventada responden igual", () => {
    const { a } = member();
    const other = home("Ajena");
    person(other.id, "5165550100");
    const notFound = { ok: false, reason: "not_found" };
    expect(portalAccess(PHONE, other.slug!, TODAY)).toEqual(notFound);
    expect(portalAccess(PHONE, "no-existe", TODAY)).toEqual(notFound);
    expect(portalAccess(PHONE, "", TODAY)).toEqual(notFound);
    expect(portalAccess(PHONE, a.slug!, TODAY).ok).toBe(true);
  });

  it("sin teléfono o sin ninguna funeraria abierta es signed_out", () => {
    const { a } = member();
    const out = { ok: false, reason: "signed_out" };
    expect(portalAccess(null, a.slug!, TODAY)).toEqual(out);
    expect(portalAccess("5165550100", a.slug!, TODAY)).toEqual(out);
    setPartnerStatus(a.id, "ended", "2026-01-15");
    expect(portalAccess(PHONE, a.slug!, "2027-01-15")).toEqual(out);
    expect(portalAccess(PHONE, "no-existe", "2027-01-15")).toEqual(out);
  });

  it("quitada de A: la sesión vieja no abre nada; con un código nuevo abre B y A no existe", () => {
    const a = home("Alfa");
    const b = home("Beta");
    const added = person(a.id);
    person(b.id);
    const old = signPartnerSession(PHONE, NOW);
    removePerson(a.id, added.id, later(1000));

    const stale = partnerPhoneFromToken(old, later(2000));
    expect(stale).toBeNull();
    for (const h of [a, b]) expect(portalAccess(stale, h.slug!, TODAY)).toEqual({ ok: false, reason: "signed_out" });

    expect(checkPartnerCode(PHONE, issued(later(3000)), later(3000))).toBe(true);
    const phone = partnerPhoneFromToken(signPartnerSession(PHONE, later(3000)), later(4000));
    expect(portalAccess(phone, b.slug!, TODAY).ok).toBe(true);
    expect(portalAccess(phone, a.slug!, TODAY)).toEqual({ ok: false, reason: "not_found" });
  });

  it("quitar y volver a agregar no revive la sesión ni el código", () => {
    const { a, added } = member();
    const old = signPartnerSession(PHONE, NOW);
    const code = issued();
    removePerson(a.id, added.id, later(1000));
    person(a.id);
    expect(partnerPhoneFromToken(old, later(2000))).toBeNull();
    expect(checkPartnerCode(PHONE, code, later(2000))).toBe(false);
    // The mark itself does not pass; the next millisecond does.
    expect(partnerPhoneFromToken(signPartnerSession(PHONE, later(1000)), later(2000))).toBeNull();
    expect(partnerPhoneFromToken(signPartnerSession(PHONE, later(1001)), later(2000))).toBe(PHONE);
  });
});
