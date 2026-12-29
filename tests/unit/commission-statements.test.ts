// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

vi.mock("@/lib/order-dispatch", () => ({
  dispatchPaymentConfirmed: vi.fn(async () => {}),
  dispatchOutForDelivery: vi.fn(async () => {}),
  dispatchDelivered: vi.fn(async () => {}),
}));
vi.mock("@/lib/order-notifications", () => ({ notifyOrderPaid: vi.fn(async () => {}) }));

import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { commissionOn } from "@/lib/commission";
import { openMonths, referredOrders } from "@/lib/commission-ledger";
import {
  addAdjustment, closeMonth, getStatement, listStatements, markStatementPaid, paidInYear,
  proposedCorrections, removeAdjustment, resolveCorrection, unmarkStatementPaid, voidStatement,
} from "@/lib/commission-statements";
import { addFuneralHome } from "@/lib/funeral-homes";
import { setPartnerStatus, setTerms } from "@/lib/funeral-partners";
import { editOrder } from "@/lib/order-edit";
import { changeFulfillmentStatus, markPaidManual, settleBalance } from "@/lib/order-mutations";
import { saveOrder } from "@/lib/order-storage";
import { setReferral } from "@/lib/referral-storage";
import type { Address } from "@/types/address";
import type { Order } from "@/types/order";

const ORDER_FILE = path.join(os.tmpdir(), `diva-test-commission-statements-${process.pid}.json`);
const ROSLYN: Address = { street1: "75 Mineola Ave", city: "Roslyn Heights", state: "NY", zip: "11577", country: "US" };
const MINEOLA: Address = { street1: "200 Willis Ave", city: "Mineola", state: "NY", zip: "11501", country: "US" };
const TERMS = { basePct: 20, topPct: 30, thresholdCents: 500_000, payDays: 15 };

let h: string;
let other: string;

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("ORDER_STORAGE_FILE", ORDER_FILE);
  vi.useFakeTimers({ toFake: ["Date"] });
  setUp();
});
afterEach(() => {
  closeDb();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  fs.rmSync(ORDER_FILE, { force: true });
});

function setUp() {
  at("2027-01-01T15:00:00.000Z");
  runMigrations();
  h = partner("Roslyn Heights Funeral Home", ROSLYN);
  other = partner("Otra Funeraria", MINEOLA);
}

function at(iso: string) {
  vi.setSystemTime(new Date(iso));
}

function partner(name: string, address: Address): string {
  const { id } = setPartnerStatus(addFuneralHome({ name, address }).id, "active", "2027-01-01");
  setTerms(id, TERMS, "2027-01-01");
  return id;
}

const totals = (totalCents: number): Order["totals"] => ({
  subtotalCents: totalCents, deliveryCents: 0, discountCents: 0, tipCents: 0, taxCents: 0, totalCents,
});

/** A phone order referred by the home, paid by hand and delivered at `iso`. */
async function sale(id: string, cents: number, iso: string, homeId = h): Promise<void> {
  await saveOrder({
    id, source: "phone", locale: "es",
    lines: [{ kind: "custom", title: "Corona", priceCents: cents, qty: 1 }],
    fulfillment: { method: "delivery", recipient: { name: "Familia Pérez", phone: "" }, address: ROSLYN, window: { date: iso.slice(0, 10), slot: "morning" } },
    contact: { name: "Ana", phone: "5165550100" },
    totals: totals(cents),
    status: "pending", paymentStatus: "pending",
    createdAt: "2027-01-05T15:00:00.000Z", updatedAt: "2027-01-05T15:00:00.000Z",
  });
  await refer(id, homeId);
  at(iso);
  await markPaidManual(id, { method: "cash" });
  await changeFulfillmentStatus(id, "delivered");
}

const refer = (orderId: string, homeId: string | null) => setReferral({ orderId, homeId, via: "phone", actor: "maky" });
const editTotal = (id: string, cents: number) => editOrder(id, { totalsOverride: totals(cents) }, "maky");

/** $6,200 of January sales: $3,000, $2,200 and $1,000. Leaves the clock on February 1. */
async function january() {
  await sale("o1", 300_000, "2027-01-10T15:00:00.000Z");
  await sale("o2", 220_000, "2027-01-15T15:00:00.000Z");
  await sale("o3", 100_000, "2027-01-20T15:00:00.000Z");
  at("2027-02-01T15:00:00.000Z");
}
/** Closes with the total the page would be showing. */
function close(homeId: string, month: string, today: string) {
  let shown = 0;
  // A home without an agreement has no months: closeMonth is the one to refuse it.
  try { shown = openMonths(homeId, today).find((m) => m.month === month)?.totalCents ?? 0; } catch {}
  return closeMonth(homeId, month, today, "maky", shown);
}
const closeJanuary = (homeId = h) => close(homeId, "2027-01", "2027-02-01");
const numbers = (homeId = h) => listStatements(homeId).map((s) => `${s.number} ${s.month} ${s.status}`);
const february = (homeId = h) => openMonths(homeId, "2027-02-10").find((m) => m.month === "2027-02");
const fails = (code: string) => expect.objectContaining({ name: "CommissionError", code });

describe("cerrar el mes", () => {
  it("congela el mes: número FC-1001, líneas, total y vencimiento", async () => {
    await january();
    const s = closeJanuary();
    expect(s).toMatchObject({
      number: "FC-1001", homeId: h, month: "2027-01", terms: TERMS, adjustments: [],
      salesCents: 620_000, commissionCents: 136_000, adjustmentsCents: 0, totalCents: 136_000, dueDate: "2027-02-15", status: "open",
      paidOn: null, paidMethod: null, paidReference: null, createdAt: "2027-02-01T15:00:00.000Z",
    });
    expect(s.lines.map((l) => [l.orderId, l.baseCents, l.commissionCents])).toEqual([
      ["o1", 300_000, 60_000], ["o2", 220_000, 46_000], ["o3", 100_000, 30_000],
    ]);
    expect(getStatement(s.id)).toEqual(s);
    expect(openMonths(h, "2027-02-10").map((m) => [m.month, m.lines.length])).toEqual([["2027-02", 0]]);
  });

  it("el vencimiento cuenta los días desde el último del mes, con las condiciones de ese mes", async () => {
    await january();
    setTerms(h, { ...TERMS, payDays: 0 }, "2027-01-31");
    expect(closeJanuary().dueDate).toBe("2027-02-15");
    await sale("feb", 10_000, "2027-02-10T15:00:00.000Z");
    expect(close(h, "2027-02", "2027-03-01").dueDate).toBe("2027-02-28");
  });

  it("cerrar dos veces deja un solo reporte", async () => {
    await january();
    closeJanuary();
    expect(() => closeJanuary()).toThrow(fails("already_closed"));
    expect(numbers()).toEqual(["FC-1001 2027-01 open"]);
  });

  it("dos procesos que cierran a la vez dejan un solo reporte", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "diva-double-close-"));
    try {
      closeDb();
      vi.stubEnv("SQLITE_FILE", path.join(dir, "diva.sqlite"));
      setUp();
      await january();
      const rivals = [rivalClose(136_000), rivalClose(136_000)];
      await Promise.all(rivals.map((r) => r.ready));
      const results = await Promise.all(rivals.map((r) => r.close()));
      expect(results.sort()).toEqual(["FC-1001", "already_closed"]);
      expect(numbers()).toEqual(["FC-1001 2027-01 open"]);
    } finally {
      closeDb();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }, 90_000);

  it("el choque con el índice único sale como already_closed y no gasta número", async () => {
    await january();
    getDb().exec(
      `CREATE TRIGGER rival BEFORE INSERT ON commission_statements BEGIN
         INSERT INTO commission_statements SELECT 'rival', 'FC-rival', NEW.home_id, NEW.month, '{}', '[]', '[]', 0, 0, 0, 0,
           NEW.due_date, 'open', NULL, NULL, NULL, NEW.created_at;
       END`,
    );
    expect(() => closeJanuary()).toThrow(fails("already_closed"));
    getDb().exec("DROP TRIGGER rival");
    expect(listStatements(h)).toEqual([]);
    expect(closeJanuary().number).toBe("FC-1001");
  });

  it("no cierra el mes en curso, uno vacío, ni saltándose uno anterior", async () => {
    expect(() => close(h, "2027-01", "2027-01-31")).toThrow(fails("month_not_over"));
    expect(() => close(h, "2027-03", "2027-02-01")).toThrow(fails("month_not_over"));
    expect(() => closeJanuary()).toThrow(fails("nothing_to_close"));
    await sale("o1", 10_000, "2027-01-10T15:00:00.000Z");
    await sale("o2", 10_000, "2027-02-10T15:00:00.000Z");
    expect(() => close(h, "2027-02", "2027-03-01")).toThrow(fails("earlier_month_open"));
    expect(listStatements(h)).toEqual([]);
    closeJanuary();
    expect(close(h, "2027-02", "2027-03-01").number).toBe("FC-1002");
  });

  it("un mes anterior que solo tiene un ajuste también se cierra primero", async () => {
    at("2027-01-10T15:00:00.000Z");
    addAdjustment(h, { amountCents: 700, reason: "Cortesía" }, "maky");
    await sale("o2", 10_000, "2027-02-10T15:00:00.000Z");
    expect(() => close(h, "2027-02", "2027-03-01")).toThrow(fails("earlier_month_open"));
    expect(closeJanuary()).toMatchObject({ salesCents: 0, commissionCents: 0, totalCents: 700, status: "open" });
  });

  it("un mes vacío se puede saltar, y después ya no se cierra; tampoco uno anterior al convenio", async () => {
    await sale("o2", 10_000, "2027-02-10T15:00:00.000Z");
    close(h, "2027-02", "2027-03-01");
    for (const month of ["2027-01", "2026-12"]) {
      expect(() => close(h, month, "2027-03-01")).toThrow(fails("nothing_to_close"));
    }
  });

  it("los números son de todas las funerarias y cada una cierra lo suyo", async () => {
    await january();
    await sale("theirs", 10_000, "2027-01-21T15:00:00.000Z", other);
    expect(closeJanuary().number).toBe("FC-1001");
    expect(closeJanuary(other)).toMatchObject({ number: "FC-1002", totalCents: 2_000 });
    expect(numbers()).toEqual(["FC-1001 2027-01 open"]);
  });

  it("una funeraria que no existe o sin convenio da not_found", () => {
    const never = addFuneralHome({ name: "Sin convenio", address: MINEOLA }).id;
    for (const id of ["fh_nada", never]) {
      expect(() => closeJanuary(id)).toThrow(fails("not_found"));
      expect(() => addAdjustment(id, { amountCents: 100, reason: "Motivo" }, "maky")).toThrow(fails("not_found"));
    }
  });

  it("editar un pedido cerrado no cambia el reporte", async () => {
    await january();
    const s = closeJanuary();
    await editTotal("o2", 50_000);
    await refer("o3", null);
    expect(getStatement(s.id)).toEqual(s);
  });
});

/** Closes January from a process of its own, once both are loaded. */
function rivalClose(expectedTotalCents: number) {
  const script = `
    import(${JSON.stringify(path.resolve("lib/commission-statements.ts"))}).then((mod) => {
      const { closeMonth, listStatements } = mod.closeMonth ? mod : mod.default;
      listStatements(${JSON.stringify(h)});
      process.once("message", () => {
        let out;
        try { out = closeMonth(${JSON.stringify(h)}, "2027-01", "2027-02-01", "maky", ${expectedTotalCents}).number; } catch (e) { out = e.code ?? String(e); }
        process.send(out, () => process.disconnect());
      });
      process.send("ready");
    });`;
  const child = spawn(process.execPath, ["--experimental-sqlite", "--no-warnings", "--import", "tsx", "-e", script], {
    env: { ...process.env, TSX_TSCONFIG_PATH: path.resolve("scripts/tsconfig.json") },
    stdio: ["ignore", "ignore", "inherit", "ipc"],
  });
  const next = () => new Promise<unknown>((resolve, reject) => {
    child.once("message", resolve);
    child.once("exit", (code) => reject(new Error(`rival exited with ${code}`)));
  });
  return { ready: next(), close: () => { const out = next(); child.send("go"); return out; } };
}

describe("el total que se confirmó", () => {
  it("si el mes ya suma otra cosa, month_changed y no se escribe nada", async () => {
    await january();
    const a = addAdjustment(h, { amountCents: 500, reason: "Llegó después" }, "maky");
    expect(() => closeMonth(h, "2027-01", "2027-02-01", "maky", 136_000)).toThrow(fails("month_changed"));
    expect(listStatements(h)).toEqual([]);
    expect(openMonths(h, "2027-02-10")[0]).toMatchObject({ month: "2027-01", adjustments: [a], totalCents: 136_500 });
    // The refusal took no number.
    expect(closeMonth(h, "2027-01", "2027-02-01", "maky", 136_500)).toMatchObject({ number: "FC-1001", totalCents: 136_500 });
  });
});

describe("saldo negativo", () => {
  it("un total negativo pasa al mes siguiente", async () => {
    await sale("o1", 100_000, "2027-01-10T15:00:00.000Z");
    addAdjustment(h, { amountCents: -50_000, reason: "Reembolso de enero" }, "maky");
    at("2027-02-01T15:00:00.000Z");
    expect(closeJanuary()).toMatchObject({ commissionCents: 20_000, adjustmentsCents: -50_000, totalCents: -30_000, status: "settled" });
    expect(february()).toMatchObject({
      adjustments: [{ amountCents: -30_000, kind: "carry", reason: "Saldo de FC-1001" }], totalCents: -30_000,
    });
    at("2027-03-01T15:00:00.000Z");
    expect(close(h, "2027-02", "2027-03-01")).toMatchObject({ number: "FC-1002", totalCents: -30_000, status: "settled" });
    expect(openMonths(h, "2027-03-10")).toMatchObject([{ month: "2027-03", adjustments: [{ amountCents: -30_000, reason: "Saldo de FC-1002" }] }]);
  });

  it("un total en cero queda saldado y no pasa nada", async () => {
    await sale("o1", 100_000, "2027-01-10T15:00:00.000Z");
    addAdjustment(h, { amountCents: -20_000, reason: "Reembolso de enero" }, "maky");
    at("2027-02-01T15:00:00.000Z");
    expect(closeJanuary()).toMatchObject({ totalCents: 0, status: "settled" });
    expect(february()).toMatchObject({ adjustments: [], totalCents: 0 });
  });
});

describe("ajustes a mano", () => {
  it("se suman una sola vez y quedan fijos en el reporte", async () => {
    await january();
    const a = addAdjustment(h, { amountCents: 1_500, reason: "  Flores de cortesía  " }, "maky");
    expect(a).toEqual({ id: expect.any(String), amountCents: 1_500, reason: "Flores de cortesía", kind: "manual", createdAt: "2027-02-01T15:00:00.000Z" });
    expect(closeJanuary()).toMatchObject({ adjustments: [a], adjustmentsCents: 1_500, totalCents: 137_500 });
    expect(february()?.adjustments).toEqual([]);
    expect(() => removeAdjustment(a.id)).toThrow(fails("adjustment_locked"));
  });

  it("rechaza cero, decimales y motivos de menos de 3 o más de 200 caracteres", () => {
    const bad = [
      { amountCents: 0, reason: "Motivo" }, { amountCents: 10.5, reason: "Motivo" }, { amountCents: NaN, reason: "Motivo" },
      { amountCents: 100, reason: "  ab  " }, { amountCents: 100, reason: "x".repeat(201) },
    ];
    for (const p of bad) expect(() => addAdjustment(h, p, "maky")).toThrow(fails("adjustment_invalid"));
    addAdjustment(h, { amountCents: -1, reason: "abc" }, "maky");
    addAdjustment(h, { amountCents: 1, reason: "x".repeat(200) }, "maky");
    expect(openMonths(h, "2027-01-20")[0].adjustments).toHaveLength(2);
  });

  it("solo se quita uno hecho a mano y todavía libre", async () => {
    const a = addAdjustment(h, { amountCents: 100, reason: "Error" }, "maky");
    removeAdjustment(a.id);
    expect(openMonths(h, "2027-01-20")[0].adjustments).toEqual([]);
    expect(() => removeAdjustment(a.id)).toThrow(fails("not_found"));

    await sale("o1", 100_000, "2027-01-10T15:00:00.000Z");
    addAdjustment(h, { amountCents: -50_000, reason: "Reembolso" }, "maky");
    at("2027-02-01T15:00:00.000Z");
    closeJanuary();
    const [carry] = february()!.adjustments;
    expect(() => removeAdjustment(carry.id)).toThrow(fails("adjustment_locked"));
  });
});

describe("correcciones", () => {
  beforeEach(january);
  /** What the page is showing for the statement right now. */
  const shown = (statementId: string) =>
    proposedCorrections(h).find((c) => c.statementId === statementId)?.orders ?? [];
  const accept = (statementId: string, expectedDiffCents: number) =>
    resolveCorrection({ statementId, action: "accept", expectedDiffCents, orders: shown(statementId) }, "maky");
  const dismiss = (statementId: string, expectedDiffCents: number) =>
    resolveCorrection({ statementId, action: "dismiss", expectedDiffCents, orders: shown(statementId) }, "maky");
  /** What the home is owed for the statement by now: the frozen commission and the accepted corrections. */
  function settledCommission(statementId: string): number {
    const s = getStatement(statementId)!;
    const accepted = getDb()
      .prepare("SELECT amount_cents, bases_json FROM commission_adjustments WHERE source_statement_id = ? AND kind = 'correction' AND dismissed = 0 ORDER BY rowid")
      .all(statementId) as { amount_cents: number; bases_json: string }[];
    const bases: Record<string, number> = Object.fromEntries(s.lines.map((l) => [l.orderId, l.baseCents]));
    for (const a of accepted) Object.assign(bases, JSON.parse(a.bases_json));
    const owed = s.commissionCents + accepted.reduce((sum, a) => sum + a.amount_cents, 0);
    expect(commissionOn(Object.values(bases).reduce((sum, b) => sum + b, 0), s.terms)).toBe(owed);
    return owed;
  }

  it("quitar $1,000 del mes de $6,200 propone −$300", async () => {
    const s = closeJanuary();
    expect(proposedCorrections(h)).toEqual([]);
    await refer("o3", null);
    expect(proposedCorrections(h)).toEqual([{
      statementId: s.id, number: "FC-1001", month: "2027-01", diffCents: -30_000,
      orders: [{ orderId: "o3", orderNumber: expect.any(Number), wasCents: 100_000, nowCents: 0 }],
    }]);
  });

  it("recalcula con las condiciones congeladas aunque después cambien", async () => {
    closeJanuary();
    setTerms(h, { ...TERMS, basePct: 10, topPct: 10 }, "2027-02-01");
    getDb().prepare("UPDATE funeral_home_terms SET base_pct = 10, top_pct = 10").run();
    await editTotal("o1", 280_000);
    expect(proposedCorrections(h)).toMatchObject([{ diffCents: -6_000, orders: [{ orderId: "o1", wasCents: 300_000, nowCents: 280_000 }] }]);
  });

  it("un pedido que pasó a una cuenta vale 0", async () => {
    closeJanuary();
    getDb().prepare("UPDATE orders SET house_account_id = 'ha_1' WHERE id = 'o3'").run();
    expect(proposedCorrections(h)).toMatchObject([{ diffCents: -30_000, orders: [{ orderId: "o3", nowCents: 0 }] }]);
  });

  it("aceptar crea el ajuste en el mes abierto y no se propone otra vez", async () => {
    const s = closeJanuary();
    await refer("o3", null);
    accept(s.id, -30_000);
    expect(proposedCorrections(h)).toEqual([]);
    expect(february()).toMatchObject({
      adjustments: [{ amountCents: -30_000, kind: "correction", reason: "Corrección de FC-1001" }], totalCents: -30_000,
    });
  });

  it("descartar no suma y no se propone otra vez, pero un cambio nuevo sí", async () => {
    const s = closeJanuary();
    await refer("o3", null);
    dismiss(s.id, -30_000);
    expect(proposedCorrections(h)).toEqual([]);
    expect(february()).toMatchObject({ adjustments: [], totalCents: 0 });
    // o3 stays at its $1,000: only what o2 changes, $6,200 to $6,000.
    await editTotal("o2", 200_000);
    expect(proposedCorrections(h)).toMatchObject([{ diffCents: -6_000, orders: [{ orderId: "o2", wasCents: 220_000, nowCents: 200_000 }] }]);
    expect(proposedCorrections(h)[0].orders).toHaveLength(1);
  });

  it("un pedido descartado que vuelve no se cobra ni se paga otra vez", async () => {
    const s = closeJanuary();
    await refer("o3", null);
    dismiss(s.id, -30_000);
    await refer("o3", h);
    expect(proposedCorrections(h)).toEqual([]);
    await editTotal("o3", 50_000);
    expect(proposedCorrections(h)).toMatchObject([{ diffCents: -15_000, orders: [{ orderId: "o3", wasCents: 100_000, nowCents: 50_000 }] }]);
    expect(settledCommission(s.id)).toBe(136_000);
  });

  it("un aumento descartado que se deshace no propone nada", async () => {
    const s = closeJanuary();
    await editTotal("o2", 250_000);
    await settleBalance("o2", "maky", "cash");
    dismiss(s.id, 9_000);
    expect(proposedCorrections(h)).toEqual([]);
    await editTotal("o2", 220_000);
    expect(proposedCorrections(h)).toEqual([]);
  });

  it("un pedido aceptado que vuelve se propone de nuevo, con el pedido a la vista", async () => {
    const s = closeJanuary();
    await refer("o3", null);
    accept(s.id, -30_000);
    expect(settledCommission(s.id)).toBe(106_000);
    await refer("o3", h);
    expect(proposedCorrections(h)).toMatchObject([{ diffCents: 30_000, orders: [{ orderId: "o3", wasCents: 0, nowCents: 100_000 }] }]);
    accept(s.id, 30_000);
    expect(proposedCorrections(h)).toEqual([]);
    expect(settledCommission(s.id)).toBe(136_000);
  });

  it("aceptar un cambio olvida lo que se había descartado de ese pedido", async () => {
    const s = closeJanuary();
    await refer("o3", null);
    dismiss(s.id, -30_000);
    await refer("o3", h);
    await editTotal("o3", 50_000);
    accept(s.id, -15_000);
    expect(settledCommission(s.id)).toBe(121_000);
    await refer("o3", null);
    expect(proposedCorrections(h)).toMatchObject([{ diffCents: -15_000, orders: [{ orderId: "o3", wasCents: 50_000, nowCents: 0 }] }]);
  });

  it("aceptar otro pedido no revive lo descartado", async () => {
    const s = closeJanuary();
    await refer("o3", null);
    dismiss(s.id, -30_000);
    await editTotal("o2", 200_000);
    accept(s.id, -6_000);
    expect(proposedCorrections(h)).toEqual([]);
    expect(settledCommission(s.id)).toBe(130_000);
  });

  it("tras aceptar todos los cambios se debe la comisión de las bases actuales, y toda propuesta trae pedidos", async () => {
    const s = closeJanuary();
    const changes = [
      () => refer("o3", null),
      () => editTotal("o1", 123_457),
      () => editTotal("o2", 33_333),
      () => refer("o3", h),
      () => editTotal("o1", 299_999),
      () => refer("o1", null),
      () => refer("o1", h),
    ];
    for (const change of changes) {
      await change();
      const [proposed] = proposedCorrections(h);
      expect(proposed.orders.length).toBeGreaterThan(0);
      accept(s.id, proposed.diffCents);
      expect(proposedCorrections(h)).toEqual([]);
      const nowCents = referredOrders(h, "2027-02-10").reduce((sum, o) => sum + o.baseCents, 0);
      expect(settledCommission(s.id)).toBe(commissionOn(nowCents, TERMS));
    }
  });

  it("aceptar con un monto viejo da correction_changed", async () => {
    const s = closeJanuary();
    await refer("o3", null);
    await editTotal("o2", 200_000);
    for (const resolve of [accept, dismiss]) expect(() => resolve(s.id, -30_000)).toThrow(fails("correction_changed"));
    expect(february()?.adjustments).toEqual([]);
    accept(s.id, -36_000);
    expect(() => accept(s.id, -36_000)).toThrow(fails("correction_changed"));
    expect(february()?.adjustmentsCents).toBe(-36_000);
    expect(() => accept("nada", 0)).toThrow(fails("not_found"));
  });

  it("con el mismo monto pero otros pedidos da correction_changed", async () => {
    const s = closeJanuary();
    await editTotal("o1", 280_000);
    const seen = shown(s.id);
    // $200 less on o1 and on o2 are worth the same $60.
    await editTotal("o1", 300_000);
    await editTotal("o2", 200_000);
    expect(proposedCorrections(h)[0].diffCents).toBe(-6_000);
    for (const action of ["accept", "dismiss"] as const) {
      expect(() => resolveCorrection({ statementId: s.id, action, expectedDiffCents: -6_000, orders: seen }, "maky"))
        .toThrow(fails("correction_changed"));
      expect(() => resolveCorrection({
        statementId: s.id, action, expectedDiffCents: -6_000, orders: [...shown(s.id), ...seen],
      }, "maky")).toThrow(fails("correction_changed"));
    }
    expect(proposedCorrections(h)).toHaveLength(1);
  });

  it("un saldo nuevo en un pedido cerrado no propone nada hasta que se paga", async () => {
    closeJanuary();
    await editTotal("o2", 250_000);
    expect(proposedCorrections(h)).toEqual([]);
    await settleBalance("o2", "maky", "cash");
    expect(proposedCorrections(h)).toMatchObject([{ diffCents: 9_000, orders: [{ orderId: "o2", wasCents: 220_000, nowCents: 250_000 }] }]);
  });

  it("un pedido que debe no tapa el cambio de otro, y al pagarse aparece el suyo", async () => {
    closeJanuary();
    await editTotal("o2", 250_000);
    await refer("o3", null);
    const [owing] = proposedCorrections(h);
    expect(owing).toMatchObject({ diffCents: -30_000, orders: [{ orderId: "o3", nowCents: 0 }] });
    expect(owing.orders).toHaveLength(1);
    await settleBalance("o2", "maky", "cash");
    expect(proposedCorrections(h)).toMatchObject([{
      diffCents: -21_000,
      orders: [{ orderId: "o2", wasCents: 220_000, nowCents: 250_000 }, { orderId: "o3", wasCents: 100_000, nowCents: 0 }],
    }]);
  });

  it("un saldo nuevo después de una corrección aceptada no propone devolverla", async () => {
    const s = closeJanuary();
    await editTotal("o2", 250_000);
    await settleBalance("o2", "maky", "cash");
    accept(s.id, 9_000);
    await editTotal("o2", 260_000);
    expect(proposedCorrections(h)).toEqual([]);
    await refer("o3", null);
    expect(proposedCorrections(h)).toMatchObject([{ diffCents: -30_000, orders: [{ orderId: "o3" }] }]);
    await refer("o3", h);
    await settleBalance("o2", "maky", "cash");
    expect(proposedCorrections(h)).toMatchObject([{ diffCents: 3_000, orders: [{ orderId: "o2", wasCents: 250_000, nowCents: 260_000 }] }]);
    expect(settledCommission(s.id)).toBe(145_000);
  });

  it("un saldo pendiente después de descartar no propone nada, y al cobrarlo se paga desde lo congelado", async () => {
    const s = closeJanuary();
    await editTotal("o2", 250_000);
    await settleBalance("o2", "maky", "cash");
    dismiss(s.id, 9_000);
    await editTotal("o2", 260_000);
    expect(proposedCorrections(h)).toEqual([]);
    await refer("o3", null);
    const [removed] = proposedCorrections(h);
    expect(removed).toMatchObject({ diffCents: -30_000, orders: [{ orderId: "o3", nowCents: 0 }] });
    expect(removed.orders).toHaveLength(1);
    dismiss(s.id, -30_000);
    await settleBalance("o2", "maky", "cash");
    expect(proposedCorrections(h)).toMatchObject([{
      diffCents: 12_000, orders: [{ orderId: "o2", wasCents: 220_000, nowCents: 260_000 }],
    }]);
  });

  it("al anular se borran sus correcciones, y el reporte nuevo parte de cero", async () => {
    const first = closeJanuary();
    await refer("o3", null);
    accept(first.id, -30_000);
    await editTotal("o2", 200_000);
    dismiss(first.id, -6_000);
    voidStatement(first.id);
    expect(getDb().prepare("SELECT COUNT(*) AS n FROM commission_adjustments").get()).toEqual({ n: 0 });
    const second = closeJanuary();
    expect(second).toMatchObject({ number: "FC-1002", salesCents: 500_000, commissionCents: 100_000, adjustments: [], totalCents: 100_000 });
    expect(proposedCorrections(h)).toEqual([]);
    await refer("o3", h);
    expect(proposedCorrections(h)).toEqual([]);
    expect(february()).toMatchObject({ lines: [{ orderId: "o3", late: true }] });
  });

  it("reatribuir un pedido cerrado a otra funeraria lo resta de una y lo suma en el mes abierto de la otra", async () => {
    await sale("theirs", 10_000, "2027-01-21T15:00:00.000Z", other);
    closeJanuary();
    closeJanuary(other);
    await refer("o3", other);
    expect(proposedCorrections(h)).toMatchObject([{ number: "FC-1001", diffCents: -30_000, orders: [{ orderId: "o3", nowCents: 0 }] }]);
    expect(proposedCorrections(other)).toEqual([]);
    expect(february(other)).toMatchObject({ lines: [{ orderId: "o3", late: true, commissionCents: 20_000 }], totalCents: 20_000 });
  });
});

describe("anular", () => {
  it("anular libera el mes y el número no se reutiliza", async () => {
    await january();
    const a = addAdjustment(h, { amountCents: 1_500, reason: "Cortesía" }, "maky");
    const first = closeJanuary();
    expect(voidStatement(first.id)).toEqual({ ...first, status: "void" });
    await editTotal("o3", 50_000);
    expect(closeJanuary()).toMatchObject({
      number: "FC-1002", salesCents: 570_000, commissionCents: 121_000, adjustments: [a], totalCents: 122_500, status: "open",
    });
    expect(numbers()).toEqual(["FC-1002 2027-01 open", "FC-1001 2027-01 void"]);
    expect(proposedCorrections(h)).toEqual([]);
  });

  it("no anula uno pagado ni uno que no es el último", async () => {
    await january();
    const jan = closeJanuary();
    at("2027-02-05T15:00:00.000Z");
    markStatementPaid(jan.id, { paidOn: "2027-02-05", method: "check" });
    expect(() => voidStatement(jan.id)).toThrow(fails("already_paid"));
    unmarkStatementPaid(jan.id);
    await sale("feb", 10_000, "2027-02-10T15:00:00.000Z");
    const feb = close(h, "2027-02", "2027-03-01");
    expect(() => voidStatement(jan.id)).toThrow(fails("not_latest"));
    voidStatement(feb.id);
    expect(() => voidStatement(feb.id)).toThrow(fails("not_latest"));
    expect(voidStatement(jan.id).status).toBe("void");
    expect(() => voidStatement("nada")).toThrow(fails("not_found"));
  });

  it("borra el saldo que pasó al mes siguiente, y al cerrar de nuevo nace otro", async () => {
    await sale("o1", 100_000, "2027-01-10T15:00:00.000Z");
    const a = addAdjustment(h, { amountCents: -50_000, reason: "Reembolso" }, "maky");
    at("2027-02-01T15:00:00.000Z");
    voidStatement(closeJanuary().id);
    expect(openMonths(h, "2027-02-10")).toMatchObject([{ month: "2027-01", adjustments: [a], totalCents: -30_000 }, { month: "2027-02", adjustments: [] }]);
    closeJanuary();
    expect(february()?.adjustments).toMatchObject([{ amountCents: -30_000, reason: "Saldo de FC-1002" }]);
  });

  it("borra las correcciones que nacieron de él y libera las que había recibido", async () => {
    await january();
    const jan = closeJanuary();
    await refer("o3", null);
    resolveCorrection(
      { statementId: jan.id, action: "accept", expectedDiffCents: -30_000, orders: proposedCorrections(h)[0].orders }, "maky",
    );
    await sale("feb", 200_000, "2027-02-10T15:00:00.000Z");
    at("2027-03-01T15:00:00.000Z");
    const feb = close(h, "2027-02", "2027-03-01");
    expect(feb).toMatchObject({ commissionCents: 40_000, adjustmentsCents: -30_000, totalCents: 10_000 });
    voidStatement(feb.id);
    expect(february()).toMatchObject({ adjustments: [{ amountCents: -30_000, kind: "correction" }], totalCents: 10_000 });
    voidStatement(jan.id);
    // January is open again without o3: nothing left to correct.
    expect(openMonths(h, "2027-02-20")).toMatchObject([
      { month: "2027-01", salesCents: 520_000, adjustments: [], totalCents: 106_000 }, { month: "2027-02", adjustments: [], totalCents: 40_000 },
    ]);
  });

  it("no borra un saldo que ya está dentro de otro reporte", async () => {
    await sale("o1", 100_000, "2027-01-10T15:00:00.000Z");
    addAdjustment(h, { amountCents: -50_000, reason: "Reembolso" }, "maky");
    at("2027-02-01T15:00:00.000Z");
    const jan = closeJanuary();
    getDb().prepare("UPDATE commission_adjustments SET statement_id = 'st_x' WHERE kind = 'carry'").run();
    expect(() => voidStatement(jan.id)).toThrow(fails("adjustment_locked"));
    expect(getStatement(jan.id)?.status).toBe("settled");
  });
});

describe("pagar", () => {
  it("pagar guarda fecha, método y referencia; deshacer lo devuelve a open", async () => {
    await january();
    const s = closeJanuary();
    at("2027-02-06T15:00:00.000Z");
    expect(markStatementPaid(s.id, { paidOn: "2027-02-05", method: "check", reference: "  #204 " })).toEqual({
      ...s, status: "paid", paidOn: "2027-02-05", paidMethod: "check", paidReference: "#204",
    });
    expect(() => markStatementPaid(s.id, { paidOn: "2027-02-06", method: "zelle" })).toThrow(fails("not_open"));
    expect(getStatement(s.id)).toMatchObject({ paidOn: "2027-02-05", paidMethod: "check" });
    expect(unmarkStatementPaid(s.id)).toEqual(s);
    expect(() => unmarkStatementPaid(s.id)).toThrow(fails("not_paid"));
    expect(markStatementPaid(s.id, { paidOn: "2027-02-05", method: "zelle", reference: " " }).paidReference).toBeNull();
    for (const act of [unmarkStatementPaid, (id: string) => markStatementPaid(id, { paidOn: "2027-02-05", method: "cash" })]) {
      expect(() => act("nada")).toThrow(fails("not_found"));
    }
  });

  it("rechaza una fecha que no existe o una referencia de más de 120 caracteres", async () => {
    await january();
    const s = closeJanuary();
    at("2027-02-05T15:00:00.000Z");
    for (const paidOn of ["", "2027-2-5", "2027-02-30", "2027-13-01", "2027-02-05T10:00"]) {
      expect(() => markStatementPaid(s.id, { paidOn, method: "check" })).toThrow(fails("paid_invalid"));
    }
    expect(() => markStatementPaid(s.id, { paidOn: "2027-02-05", method: "check", reference: "x".repeat(121) })).toThrow(fails("paid_invalid"));
    expect(getStatement(s.id)?.status).toBe("open");
    expect(markStatementPaid(s.id, { paidOn: "2027-02-05", method: "check", reference: "x".repeat(120) }).status).toBe("paid");
  });

  it("la fecha del pago va del primer día del mes que se paga hasta hoy en la tienda", async () => {
    await january();
    const s = closeJanuary();
    // 03:00 UTC on February 2 is still February 1 in New York.
    at("2027-02-02T03:00:00.000Z");
    expect(() => markStatementPaid(s.id, { paidOn: "2027-02-02", method: "check" })).toThrow(fails("paid_future"));
    expect(() => markStatementPaid(s.id, { paidOn: "2026-12-31", method: "check" })).toThrow(fails("paid_early"));
    expect(getStatement(s.id)?.status).toBe("open");
    expect(markStatementPaid(s.id, { paidOn: "2027-01-01", method: "check" }).status).toBe("paid");
    unmarkStatementPaid(s.id);
    expect(markStatementPaid(s.id, { paidOn: "2027-02-01", method: "check" }).status).toBe("paid");
  });

  it("no se paga uno saldado ni uno anulado", async () => {
    await sale("o1", 100_000, "2027-01-10T15:00:00.000Z");
    addAdjustment(h, { amountCents: -20_000, reason: "Reembolso" }, "maky");
    at("2027-02-01T15:00:00.000Z");
    const { id } = closeJanuary();
    expect(() => markStatementPaid(id, { paidOn: "2027-02-05", method: "check" })).toThrow(fails("not_open"));
    voidStatement(id);
    expect(() => markStatementPaid(id, { paidOn: "2027-02-05", method: "check" })).toThrow(fails("not_open"));
  });

  it("lo pagado en el año va por la fecha del pago y solo cuenta lo pagado", async () => {
    await january();
    const jan = closeJanuary();
    expect(paidInYear(h, "2027")).toBe(0);
    at("2027-12-31T15:00:00.000Z");
    markStatementPaid(jan.id, { paidOn: "2027-12-31", method: "ach" });
    await sale("feb", 10_000, "2027-02-10T15:00:00.000Z");
    const feb = close(h, "2027-02", "2027-03-01");
    at("2028-01-01T15:00:00.000Z");
    markStatementPaid(feb.id, { paidOn: "2028-01-01", method: "ach" });
    expect([paidInYear(h, "2027"), paidInYear(h, "2028"), paidInYear(other, "2027")]).toEqual([136_000, 2_000, 0]);
    expect(numbers()).toEqual(["FC-1002 2027-02 paid", "FC-1001 2027-01 paid"]);
  });
});
