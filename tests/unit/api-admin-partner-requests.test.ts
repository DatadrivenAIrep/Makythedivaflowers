// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const mocks = vi.hoisted(() => ({
  sendSms: vi.fn(), notifyOrderPaid: vi.fn(), sessions: {} as Record<string, unknown>,
}));
vi.mock("@/lib/twilio-server", () => ({ sendSms: mocks.sendSms }));
vi.mock("@/lib/order-notifications", () => ({ notifyOrderPaid: mocks.notifyOrderPaid }));
vi.mock("@/lib/stripe-server", () => ({ stripe: { checkout: { sessions: mocks.sessions } } }));

import { POST as cancelPost } from "@/app/api/admin/funeral-homes/[id]/requests/[requestId]/cancel/route";
import { POST as resendPost } from "@/app/api/admin/funeral-homes/[id]/requests/[requestId]/resend/route";
import { GET as orderGet } from "@/app/api/admin/orders/[id]/route";
import { signSession } from "@/lib/admin-auth";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { getOverview, getPartnerDetail, type PanelRequest, type PartnerDetail } from "@/lib/funeral-partner-overview";
import { getPartner, setPartnerStatus } from "@/lib/funeral-partners";
import { cancelRequest, openCheckout } from "@/lib/partner-request-checkout";
import { settleRequest } from "@/lib/partner-request-paid";
import { sendRequestLink } from "@/lib/partner-request-sms";
import { portalRequests } from "@/lib/partner-request-view";
import { createRequest, getRequest, type PartnerRequest } from "@/lib/partner-requests";
import { setReferral } from "@/lib/referral-storage";
import { requestInputSchema } from "@/schemas/partner-request";
import { fakeStripe, stripeError } from "../helpers/fake-stripe";
import { MINEOLA, ROSLYN, at, partner } from "../helpers/funeral-sales";
import { HEART, NOW, PAYER, paidSession, seenTotal, sentRequest } from "../helpers/partner-request";

const FILES = ["orders", "print"].map((f) => path.join(os.tmpdir(), `diva-test-admin-requests-${f}-${process.pid}.json`));
const TODAY = "2027-01-05";
const stripe = fakeStripe();
Object.assign(mocks.sessions, { create: stripe.create, retrieve: stripe.retrieve, expire: stripe.expire });
let request: PartnerRequest;
let other: string;

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("ORDER_STORAGE_FILE", FILES[0]);
  vi.stubEnv("PRINT_QUEUE_FILE", FILES[1]);
  vi.stubEnv("INTAKE_SESSION_SECRET", "test-secret-test-secret-test-secret");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://makythedivaflowers.com");
  vi.stubEnv("TWILIO_SMS_ENABLED", "true");
  vi.stubEnv("TWILIO_DRY_RUN", "false");
  vi.useFakeTimers({ toFake: ["Date"] });
  at(NOW.toISOString());
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.sendSms.mockReset().mockResolvedValue({ sid: "SM1" });
  mocks.notifyOrderPaid.mockReset().mockResolvedValue(undefined);
  stripe.reset();
  runMigrations();
  other = partner("Otra Funeraria", MINEOLA);
  request = sentRequest();
});
afterEach(() => {
  closeDb();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  for (const f of FILES) fs.rmSync(f, { force: true });
});

const another = (over: Record<string, unknown> = {}) => {
  const body = {
    clientKey: crypto.randomUUID(), lines: [HEART], recipientName: "Luis Ejemplo", address: ROSLYN,
    date: "2027-01-08", time: "14:00", payerName: "Ana Ejemplo", payerPhone: PAYER, payerLocale: "en", consent: true, ...over,
  };
  return createRequest(
    getPartner(request.homeId)!, request.personId, requestInputSchema.parse({ ...seenTotal(body), ...body }), new Date(),
  ).request;
};

type Answer = PartnerDetail & { request: PanelRequest; sent?: boolean; error?: string };
async function call(handler: unknown, o: { homeId?: string; requestId?: string; auth?: boolean } = {}) {
  const req = new Request("http://localhost/x", {
    method: "POST", headers: (o.auth ?? true) ? { cookie: `intake_session=${signSession()}` } : {},
  });
  const params = { id: o.homeId ?? request.homeId, requestId: o.requestId ?? request.id };
  const res = await (handler as (r: Request, c: unknown) => Promise<Response>)(req, { params: Promise.resolve(params) });
  return { status: res.status, json: (await res.json()) as Answer };
}
const later = (minutes: number) => at(new Date(Date.now() + minutes * 60_000).toISOString());
const pay = async () => { await settleRequest(request.id, paidSession(request)); };

describe.each([["reenviar", resendPost], ["cancelar", cancelPost]])("quién puede %s", (_name, handler) => {
  it("401 sin sesión del panel", async () => {
    expect(await call(handler, { auth: false })).toEqual({ status: 401, json: { error: "unauthorized" } });
  });

  it("404 si es de otra funeraria, si no existe o si llega el código del link", async () => {
    for (const o of [{ homeId: other }, { requestId: "nada" }, { requestId: request.code }]) {
      expect(await call(handler, o)).toEqual({ status: 404, json: { error: "not_found" } });
    }
    expect(mocks.sendSms).not.toHaveBeenCalled();
    expect(getRequest(request.id)!.state).toBe("waiting");
  });
});

describe("reenviar", () => {
  it("manda el link, queda a nombre de Maky y le baja los reenvíos al director", async () => {
    await sendRequestLink(request.id, request.personId);
    later(3);
    const { status, json } = await call(resendPost);
    expect(status).toBe(200);
    expect(json).toMatchObject({ sent: true, request: { id: request.id, send: { outcome: "sent", resendsLeft: 2 } } });
    expect(json.requests).toEqual([json.request]);
    expect(portalRequests(request.homeId)[0].send.resendsLeft).toBe(2);
    expect(getDb().prepare("SELECT actor FROM partner_request_sends ORDER BY created_at").all())
      .toEqual([{ actor: request.personId }, { actor: "maky" }]);
  });

  it("demasiado pronto no manda nada y lo dice", async () => {
    await sendRequestLink(request.id, request.personId);
    const { status, json } = await call(resendPost);
    expect(status).toBe(200);
    expect(json).toMatchObject({ sent: false, request: { send: { outcome: "sent", resendsLeft: 3 } } });
    expect(mocks.sendSms).toHaveBeenCalledTimes(1);
  });

  it("con los mensajes apagados dice que no se envió", async () => {
    vi.stubEnv("TWILIO_SMS_ENABLED", "false");
    expect((await call(resendPost)).json).toMatchObject({ sent: false, request: { send: { outcome: "not_sent" } } });
  });

  it("409 si ya se pagó o si la funeraria está en pausa", async () => {
    setPartnerStatus(request.homeId, "paused", TODAY);
    expect(await call(resendPost)).toEqual({ status: 409, json: { error: "not_active" } });
    setPartnerStatus(request.homeId, "active", TODAY);
    await pay();
    expect(await call(resendPost)).toEqual({ status: 409, json: { error: "not_waiting" } });
    expect(mocks.sendSms.mock.calls.filter(([, body]) => String(body).includes("/p/"))).toHaveLength(0);
  });
});

describe("cancelar", () => {
  it("queda cancelada por Maky, también en el portal, aunque la funeraria esté en pausa", async () => {
    setPartnerStatus(request.homeId, "paused", TODAY);
    const { status, json } = await call(cancelPost);
    expect(status).toBe(200);
    expect(json.request).toMatchObject({ id: request.id, state: "canceled", payUrl: null });
    expect(portalRequests(request.homeId)[0].state).toBe("canceled");
    expect(getDb().prepare("SELECT canceled_by FROM partner_requests").get()).toEqual({ canceled_by: "maky" });
  });

  it("409 si ya se pagó", async () => {
    await pay();
    expect(await call(cancelPost)).toEqual({ status: 409, json: { error: "already_paid" } });
  });

  it("503 si Stripe no responde: sigue en espera", async () => {
    await openCheckout(request.id);
    stripe.retrieve.mockRejectedValue(stripeError("api_connection_error"));
    expect(await call(cancelPost)).toEqual({ status: 503, json: { error: "stripe_unavailable" } });
    expect(getRequest(request.id)!.state).toBe("waiting");
  });
});

describe("lo que lee el panel", () => {
  it("la ficha trae lo mismo que ve el director, sin el id de la orden", async () => {
    const paid = another();
    await settleRequest(paid.id, paidSession(paid));
    const { requests } = getPartnerDetail(request.homeId, TODAY)!;
    const [portal] = portalRequests(request.homeId);
    const { repeat: _repeat, ...seen } = portal;
    expect(requests).toEqual([{ id: request.id, soon: null, ...seen }]);
    expect(JSON.stringify(requests)).not.toContain(request.orderId);
  });

  it("la lista cuenta las que esperan en cada una y pone arriba las de hoy y mañana, la más próxima primero", async () => {
    another({ date: "2027-01-06", time: "09:00", recipientName: "Mañana Ejemplo" });
    another({ date: "2027-01-05", time: "16:30", recipientName: "Hoy Ejemplo" });
    await cancelRequest(another({ date: "2027-01-05", time: "17:00" }).id, "maky");
    another({ date: "2027-01-05", time: "11:00" });
    later(90);
    const view = getOverview(TODAY);
    expect(view.partners.map((p) => [p.name, p.waitingRequests])).toEqual(
      expect.arrayContaining([["Funeraria Peñaranda", 3], ["Otra Funeraria", 0]]),
    );
    expect(view.unpaidSoon.map((u) => [u.homeName, u.soon, u.dueTime, u.recipientName, u.payerName, u.totalCents])).toEqual([
      ["Funeraria Peñaranda", "today", "16:30", "Hoy Ejemplo", "Ana Ejemplo", request.totals.totalCents],
      ["Funeraria Peñaranda", "tomorrow", "09:00", "Mañana Ejemplo", "Ana Ejemplo", request.totals.totalCents],
    ]);
  });
});

const readOrder = async () => (await orderGet(
  new Request("http://localhost/x", { headers: { cookie: `intake_session=${signSession()}` } }),
  { params: Promise.resolve({ id: request.orderId }) },
)).json();

it("la orden que pagó la familia llega con el referido del director, sin nada sugerido", async () => {
  await pay();
  expect(await readOrder()).toMatchObject({
    referral: { homeName: "Funeraria Peñaranda", via: "director", buyerLooksLikeHome: false },
    referralState: { confirmedByShop: false, suggestedHomeId: null, directorHomeId: request.homeId },
  });
});

it("quitado el referido, la orden sigue diciendo qué funeraria la armó, y se le puede devolver en pausa", async () => {
  await pay();
  await setReferral({ orderId: request.orderId, homeId: null, via: "confirmed", actor: "maky" });
  setPartnerStatus(request.homeId, "paused", "2027-01-05");
  expect(await readOrder()).toMatchObject({ referral: null, referralState: { directorHomeId: request.homeId } });
  await setReferral({ orderId: request.orderId, homeId: request.homeId, via: "confirmed", actor: "maky" });
  expect(await readOrder()).toMatchObject({ referral: { homeId: request.homeId } });
});
