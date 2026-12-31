// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { applyMigrationsUpTo } from "../helpers/migrate-up-to";

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
});
afterEach(() => {
  closeDb();
  vi.unstubAllEnvs();
});

function seedOrder(id: string, status: string) {
  getDb()
    .prepare(
      `INSERT INTO orders (id, locale, source, recipient_name, recipient_phone, contact_phone,
         fulfillment_method, lines_json, subtotal_cents, delivery_cents, tax_cents, total_cents,
         fulfillment_status, payment_status, created_at, updated_at)
       VALUES (?, 'es', 'phone', 'R', '555', '555', 'delivery', '[]', 0, 0, 0, 0, ?, 'paid',
         '2026-10-01T08:00:00Z', '2026-10-09T08:00:00Z')`,
    )
    .run(id, status);
}

function seedChange(id: string, orderId: string, at: string, summary: string) {
  getDb()
    .prepare("INSERT INTO order_changes (id, order_id, at, actor, kind, summary) VALUES (?, ?, ?, 'maky', 'fulfillment', ?)")
    .run(id, orderId, at, summary);
}

describe("migration 045", () => {
  it("rellena delivered_at desde el historial, o con updated_at; los pendientes quedan sin fecha", () => {
    const db = getDb();
    applyMigrationsUpTo(db, "044_events.sql");
    seedOrder("with_log", "delivered");
    seedChange("c1", "with_log", "2026-10-02T10:00:00Z", "Estado: pending → out-for-delivery");
    seedChange("c2", "with_log", "2026-10-03T15:00:00Z", "Estado: out-for-delivery → delivered");
    seedOrder("no_log", "delivered");
    seedOrder("pending", "pending");
    runMigrations();
    expect(db.prepare("SELECT id, delivered_at FROM orders ORDER BY id").all()).toEqual([
      { id: "no_log", delivered_at: "2026-10-09T08:00:00Z" },
      { id: "pending", delivered_at: null },
      { id: "with_log", delivered_at: "2026-10-03T15:00:00Z" },
    ]);
    expect(db.prepare("SELECT last_value FROM commission_number_seq").all()).toEqual([{ last_value: 1000 }]);
  });
});
