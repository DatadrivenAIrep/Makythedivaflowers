// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

vi.mock("@/lib/order-dispatch", () => ({
  dispatchPaymentConfirmed: vi.fn(async () => {}),
  dispatchOutForDelivery: vi.fn(async () => {}),
  dispatchDelivered: vi.fn(async () => {}),
}));
vi.mock("@/lib/order-notifications", () => ({ notifyOrderPaid: vi.fn(async () => {}) }));

import { closeDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { buildCommissionStatementHtml } from "@/lib/commission-statement-html";
import {
  addAdjustment, closeMonth, listStatements, markStatementPaid, unmarkStatementPaid, voidStatement,
} from "@/lib/commission-statements";
import { openMonths } from "@/lib/commission-ledger";
import { getPartner } from "@/lib/funeral-partners";
import { BUYER, at, buyerNamed, january, partner, sale, selfSales } from "../helpers/funeral-sales";

const ORDER_FILE = path.join(os.tmpdir(), `diva-test-statement-html-${process.pid}.json`);
const RECIPIENT = `Rosa <script>alert(1)</script> & "Pérez"`;
let h: string;

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("ORDER_STORAGE_FILE", ORDER_FILE);
  vi.useFakeTimers({ toFake: ["Date"] });
  at("2027-01-01T15:00:00.000Z");
  runMigrations();
  h = partner("Roslyn <Heights> Funeral Home");
});
afterEach(() => {
  closeDb();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  fs.rmSync(ORDER_FILE, { force: true });
});

/** Closes with the total the page would be showing. */
const closeShown = (month: string, today: string) =>
  closeMonth(h, month, today, "maky", openMonths(h, today).find((m) => m.month === month)?.totalCents ?? 0);
const close = () => closeShown("2027-01", "2027-02-01");
const html = (s: ReturnType<typeof close>, locale: "en" | "es" = "en") => buildCommissionStatementHtml(s, getPartner(h)!, locale);

describe("reporte imprimible", () => {
  it("trae título, número, mes, condiciones, líneas, total y vencimiento", async () => {
    await january(h, RECIPIENT);
    const out = await html(close());
    expect(out.startsWith("<!doctype html>")).toBe(true);
    expect(out).toContain('<html lang="en">');
    for (const text of [
      "Commission report", "FC-1001", "January 2027", "20% up to $5,000.00", "30% beyond", "15 days",
      "Corona", "Phone", "Jan 10, 2027", "Jan 20, 2027", "$3,000.00", "$600.00", "$460.00", "$300.00",
      "$6,200.00", "$1,360.00", "Due Feb 15, 2027", "size:letter", "data-print",
    ]) expect(out).toContain(text);
    expect(out.match(/<td class="order">#\d+<\/td>/g)).toHaveLength(3);
  });

  it("escapa todo lo que viene de los datos", async () => {
    await january(h, RECIPIENT);
    const out = (await html(close())).replace(/<span class="long">(.*?)<\/span>/g, "$1");
    expect(out).toContain("Rosa &lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;Pérez&quot;");
    expect(out).not.toContain("<script>alert(1)");
    expect(out).toContain("Roslyn &lt;Heights&gt; Funeral Home");
  });

  it("nunca lleva datos del comprador ni el mensaje de la tarjeta", async () => {
    await january(h);
    for (const locale of ["en", "es"] as const) {
      const out = await html(close(), locale);
      for (const secret of [BUYER.name, BUYER.phone, "999-8877", BUYER.email, BUYER.cardMessage]) {
        expect(out).not.toContain(secret);
      }
      voidStatement(listStatements(h)[0].id);
    }
  });

  it.each([
    ["en", ["In-store sale", "Pickup", "Delivery"]],
    ["es", ["Venta en tienda", "Recogida", "Entrega"]],
  ] as const)("cuando quien recibe es el comprador dice solo cómo salió (%s)", async (locale, labels) => {
    await selfSales(h);
    const out = await html(close(), locale);
    expect(buyerNamed(out)).toBe(false);
    for (const label of labels) expect(out).toContain(`<td>${label}</td>`);
    expect(out.match(/<td class="order">/g)).toHaveLength(4);
  });

  it("en español, con la fecha de entrega del día de la tienda", async () => {
    // 1 de febrero 04:30 UTC todavía es 31 de enero en Nueva York.
    await sale(h, "late", 10_000, "2027-02-01T04:30:00.000Z");
    at("2027-02-02T15:00:00.000Z");
    const out = await html(closeShown("2027-01", "2027-02-02"), "es");
    for (const text of ["Reporte de comisiones", "enero de 2027", "31 ene 2027", "Teléfono", "Vence el 15 feb 2027"]) {
      expect(out).toContain(text);
    }
  });

  it("muestra ajustes y correcciones con su motivo, y el saldo arrastrado", async () => {
    await january(h);
    addAdjustment(h, { amountCents: -200_000, reason: "Devolución <acordada>" }, "maky");
    const first = close();
    const out = await html(first);
    expect(out).toContain("Devolución &lt;acordada&gt;");
    expect(out).toContain("−$2,000.00");
    expect(out).toContain("−$640.00");
    expect(out).toContain("Nothing to pay");
    at("2027-03-01T15:00:00.000Z");
    const second = closeShown("2027-02", "2027-03-01");
    expect(await html(second)).toContain("Balance carried from FC-1001");
    expect(await html(second, "es")).toContain("Saldo de FC-1001");
  });

  it("sella lo pagado y lo anulado", async () => {
    await january(h);
    const s = close();
    at("2027-02-10T15:00:00.000Z");
    const paid = await html(markStatementPaid(s.id, { paidOn: "2027-02-10", method: "check", reference: "#204" }));
    expect(paid).toContain('class="stamp paid"');
    for (const text of ["Paid Feb 10, 2027", "Check", "#204"]) expect(paid).toContain(text);
    expect(paid).not.toContain("Due Feb");
    unmarkStatementPaid(s.id);
    const voided = await html(voidStatement(s.id));
    expect(voided).toContain('class="stamp void"');
    expect(voided).not.toContain("Due Feb");
  });
});
