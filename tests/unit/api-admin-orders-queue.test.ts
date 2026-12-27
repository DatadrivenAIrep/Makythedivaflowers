import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { listDeliveriesForDate } from "@/lib/order-storage";
import { GET } from "@/app/api/admin/orders/queue/route";

const queue = (query = "") => GET(new Request(`http://localhost/api/admin/orders/queue${query}`));

function insert(id: string, method: string, date: string, status = "pending") {
  getDb().prepare(
    `INSERT INTO orders (id, locale, source, recipient_name, recipient_phone, contact_phone,
       fulfillment_method, window_date, lines_json, subtotal_cents, delivery_cents, tax_cents,
       total_cents, fulfillment_status, payment_status, created_at, updated_at)
     VALUES (?, 'es', 'walk-in', 'Maria', '555', '555', ?, ?, '[]',
       0,0,0,0, ?, 'paid', '2026-05-25T08:00:00Z', '2026-05-25T08:00:00Z')`,
  ).run(id, method, date, status);
}

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  runMigrations();
  vi.useFakeTimers().setSystemTime(new Date("2026-05-25T14:00:00Z"));
});
afterEach(() => { vi.useRealTimers(); closeDb(); vi.unstubAllEnvs(); });

it("returns the queue payload shape", async () => {
  // seed one delivery-today-undispatched order
  getDb().prepare(
    `INSERT INTO orders (id, locale, source, recipient_name, recipient_phone, contact_phone,
       fulfillment_method, window_date, lines_json, subtotal_cents, delivery_cents, tax_cents,
       total_cents, fulfillment_status, payment_status, created_at, updated_at)
     VALUES ('q1', 'es', 'walk-in', 'Maria', '555', '555', 'delivery', '2026-05-25', '[]',
       0,0,0,0, 'pending', 'paid', '2026-05-25T08:00:00Z', '2026-05-25T08:00:00Z')`,
  ).run();
  const res = await queue();
  const body = await res.json();
  expect(body.generatedAt).toBeTruthy();
  expect(Array.isArray(body.items)).toBe(true);
  expect(body.items[0].orderId).toBe("q1");
  expect(body.items[0].reason).toBe("delivery_today_undispatched");
});

describe("deliveriesToday", () => {
  beforeEach(() => {
    insert("pending", "delivery", "2026-05-25");
    insert("done", "delivery", "2026-05-25", "delivered");
    insert("canceled", "delivery", "2026-05-25", "canceled");
    insert("pickup", "pickup", "2026-05-25");
    insert("tomorrow", "delivery", "2026-05-26");
  });

  it("counts the same deliveries the run sheet lists for that day", async () => {
    const { deliveriesToday } = await (await queue("?date=2026-05-25")).json();
    expect(deliveriesToday).toBe(2);
    expect(deliveriesToday).toBe((await listDeliveriesForDate("2026-05-25")).length);
  });

  it("without a date, uses the shop's day even when it is already tomorrow in UTC", async () => {
    vi.stubEnv("TZ", "UTC"); // like the server
    vi.setSystemTime(new Date("2026-05-26T01:30:00Z")); // 9:30 p.m. on the 25th in New York
    expect((await (await queue()).json()).deliveriesToday).toBe(2);
  });

  it("rejects an invalid date", async () => {
    const res = await queue("?date=ayer");
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "invalid_date" });
  });
});
