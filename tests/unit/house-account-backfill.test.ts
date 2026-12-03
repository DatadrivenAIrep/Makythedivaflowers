import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import path from "node:path";
import os from "node:os";
import { promises as fs } from "node:fs";

const { sendMessage } = vi.hoisted(() => ({ sendMessage: vi.fn() }));
vi.mock("@/lib/messaging", () => ({ sendMessage }));
vi.mock("@/lib/admin-auth", () => ({ requireAdmin: () => true }));

import { POST } from "@/app/api/admin/accounts/[id]/backfill/route";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { createAccount, accountBalanceCents } from "@/lib/house-account-storage";
import { listEntries } from "@/lib/house-account-ledger";
import { backfillDetail } from "@/lib/house-account-backfill";

const ORDER_FILE = path.join(os.tmpdir(), `diva-backfill-${process.pid}.json`);
const PRINT_FILE = path.join(os.tmpdir(), `diva-backfill-print-${process.pid}.json`);

beforeEach(async () => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("ORDER_STORAGE_FILE", ORDER_FILE);
  vi.stubEnv("PRINT_QUEUE_FILE", PRINT_FILE);
  vi.stubEnv("TWILIO_DRY_RUN", "true");
  await fs.writeFile(ORDER_FILE, "[]");
  await fs.writeFile(PRINT_FILE, "[]");
  runMigrations();
  sendMessage.mockClear();
});
afterEach(async () => {
  closeDb(); vi.unstubAllEnvs();
  try { await fs.unlink(ORDER_FILE); } catch {}
  try { await fs.unlink(PRINT_FILE); } catch {}
});

const call = (id: string, b: unknown) =>
  POST(new Request(`http://localhost/api/admin/accounts/${id}/backfill`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }), { params: Promise.resolve({ id }) });

const ORDERS = [
  { date: "2026-04-01", items: [{ title: "Cube", qty: 2, unitCents: 15000 }, { title: "Basket", qty: 2, unitCents: 15000 }], deliveryCents: 3000 },
  { date: "2026-01-09", items: [{ title: "Regular arrangement", qty: 2, unitCents: 7500 }] },
];

function account() {
  const a = createAccount({ name: "Temple", billingPhone: "5165550100", billingName: "Office" } as Parameters<typeof createAccount>[0]);
  return a;
}

describe("house account backfill", () => {
  it("builds the statement detail", () => {
    expect(backfillDetail(ORDERS[0])).toBe("2 × Cube @ $150 + 2 × Basket @ $150 + delivery $30");
  });

  it("dry run reports totals and writes nothing", async () => {
    const a = account();
    const res = await call(a.id, { batch: "test-1", orders: ORDERS, dryRun: true });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.totalCents).toBe(78000);
    expect(json.orders.map((o: { date: string }) => o.date)).toEqual(["2026-01-09", "2026-04-01"]);
    expect((getDb().prepare("SELECT COUNT(*) n FROM orders").get() as { n: number }).n).toBe(0);
  });

  it("creates delivered, unpaid, back-dated orders charged on their date, without messages or print jobs", async () => {
    const a = account();
    const res = await call(a.id, { batch: "test-1", orders: ORDERS, issueStatement: true, holdSends: true });
    expect(res.status).toBe(201);
    const json = await res.json();

    const rows = getDb().prepare("SELECT fulfillment_status, payment_status, total_cents, tax_cents, created_at, house_account_id FROM orders ORDER BY created_at").all() as
      { fulfillment_status: string; payment_status: string; total_cents: number; tax_cents: number; created_at: string; house_account_id: string }[];
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ fulfillment_status: "delivered", payment_status: "pending", total_cents: 15000, tax_cents: 0, house_account_id: a.id });
    expect(rows[0].created_at.slice(0, 10)).toBe("2026-01-09");

    const entries = listEntries(a.id);
    expect(entries.map((e) => e.createdAt.slice(0, 10))).toEqual(["2026-01-09", "2026-04-01"]);
    expect(accountBalanceCents(a.id)).toBe(78000);

    expect(sendMessage).not.toHaveBeenCalled();
    expect(JSON.parse(await fs.readFile(PRINT_FILE, "utf8"))).toEqual([]);

    // Statement covers the historical period, shows the detail, and nothing is queued to go out.
    expect(json.statement).toMatchObject({ periodStart: "2026-01-09", closingCents: 78000 });
    expect(json.statement.lines[1].label).toContain("2 × Cube @ $150");
    const queued = getDb().prepare("SELECT COUNT(*) n FROM house_account_sends WHERE status = 'scheduled'").get() as { n: number };
    expect(queued.n).toBe(0);
    expect(json.canceledSends).toBeGreaterThan(0);
  });

  it("refuses the same batch twice", async () => {
    const a = account();
    expect((await call(a.id, { batch: "test-1", orders: ORDERS })).status).toBe(201);
    expect((await call(a.id, { batch: "test-1", orders: ORDERS })).status).toBe(409);
  });

  it("rejects a future date", async () => {
    const a = account();
    const res = await call(a.id, { batch: "test-2", orders: [{ date: "2099-01-01", items: [{ title: "X", qty: 1, unitCents: 100 }] }] });
    expect(res.status).toBe(400);
  });
});

describe("removing mistaken entries", () => {
  it("deletes net-zero test entries and the payment's cash-close row, leaving orders and balance alone", async () => {
    const { recordPayment, recordCredit, recordAdjustment, removeMistakenEntries } = await import("@/lib/house-account-ledger");
    const a = account();
    const p = recordPayment({ accountId: a.id, amountCents: 15000, method: "check", note: "test", actor: "maky" }).entry!;
    const c = recordCredit({ accountId: a.id, amountCents: 30000, note: "test credit", actor: "maky" }).entry!;
    const adj = recordAdjustment({ accountId: a.id, amountCents: 45000, note: "mistake", actor: "maky" });
    expect((await call(a.id, { batch: "test-3", orders: ORDERS })).status).toBe(201);
    const payRows = () => (getDb().prepare("SELECT COUNT(*) n FROM payments WHERE house_account_id = ?").get(a.id) as { n: number }).n;
    expect(payRows()).toBe(1);

    expect(() => removeMistakenEntries(a.id, [p.id, c.id])).toThrow("entries_not_net_zero");
    const charge = listEntries(a.id).find((e) => e.kind === "charge")!;
    expect(() => removeMistakenEntries(a.id, [charge.id])).toThrow("entry_kind_not_removable");

    expect(removeMistakenEntries(a.id, [p.id, c.id, adj.id])).toEqual({ removed: 3, paymentRows: 1 });
    expect(listEntries(a.id).map((e) => e.kind)).toEqual(["charge", "charge"]);
    expect(accountBalanceCents(a.id)).toBe(78000);
    expect(payRows()).toBe(0);
    const paid = getDb().prepare("SELECT SUM(amount_paid_cents) s FROM orders").get() as { s: number };
    expect(paid.s).toBe(0);
  });
});
