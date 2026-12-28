// The JSON mirror (pending-orders.json) is a copy nobody reads back: SQLite is
// the record. Nothing that happens to that file may fail or repeat an order.
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import {
  saveOrder,
  getOrder,
  updateOrder,
  updateOrderPaymentIntent,
  updateOrderStatusByPaymentIntent,
} from "@/lib/order-storage";
import { closeDb } from "@/lib/db";
import type { Order } from "@/types/order";

let dir: string;
let file: string;
let errors: ReturnType<typeof vi.spyOn>;

beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "diva-mirror-"));
  file = path.join(dir, "pending-orders.json");
  vi.stubEnv("ORDER_STORAGE_FILE", file);
  vi.stubEnv("SQLITE_FILE", ":memory:");
  errors = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(async () => {
  closeDb();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await fs.rm(dir, { recursive: true, force: true });
});

function makeOrder(id: string, extra: Partial<Order> = {}): Order {
  return {
    id,
    source: "web",
    locale: "en",
    lines: [],
    fulfillment: {
      method: "delivery",
      recipient: { name: "Test", phone: "5555555555" },
      address: { street1: "1 Main", city: "Albertson", state: "NY", zip: "11507", country: "US" },
      window: { date: "2099-01-01", slot: "midday" },
    },
    contact: { email: "test@example.com", phone: "5555555555" },
    totals: { subtotalCents: 1000, deliveryCents: 1000, discountCents: 0, tipCents: 0, taxCents: 173, totalCents: 2173 },
    status: "pending",
    paymentStatus: "pending",
    createdAt: "2026-05-06T00:00:00.000Z",
    updatedAt: "2026-05-06T00:00:00.000Z",
    ...extra,
  };
}

const readMirror = async () => JSON.parse(await fs.readFile(file, "utf8")) as Order[];
const logged = () => errors.mock.calls.map((c: unknown[]) => String(c[0])).join("\n");

describe("order mirror: saves at the same moment", () => {
  it("keeps every order, in SQLite and in the mirror", async () => {
    const ids = Array.from({ length: 40 }, (_, i) => `c${i}`);
    const results = await Promise.allSettled(ids.map((id) => saveOrder(makeOrder(id))));
    expect(results.filter((r) => r.status === "rejected")).toEqual([]);
    for (const id of ids) expect((await getOrder(id))?.id).toBe(id);
    expect((await readMirror()).map((o) => o.id).sort()).toEqual([...ids].sort());
  });

  it("mixes creates, edits and payments without losing any", async () => {
    await saveOrder(makeOrder("a", { stripePaymentIntentId: "pi_a" }));
    await saveOrder(makeOrder("b"));
    await saveOrder(makeOrder("c"));
    await Promise.all([
      updateOrderStatusByPaymentIntent("pi_a", "paid"),
      updateOrderPaymentIntent("b", "pi_b"),
      updateOrder(makeOrder("c", { internalNotes: "editada" })),
      saveOrder(makeOrder("d")),
    ]);
    const byId = new Map((await readMirror()).map((o) => [o.id, o]));
    expect([...byId.keys()].sort()).toEqual(["a", "b", "c", "d"]);
    expect(byId.get("a")?.paymentStatus).toBe("paid");
    expect(byId.get("b")?.stripePaymentIntentId).toBe("pi_b");
    expect(byId.get("c")?.internalNotes).toBe("editada");
  });

  it("never shows a half-written file to another reader (a second process)", async () => {
    const big = "x".repeat(400_000);
    await saveOrder(makeOrder("seed", { internalNotes: big }));
    let done = false;
    let broken = 0;
    const reader = (async () => {
      while (!done) {
        try { await readMirror(); } catch { broken++; }
      }
    })();
    for (let i = 0; i < 25; i++) await saveOrder(makeOrder(`w${i}`, { internalNotes: big }));
    done = true;
    await reader;
    expect(broken).toBe(0);
  });
});

describe("order mirror: damaged or unwritable file", () => {
  const damaged = '[{"id":"viejo","contact":{"name":"Ro';

  it("saves the order, and puts the damaged file aside untouched", async () => {
    await fs.writeFile(file, damaged, "utf8");
    await saveOrder(makeOrder("n1"));
    await saveOrder(makeOrder("n2"));

    expect((await getOrder("n1"))?.id).toBe("n1");
    expect((await readMirror()).map((o) => o.id)).toEqual(["n1", "n2"]);
    const aside = (await fs.readdir(dir)).filter((f) => f.startsWith("pending-orders.json.damaged-"));
    expect(aside).toHaveLength(1);
    expect(await fs.readFile(path.join(dir, aside[0]), "utf8")).toBe(damaged);
    expect(logged()).toContain("json_file_damaged");
  });

  it("does the same for an empty file and for JSON that is not a list", async () => {
    for (const [i, content] of ["", '{"a":1}'].entries()) {
      await fs.writeFile(file, content, "utf8");
      await saveOrder(makeOrder(`e${i}`));
      expect((await readMirror()).map((o) => o.id)).toEqual([`e${i}`]);
    }
  });

  it("no writer fails over a damaged file", async () => {
    await saveOrder(makeOrder("u1", { stripePaymentIntentId: "pi_u1" }));
    await fs.writeFile(file, damaged, "utf8");
    await updateOrderStatusByPaymentIntent("pi_u1", "paid");
    await fs.writeFile(file, damaged, "utf8");
    await updateOrderPaymentIntent("u1", "pi_u1b");
    await fs.writeFile(file, damaged, "utf8");
    await updateOrder({ ...(await getOrder("u1"))!, internalNotes: "ok" });
    expect(await getOrder("u1")).toMatchObject({
      paymentStatus: "paid", stripePaymentIntentId: "pi_u1b", internalNotes: "ok",
    });
  });

  it("saves the order, and logs it, when the mirror cannot be written", async () => {
    vi.stubEnv("ORDER_STORAGE_FILE", path.join(dir, "no-such-folder", "orders.json"));
    await saveOrder(makeOrder("d1"));
    expect((await getOrder("d1"))?.id).toBe("d1");
    expect(logged()).toContain("order_mirror_failed");
    expect(logged()).toContain("d1");
  });

  it("still fails when SQLite itself refuses the order", async () => {
    await saveOrder(makeOrder("s1"));
    const { getDb } = await import("@/lib/db");
    getDb().exec("DROP TABLE orders");
    await expect(saveOrder(makeOrder("s2"))).rejects.toThrow();
    expect((await readMirror()).map((o) => o.id)).toEqual(["s1"]);
  });
});
