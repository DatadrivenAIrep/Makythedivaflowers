// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import path from "node:path";
import os from "node:os";
import { promises as fs } from "node:fs";

vi.mock("@/lib/stripe-server", () => ({ stripe: { checkout: { sessions: { create: vi.fn() } } } }));

import { POST } from "@/app/api/admin/orders/route";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { addFuneralHome } from "@/lib/funeral-homes";
import { setPartnerStatus } from "@/lib/funeral-partners";
import { openMonths } from "@/lib/commission-ledger";
import { changeFulfillmentStatus } from "@/lib/order-mutations";
import { createAccount } from "@/lib/house-account-storage";
import { listOrderHistory } from "@/lib/order-history";
import { getReferral } from "@/lib/referral-storage";
import { getOrder } from "@/lib/order-storage";
import { repeatOrderPayload } from "@/lib/repeat-order";
import { PRODUCTS } from "@/data/products";
import { shopDateStr } from "@/lib/tv-slots";

const ORDER_FILE = path.join(os.tmpdir(), `diva-intake-referral-orders-${process.pid}.json`);
const PRINT_FILE = path.join(os.tmpdir(), `diva-intake-referral-print-${process.pid}.json`);
const ROSLYN = { street1: "75 Mineola Ave", city: "Roslyn Heights", state: "NY", zip: "11577", country: "US" as const };
const NAME = "Roslyn Heights Funeral Home";
const today = () => shopDateStr(new Date());

beforeEach(async () => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("ORDER_STORAGE_FILE", ORDER_FILE);
  vi.stubEnv("PRINT_QUEUE_FILE", PRINT_FILE);
  vi.stubEnv("TWILIO_DRY_RUN", "true");
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_dummy");
  vi.stubEnv("SITE_URL", "https://example.com");
  await fs.writeFile(ORDER_FILE, "[]");
  await fs.writeFile(PRINT_FILE, "[]");
  runMigrations();
});
afterEach(async () => {
  closeDb();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await fs.rm(ORDER_FILE, { force: true });
  await fs.rm(PRINT_FILE, { force: true });
});

function partner() {
  const home = addFuneralHome({ name: NAME, address: ROSLYN, phone: "(516) 555-0300" });
  return setPartnerStatus(home.id, "active", today());
}

const body = (over: Record<string, unknown> = {}) => ({
  source: "phone",
  customer: { phone: "5165550100", name: "Maria" },
  fulfillment: {
    method: "delivery",
    recipient: { name: "John Smith", phone: "5165550199" },
    address: { ...ROSLYN, placeName: NAME },
    window: { date: "2099-01-01", slot: "midday" },
  },
  lines: [{ kind: "catalog", productId: "p-arr-m01", variantId: "standard", addOnIds: [], qty: 1 }],
  payment: { status: "paid", method: "zelle" },
  ...over,
});

const post = (b: unknown) =>
  POST(new Request("http://localhost/api/admin/orders", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b),
  }));

const counts = () => getDb()
  .prepare("SELECT (SELECT COUNT(*) FROM orders) AS orders, (SELECT COUNT(*) FROM customers) AS customers")
  .get();

describe("Nueva orden: referido por", () => {
  it("atribuye con vía phone, deja el historial y entregado es una sola línea de comisión", async () => {
    const home = partner();
    const res = await post(body({ referralHomeId: home.id }));
    expect(res.status).toBe(201);
    const { orderId, ...rest } = await res.json();
    expect(rest).not.toHaveProperty("referralFailed");
    expect(getReferral(orderId)).toMatchObject({ homeId: home.id, via: "phone", actor: "maky" });
    expect((await listOrderHistory(orderId)).filter((h) => h.kind === "referral").map((h) => h.summary))
      .toEqual([`Referido: sin funeraria → ${NAME}`]);

    await changeFulfillmentStatus(orderId, "delivered");
    const order = (await getOrder(orderId))!;
    const lines = openMonths(home.id, today()).flatMap((m) => m.lines);
    expect(lines.map((l) => [l.orderId, l.baseCents])).toEqual([[orderId, order.totals.subtotalCents]]);
  });

  it("sin referido no escribe ninguna atribución", async () => {
    partner();
    const { orderId } = await (await post(body())).json();
    expect(getReferral(orderId)).toBeNull();
  });

  it("si la atribución falla, la orden se guarda igual y la respuesta lo dice", async () => {
    const home = partner();
    vi.spyOn(console, "error").mockImplementation(() => {});
    getDb().exec("DROP TABLE order_referrals");
    const res = await post(body({ referralHomeId: home.id }));
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ orderId: expect.any(String), referralFailed: true });
  });

  it.each([
    ["funeraria pausada", "partner_not_found"],
    ["funeraria desconocida", "partner_not_found"],
    ["evento", "event_order"],
    ["cuenta por cobrar", "house_account"],
  ])("rechaza %s con 422 sin crear nada", async (which, code) => {
    const home = partner();
    let over: Record<string, unknown> = { referralHomeId: home.id };
    if (which === "funeraria pausada") setPartnerStatus(home.id, "paused", today());
    if (which === "funeraria desconocida") over = { referralHomeId: "fh_nope" };
    if (which === "evento") over.source = "event";
    if (which === "cuenta por cobrar") {
      const account = createAccount({ name: "St. Mary" });
      over.payment = { status: "account", accountId: account.id };
    }
    const before = counts();
    const res = await post(body(over));
    expect(res.status).toBe(422);
    expect((await res.json()).errors.formErrors).toEqual([code]);
    expect(counts()).toEqual(before);
  });

  it("repetir una orden no copia la funeraria, pero sí la dirección con su lugar", async () => {
    const home = partner();
    const { orderId } = await (await post(body({ referralHomeId: home.id }))).json();
    const repeated = repeatOrderPayload((await getOrder(orderId))!, PRODUCTS);
    expect(JSON.stringify(repeated.payload)).not.toContain(home.id);
    expect(repeated.payload).not.toHaveProperty("referralHomeId");
    expect(repeated.payload.fulfillment.address).toMatchObject({ placeName: NAME });
  });
});
