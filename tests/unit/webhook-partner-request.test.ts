// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const mocks = vi.hoisted(() => ({ sendSms: vi.fn(), notifyOrderPaid: vi.fn(), sendPurchaseToGA4: vi.fn() }));
vi.mock("@/lib/twilio-server", () => ({ sendSms: mocks.sendSms }));
vi.mock("@/lib/order-notifications", () => ({ notifyOrderPaid: mocks.notifyOrderPaid }));
vi.mock("@/lib/analytics-server", () => ({ sendPurchaseToGA4: mocks.sendPurchaseToGA4 }));
vi.mock("@/lib/stripe-server", () => ({
  stripe: { webhooks: { constructEvent: (raw: string) => JSON.parse(raw) } },
}));

import { POST } from "@/app/api/stripe/webhook/route";
import { SITE } from "@/data/site";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { getOrder } from "@/lib/order-storage";
import { getRequest, type PartnerRequest } from "@/lib/partner-requests";
import { at } from "../helpers/funeral-sales";
import { NOW, PAYER, paidSession, sentRequest } from "../helpers/partner-request";

const FILES = ["orders", "print"].map((f) => path.join(os.tmpdir(), `diva-test-wh-request-${f}-${process.pid}.json`));
let request: PartnerRequest;

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("ORDER_STORAGE_FILE", FILES[0]);
  vi.stubEnv("PRINT_QUEUE_FILE", FILES[1]);
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_test");
  vi.stubEnv("TWILIO_SMS_ENABLED", "true");
  vi.stubEnv("TWILIO_DRY_RUN", "false");
  vi.useFakeTimers({ toFake: ["Date"] });
  at(NOW.toISOString());
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.sendSms.mockReset().mockResolvedValue({ sid: "SM1" });
  mocks.notifyOrderPaid.mockReset().mockResolvedValue(undefined);
  mocks.sendPurchaseToGA4.mockReset();
  runMigrations();
  request = sentRequest();
});
afterEach(() => {
  closeDb();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  for (const f of FILES) fs.rmSync(f, { force: true });
});

async function fire(type: string, object: unknown): Promise<number> {
  const res = await POST(new Request("http://t", {
    method: "POST", headers: { "stripe-signature": "sig" }, body: JSON.stringify({ type, data: { object } }),
  }));
  return res.status;
}
const metadata = () => ({ kind: "partner_request", requestId: request.id });
const completed = (over: object = {}) =>
  fire("checkout.session.completed", { ...paidSession(request), metadata: metadata(), ...over });
const count = (table: string) => (getDb().prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;

describe("webhook: pago de una solicitud de funeraria", () => {
  it("el mismo aviso tres veces, dos de ellas a la vez: todo una sola vez", async () => {
    expect(await Promise.all([completed(), completed()])).toEqual([200, 200]);
    expect(await completed()).toBe(200);
    expect([count("orders"), count("payments"), count("print_jobs")]).toEqual([1, 1, 1]);
    expect(mocks.notifyOrderPaid).toHaveBeenCalledTimes(1);
    expect(mocks.sendSms.mock.calls.filter(([to]) => to === PAYER)).toHaveLength(1);
    expect(mocks.sendPurchaseToGA4).not.toHaveBeenCalled();
  });

  it("payment_intent.succeeded no hace nada, llegue antes o después", async () => {
    const intent = () => fire("payment_intent.succeeded", { id: "pi_1", metadata: metadata() });
    expect(await intent()).toBe(200);
    expect(count("orders")).toBe(0);
    await completed();
    expect(await intent()).toBe(200);
    expect([count("orders"), count("payments"), count("print_jobs")]).toEqual([1, 1, 1]);
    expect(mocks.notifyOrderPaid).toHaveBeenCalledTimes(1);
    expect(mocks.sendPurchaseToGA4).not.toHaveBeenCalled();
  });

  it("si guardar falla responde 500, y el reintento de Stripe la completa", async () => {
    getDb().exec("CREATE TRIGGER broken BEFORE INSERT ON orders BEGIN SELECT RAISE(ABORT, 'broken'); END");
    expect(await completed()).toBe(500);
    expect(getRequest(request.id)?.state).toBe("waiting");
    expect(count("payments")).toBe(0);
    getDb().exec("DROP TRIGGER broken");
    expect(await completed()).toBe(200);
    expect((await getOrder(request.orderId))?.paymentStatus).toBe("paid");
    expect(count("print_jobs")).toBe(1);
  });

  it("con el correo roto responde 200 y lo demás ocurre", async () => {
    mocks.notifyOrderPaid.mockRejectedValueOnce(new Error("resend down"));
    expect(await completed()).toBe(200);
    expect(count("print_jobs")).toBe(1);
    expect(count("customers")).toBe(1);
  });

  it("sin pagar, o sin una solicitud conocida, responde 200 y no crea nada", async () => {
    expect(await completed({ payment_status: "unpaid" })).toBe(200);
    expect(mocks.sendSms).not.toHaveBeenCalled();
    expect(await completed({ metadata: { kind: "partner_request" } })).toBe(200);
    expect(await completed({ metadata: { kind: "partner_request", requestId: "nada" } })).toBe(200);
    // Each of the two unknown ones tells the owner.
    expect(mocks.sendSms.mock.calls.map(([to]) => to)).toEqual([SITE.mobile.e164, SITE.mobile.e164]);
    expect(count("orders")).toBe(0);
  });
});
