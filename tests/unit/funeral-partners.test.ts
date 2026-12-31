// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { saveOrder } from "@/lib/order-storage";
import { editOrder } from "@/lib/order-edit";
import { appendInternalNote, changeFulfillmentStatus } from "@/lib/order-mutations";
import { addFuneralHome, listFuneralHomes, removeFuneralHome } from "@/lib/funeral-homes";
import {
  DEFAULT_TERMS, PartnerError, getActivePartnerBySlug, getPartner, listPartners, setPartnerStatus,
  savePartnerChanges, setTerms, slugify, termsApplyFrom, termsFor, upcomingTerms, updatePartner,
} from "@/lib/funeral-partners";
import type { Order } from "@/types/order";
import type { Address } from "@/types/address";

const migratedInTransaction = vi.hoisted(() => [] as boolean[]);
vi.mock("@/lib/db-migrate", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db-migrate")>();
  const { inTransaction } = await import("@/lib/db-tx");
  return {
    ...actual,
    runMigrations: () => {
      migratedInTransaction.push(inTransaction());
      actual.runMigrations();
    },
  };
});

vi.mock("@/lib/order-dispatch", () => ({
  dispatchOutForDelivery: vi.fn(),
  dispatchDelivered: vi.fn(),
}));

const ORDER_FILE = "/tmp/diva-test-funeral-partners-" + process.pid + ".json";
const ROSLYN: Address = { street1: "75 Mineola Ave", city: "Roslyn Heights", state: "NY", zip: "11577", country: "US" };
const FAR: Address = { street1: "1 Rodeo Dr", city: "Beverly Hills", state: "CA", zip: "90210", country: "US" };
const NAME = "Roslyn Heights Funeral Home";

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("ORDER_STORAGE_FILE", ORDER_FILE);
  runMigrations();
});
afterEach(() => {
  closeDb();
  vi.unstubAllEnvs();
  fs.rmSync(ORDER_FILE, { force: true });
});

const add = (name = NAME, address = ROSLYN) => addFuneralHome({ name, address });

function expectCode(fn: () => unknown, code: string) {
  let caught: unknown;
  try {
    fn();
  } catch (e) {
    caught = e;
  }
  expect(caught).toBeInstanceOf(PartnerError);
  expect((caught as PartnerError).code).toBe(code);
}

function attribute(orderId: string, homeId: string) {
  getDb()
    .prepare(
      "INSERT INTO order_referrals (order_id, home_id, via, actor, created_at, updated_at) VALUES (?, ?, 'web', 'system', ?, ?)",
    )
    .run(orderId, homeId, "2027-01-15T12:00:00.000Z", "2027-01-15T12:00:00.000Z");
}

const CHANGED = { basePct: 25, topPct: 30, thresholdCents: 500_000, payDays: 10 };

describe("activación y slug", () => {
  it("activa con slug del nombre, fecha de inicio y condiciones por defecto", () => {
    const h = add();
    const p = setPartnerStatus(h.id, "active", "2027-01-10");
    expect(p).toMatchObject({ status: "active", slug: "roslyn-heights-funeral-home", startedOn: "2027-01-10", endedOn: null, w9Received: false, notes: null });
    expect(termsFor(h.id, "2027-01")).toEqual({ basePct: 20, topPct: 30, thresholdCents: null, payDays: 15 });
    expect(getActivePartnerBySlug("Roslyn-Heights-Funeral-Home")?.id).toBe(h.id);
  });

  it("slugify quita acentos y signos y no pasa de 60", () => {
    expect(slugify("  Funeraria Peña & Hijos, Inc. ")).toBe("funeraria-pena-hijos-inc");
    const long = slugify(`${"a".repeat(59)} b`);
    expect(long).toBe("a".repeat(59));
  });

  it("un nombre largo se corta en la última palabra entera; una sola palabra larguísima, donde toque", () => {
    const name = "Roslyn Heights Funeral Home and Family Cremation Chapel";
    expect(slugify(`${name} of Long Island`)).toBe("roslyn-heights-funeral-home-and-family-cremation-chapel-of");
    expect(slugify(`${"a".repeat(55)} bcd`)).toBe(`${"a".repeat(55)}-bcd`);
    expect(slugify(`${"a".repeat(56)} bcd`)).toBe(`${"a".repeat(56)}-bcd`);
    expect(slugify(`${"a".repeat(56)} bcde`)).toBe("a".repeat(56));
    expect(slugify("a".repeat(80))).toBe("a".repeat(60));
  });

  it("el número de un nombre repetido tampoco parte una palabra", () => {
    const name = `${"a".repeat(50)} ${"b".repeat(9)}`;
    expect(setPartnerStatus(add(name).id, "active", "2027-01-10").slug).toBe(`${"a".repeat(50)}-${"b".repeat(9)}`);
    expect(setPartnerStatus(add(name).id, "active", "2027-01-10").slug).toBe(`${"a".repeat(50)}-2`);
  });

  it("dos funerarias con el mismo nombre reciben slugs distintos", () => {
    const a = add();
    const b = add();
    const c = add();
    expect(setPartnerStatus(a.id, "active", "2027-01-10").slug).toBe("roslyn-heights-funeral-home");
    expect(setPartnerStatus(b.id, "active", "2027-01-10").slug).toBe("roslyn-heights-funeral-home-2");
    expect(setPartnerStatus(c.id, "active", "2027-01-10").slug).toBe("roslyn-heights-funeral-home-3");
  });

  it("no activa fuera de la zona de entrega", () => {
    const far = add("Far Chapel", FAR);
    expectCode(() => setPartnerStatus(far.id, "active", "2027-01-10"), "zip_not_in_zone");
    expect(getPartner(far.id)).toMatchObject({ status: "none", slug: null, startedOn: null });
  });

  it("un slug puesto antes de activar se puede cambiar y la activación lo conserva", () => {
    const h = add();
    updatePartner(h.id, { slug: "roslyn" });
    updatePartner(h.id, { slug: "roslyn-chapel" });
    expect(setPartnerStatus(h.id, "active", "2027-01-10").slug).toBe("roslyn-chapel");
  });

  it("el slug no cambia después de la primera activación", () => {
    const h = add();
    setPartnerStatus(h.id, "active", "2027-01-10");
    expectCode(() => updatePartner(h.id, { slug: "otro" }), "slug_locked");
    setPartnerStatus(h.id, "ended", "2027-02-01");
    expectCode(() => updatePartner(h.id, { slug: "otro" }), "slug_locked");
    // Guardar el formulario con el mismo slug no es un cambio.
    expect(updatePartner(h.id, { slug: "roslyn-heights-funeral-home", notes: "ok" }).notes).toBe("ok");
  });

  it("rechaza slug con espacios o signos y slug repetido", () => {
    const a = add();
    const b = add("Otra");
    for (const bad of ["con espacio", "signo!", "Mayus", "-guion", "a--b", "", "a".repeat(61)]) {
      expectCode(() => updatePartner(a.id, { slug: bad }), "slug_invalid");
    }
    updatePartner(a.id, { slug: "repetido" });
    expectCode(() => updatePartner(b.id, { slug: "repetido" }), "slug_taken");
  });

  it("guarda W-9, notas y teléfono", () => {
    const h = add();
    expect(updatePartner(h.id, { w9Received: true, notes: "llamar lunes", phone: "(516) 555-0300" })).toMatchObject({
      w9Received: true, notes: "llamar lunes", phone: "5165550300",
    });
    const cleared = updatePartner(h.id, { w9Received: false, notes: null, phone: "" });
    expect(cleared).toMatchObject({ w9Received: false, notes: null });
    expect(cleared.phone).toBeUndefined();
  });

  it("un teléfono incompleto responde phone_invalid y deja el guardado", () => {
    const h = add();
    updatePartner(h.id, { phone: "+1 (516) 555-0300" });
    expectCode(() => updatePartner(h.id, { phone: "555-03", notes: "x" }), "phone_invalid");
    expect(getPartner(h.id)).toMatchObject({ phone: "5165550300", notes: null });
  });

  it("las escrituras no migran dentro de su transacción", () => {
    const h = add();
    migratedInTransaction.length = 0;
    updatePartner(h.id, { notes: "x" });
    setPartnerStatus(h.id, "active", "2027-01-10");
    setTerms(h.id, CHANGED, "2027-01-10");
    expect(migratedInTransaction.length).toBeGreaterThan(0);
    expect(migratedInTransaction).not.toContain(true);
  });

  it("una funeraria inexistente responde partner_not_found", () => {
    expect(getPartner("fh_nada")).toBeNull();
    expectCode(() => updatePartner("fh_nada", { notes: "x" }), "partner_not_found");
    expectCode(() => setPartnerStatus("fh_nada", "active", "2027-01-10"), "partner_not_found");
    expectCode(() => setTerms("fh_nada", CHANGED, "2027-01-10"), "partner_not_found");
  });
});

describe("fecha de inicio", () => {
  const TODAY = "2027-01-10";
  const activate = (id: string, over: Parameters<typeof savePartnerChanges>[1] = {}) =>
    savePartnerChanges(id, { status: "active", ...over }, TODAY);

  it("se elige al activar; sin elegirla es hoy", () => {
    const a = add(), b = add("Otra");
    activate(a.id, { startedOn: "2026-11-20" });
    activate(b.id);
    expect(getPartner(a.id)?.startedOn).toBe("2026-11-20");
    expect(getPartner(b.id)?.startedOn).toBe(TODAY);
  });

  it.each([["2027-01-11", "start_future"], ["2019-12-31", "start_invalid"]])("rechaza %s con %s y no activa", (startedOn, code) => {
    const h = add();
    expectCode(() => activate(h.id, { startedOn, terms: CHANGED }), code);
    expect(getPartner(h.id)).toMatchObject({ status: "none", startedOn: null });
    expect(getDb().prepare("SELECT COUNT(*) AS n FROM funeral_home_terms").get()).toEqual({ n: 0 });
  });

  it("después de la primera activación queda fija", () => {
    const h = add();
    activate(h.id, { startedOn: "2026-11-20" });
    savePartnerChanges(h.id, { status: "ended" }, TODAY);
    expectCode(() => activate(h.id, { startedOn: "2026-12-01" }), "start_locked");
    activate(h.id, { startedOn: "2026-11-20" });
    expect(getPartner(h.id)).toMatchObject({ status: "active", startedOn: "2026-11-20" });
  });

  it("solo va junto con la activación", () => {
    const h = add();
    expectCode(() => savePartnerChanges(h.id, { startedOn: "2026-11-20" }, TODAY), "start_locked");
  });

  const months = (id: string) => getDb()
    .prepare("SELECT effective_month AS m, base_pct AS b FROM funeral_home_terms WHERE home_id = ? ORDER BY m").all(id)
    .map((r) => { const { m, b } = r as { m: string; b: number }; return [m, b]; });

  it("las primeras condiciones rigen desde el mes de inicio: las de fábrica y las escritas al activar", () => {
    const a = add(), b = add("Otra");
    activate(a.id, { startedOn: "2026-11-20" });
    activate(b.id, { startedOn: "2026-11-20", terms: CHANGED });
    expect(months(a.id)).toEqual([["2026-11", 20]]);
    expect(months(b.id)).toEqual([["2026-11", 25]]);
  });

  it("las guardadas antes de activar también se llevan al mes de inicio", () => {
    const h = add();
    setTerms(h.id, CHANGED, TODAY);
    activate(h.id, { startedOn: "2026-11-20" });
    expect(months(h.id)).toEqual([["2026-11", 25]]);
  });

  it("corregirlas antes del primer pedido corrige desde el inicio, no solo desde este mes", () => {
    const h = add();
    activate(h.id, { startedOn: "2026-11-20" });
    expect(termsApplyFrom(h.id, TODAY)).toBe("2026-11");
    setTerms(h.id, CHANGED, TODAY);
    expect(months(h.id)).toEqual([["2026-11", 25]]);
  });
});

describe("estados", () => {
  it("pausada o terminada deja de resolver por slug; terminada guarda endedOn; reactivar lo limpia", () => {
    const h = add();
    setPartnerStatus(h.id, "active", "2027-01-10");
    expect(setPartnerStatus(h.id, "paused", "2027-02-01")).toMatchObject({ status: "paused", endedOn: null });
    expect(getActivePartnerBySlug("roslyn-heights-funeral-home")).toBeNull();
    expect(listFuneralHomes()[0].partnerStatus).toBe("paused");
    expect(setPartnerStatus(h.id, "ended", "2027-03-01")).toMatchObject({ status: "ended", endedOn: "2027-03-01" });
    expect(getActivePartnerBySlug("roslyn-heights-funeral-home")).toBeNull();
    // Terminar dos veces no mueve la fecha en que terminó.
    expect(setPartnerStatus(h.id, "ended", "2027-03-15").endedOn).toBe("2027-03-01");
    expect(setPartnerStatus(h.id, "active", "2027-04-01")).toMatchObject({ status: "active", endedOn: null, startedOn: "2027-01-10" });
    expect(getActivePartnerBySlug("roslyn-heights-funeral-home")?.id).toBe(h.id);
  });

  it("no pausa ni termina una funeraria que nunca fue asociada", () => {
    const h = add();
    expectCode(() => setPartnerStatus(h.id, "paused", "2027-01-10"), "status_invalid");
    expectCode(() => setPartnerStatus(h.id, "ended", "2027-01-10"), "status_invalid");
    expect(getPartner(h.id)).toMatchObject({ status: "none", endedOn: null });
  });

  it("una terminada no se pausa: solo vuelve a activa", () => {
    const h = add();
    setPartnerStatus(h.id, "active", "2027-01-10");
    setPartnerStatus(h.id, "ended", "2027-02-01");
    expectCode(() => setPartnerStatus(h.id, "paused", "2027-02-02"), "status_invalid");
    expect(getPartner(h.id)).toMatchObject({ status: "ended", endedOn: "2027-02-01" });
    expect(setPartnerStatus(h.id, "active", "2027-02-03")).toMatchObject({ status: "active", endedOn: null });
  });

  it("listPartners trae solo asociadas, por nombre; listFuneralHomes dice el estado de todas", () => {
    const z = add("Zeta");
    const a = add("alfa");
    add("Media");
    setPartnerStatus(z.id, "active", "2027-01-10");
    setPartnerStatus(a.id, "active", "2027-01-10");
    setPartnerStatus(a.id, "ended", "2027-01-11");
    expect(listPartners().map((p) => p.name)).toEqual(["alfa", "Zeta"]);
    expect(listFuneralHomes().map((h) => h.partnerStatus)).toEqual(["ended", "none", "active"]);
  });
});

describe("condiciones", () => {
  it.each([[31, 31], [20, 31], [20, 10], [-1, 30], [20.5, 30]])("rechaza %s/%s", (basePct, topPct) => {
    const h = add();
    expectCode(() => setTerms(h.id, { ...DEFAULT_TERMS, basePct, topPct }, "2027-01-10"), "terms_invalid");
  });

  it.each([
    { thresholdCents: 0 }, { thresholdCents: -100 }, { thresholdCents: 10.5 }, { payDays: -1 }, { payDays: 1.5 },
  ])("rechaza cifra o plazo inválidos %o", (patch) => {
    const h = add();
    expectCode(() => setTerms(h.id, { ...DEFAULT_TERMS, ...patch }, "2027-01-10"), "terms_invalid");
  });

  it("un cambio de condiciones rige el mes siguiente", () => {
    const h = add();
    setPartnerStatus(h.id, "active", "2027-01-10");
    attribute("o_1", h.id);
    expect(upcomingTerms(h.id, "2027-01-20")).toBeNull();
    expect(setTerms(h.id, CHANGED, "2027-01-20")).toEqual({ month: "2027-02" });
    expect(termsFor(h.id, "2027-01").basePct).toBe(20);
    expect(termsFor(h.id, "2027-02").basePct).toBe(25);
    expect(termsFor(h.id, "2027-09")).toEqual(CHANGED);
    expect(upcomingTerms(h.id, "2027-01-20")).toEqual({ month: "2027-02", terms: CHANGED });
    expect(upcomingTerms(h.id, "2027-02-01")).toBeNull();
  });

  it("un reporte también congela el mes en curso, y diciembre pasa a enero", () => {
    const h = add();
    setPartnerStatus(h.id, "active", "2027-11-10");
    getDb()
      .prepare(
        `INSERT INTO commission_statements (id, number, home_id, month, terms_json, lines_json, adjustments_json,
           sales_cents, commission_cents, adjustments_cents, total_cents, due_date, status, created_at)
         VALUES ('s1', 'C-1001', ?, '2027-11', '{}', '[]', '[]', 0, 0, 0, 0, '2027-12-15', 'open', '2027-12-01T00:00:00Z')`,
      )
      .run(h.id);
    expect(setTerms(h.id, CHANGED, "2027-12-20")).toEqual({ month: "2028-01" });
    expect(termsFor(h.id, "2027-12").basePct).toBe(20);
  });

  it("sin pedidos atribuidos ni reportes, el cambio corrige las condiciones vigentes", () => {
    const h = add();
    setPartnerStatus(h.id, "active", "2027-01-10");
    expect(setTerms(h.id, CHANGED, "2027-01-20")).toEqual({ month: "2027-01" });
    expect(termsFor(h.id, "2027-01")).toEqual(CHANGED);
    expect(upcomingTerms(h.id, "2027-01-20")).toBeNull();
  });

  it("corregir sin historial quita también un cambio que estaba programado", () => {
    const h = add();
    setPartnerStatus(h.id, "active", "2027-01-10");
    attribute("o_1", h.id);
    setTerms(h.id, CHANGED, "2027-01-20");
    getDb().prepare("DELETE FROM order_referrals").run();
    setTerms(h.id, { ...DEFAULT_TERMS, basePct: 22 }, "2027-01-21");
    expect(termsFor(h.id, "2027-02").basePct).toBe(22);
    expect(upcomingTerms(h.id, "2027-01-21")).toBeNull();
  });

  it("se pueden fijar antes de activar y la activación no las pisa", () => {
    const h = add();
    expect(setTerms(h.id, CHANGED, "2026-12-28")).toEqual({ month: "2026-12" });
    setPartnerStatus(h.id, "active", "2027-01-10");
    expect(termsFor(h.id, "2027-01")).toEqual(CHANGED);
  });

  it("sin filas usa las por defecto; un mes anterior al inicio usa las más antiguas", () => {
    const h = add();
    expect(termsFor(h.id, "2027-01")).toEqual(DEFAULT_TERMS);
    setTerms(h.id, CHANGED, "2027-03-01");
    expect(termsFor(h.id, "2027-01")).toEqual(CHANGED);
  });
});

describe("borrado", () => {
  it("no se borra una asociada ni una con pedidos atribuidos", async () => {
    const partner = add();
    setPartnerStatus(partner.id, "active", "2027-01-10");
    setPartnerStatus(partner.id, "ended", "2027-02-01");
    expectCode(() => removeFuneralHome(partner.id), "has_partnership");
    const referred = add("Con pedidos");
    attribute("o_1", referred.id);
    expectCode(() => removeFuneralHome(referred.id), "has_partnership");

    const { DELETE } = await import("@/app/api/admin/funeral-homes/route");
    const res = await DELETE(new Request("http://x/api/admin/funeral-homes", {
      method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: partner.id }),
    }));
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "has_partnership" });
    expect(listFuneralHomes()).toHaveLength(2);
  });

  it("no se borra una con reportes, aunque ya no figure como asociada", () => {
    const h = add();
    getDb()
      .prepare(
        `INSERT INTO commission_statements (id, number, home_id, month, terms_json, lines_json, adjustments_json,
           sales_cents, commission_cents, adjustments_cents, total_cents, due_date, status, created_at)
         VALUES ('s1', 'C-1001', ?, '2027-01', '{}', '[]', '[]', 0, 0, 0, 0, '2027-02-15', 'open', '2027-02-01T00:00:00Z')`,
      )
      .run(h.id);
    expectCode(() => removeFuneralHome(h.id), "has_partnership");
    expect(listFuneralHomes()).toHaveLength(1);
  });

  it("no se borra una con ajustes de comisión", () => {
    const h = add();
    getDb()
      .prepare(
        `INSERT INTO commission_adjustments (id, home_id, amount_cents, reason, kind, actor, created_at)
         VALUES ('a1', ?, 500, 'saldo', 'manual', 'maky', '2027-02-01T00:00:00Z')`,
      )
      .run(h.id);
    expectCode(() => removeFuneralHome(h.id), "has_partnership");
    expect(listFuneralHomes()).toHaveLength(1);
  });

  it("una no asociada con condiciones guardadas sí se borra", () => {
    const h = add();
    setTerms(h.id, CHANGED, "2027-01-10");
    removeFuneralHome(h.id);
    expect(listFuneralHomes()).toEqual([]);
  });
});

describe("fecha de entrega", () => {
  const deliveredAt = () =>
    (getDb().prepare("SELECT delivered_at FROM orders WHERE id = 'o_del'").get() as { delivered_at: string | null }).delivered_at;

  it("entregar guarda delivered_at y editar después no lo borra", async () => {
    const order = {
      id: "o_del", source: "phone", locale: "es",
      lines: [{ kind: "custom", title: "Corona", priceCents: 25000, qty: 1 }],
      fulfillment: { method: "delivery", recipient: { name: "Familia Pérez", phone: "" }, address: ROSLYN, window: { date: "2027-01-15", slot: "morning" } },
      contact: { name: "Ana", phone: "5165550100" },
      totals: { subtotalCents: 25000, deliveryCents: 0, discountCents: 0, tipCents: 0, taxCents: 0, totalCents: 25000 },
      status: "pending", paymentStatus: "paid",
      createdAt: "2027-01-14T12:00:00.000Z", updatedAt: "2027-01-14T12:00:00.000Z",
    } as Order;
    await saveOrder(order);

    await changeFulfillmentStatus("o_del", "preparing");
    expect(deliveredAt()).toBeNull();

    const delivered = await changeFulfillmentStatus("o_del", "delivered");
    const at = deliveredAt();
    expect(at).toBe(delivered.updatedAt);

    await appendInternalNote("o_del", "dejada en recepción", "maky");
    const { change } = await editOrder("o_del", { cardMessage: "Con cariño" }, "maky");
    expect(change).not.toBeNull();
    await saveOrder({ ...delivered, updatedAt: "2027-02-01T00:00:00.000Z" });
    expect(deliveredAt()).toBe(at);
  });
});
