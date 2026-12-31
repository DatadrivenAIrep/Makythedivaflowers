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

import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { signSession } from "@/lib/admin-auth";
import { qrPng, qrSvg } from "@/lib/digital-card-qr";
import { openMonths } from "@/lib/commission-ledger";
import { addAdjustment, closeMonth, listStatements } from "@/lib/commission-statements";
import { getOverview, getPartnerDetail } from "@/lib/funeral-partner-overview";
import { addFuneralHome } from "@/lib/funeral-homes";
import { getPartner, termsFor } from "@/lib/funeral-partners";
import { listOrderHistory } from "@/lib/order-history";
import { getReferral } from "@/lib/referral-storage";
import { markPaidManual } from "@/lib/order-mutations";
import { GET as overviewGet } from "@/app/api/admin/funeral-homes/overview/route";
import { GET as detailGet, PATCH as detailPatch } from "@/app/api/admin/funeral-homes/[id]/route";
import { GET as qrGet } from "@/app/api/admin/funeral-homes/[id]/qr/route";
import { POST as monthsPost } from "@/app/api/admin/funeral-homes/[id]/months/route";
import { POST as adjustmentPost } from "@/app/api/admin/funeral-homes/[id]/adjustments/route";
import { DELETE as adjustmentDelete } from "@/app/api/admin/funeral-homes/[id]/adjustments/[adjId]/route";
import { POST as correctionPost } from "@/app/api/admin/funeral-homes/[id]/corrections/route";
import { PATCH as statementPatch } from "@/app/api/admin/funeral-homes/statements/[sid]/route";
import { POST as notifyPost } from "@/app/api/admin/funeral-homes/statements/[sid]/notify/route";
import { GET as documentGet } from "@/app/api/admin/funeral-homes/statements/[sid]/document/route";
import { PATCH as referralPatch } from "@/app/api/admin/orders/[id]/referral/route";
import { GET as orderGet } from "@/app/api/admin/orders/[id]/route";
import { POST as peoplePost } from "@/app/api/admin/funeral-homes/[id]/people/route";
import { DELETE as personDelete } from "@/app/api/admin/funeral-homes/[id]/people/[personId]/route";
import {
  BUYER, MINEOLA, SELF_ORDERS, TERMS, at, buyerNamed, january, order, partner, refer, sale, selfOrder, selfSales,
  type SelfOrder,
} from "../helpers/funeral-sales";

const ORDER_FILE = path.join(os.tmpdir(), `diva-test-api-funeral-${process.pid}.json`);
const HOME = "Roslyn Heights Funeral Home";
let h: string;
let other: string;

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("ORDER_STORAGE_FILE", ORDER_FILE);
  vi.stubEnv("INTAKE_SESSION_SECRET", "test-secret-test-secret-test-secret");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://makythedivaflowers.com");
  vi.useFakeTimers({ toFake: ["Date"] });
  at("2027-01-01T15:00:00.000Z");
  runMigrations();
  h = partner(HOME);
  other = partner("Otra Funeraria", MINEOLA);
});
afterEach(() => {
  closeDb();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  fs.rmSync(ORDER_FILE, { force: true });
});

type Params = Record<string, string>;
type Handler = (req: Request, ctx: { params: Promise<never> }) => Promise<Response>;
type Opts = { body?: unknown; raw?: string; query?: string; auth?: boolean };

function call(handler: unknown, method: string, params: Params = {}, o: Opts = {}): Promise<Response> {
  const body = o.raw ?? (o.body === undefined ? undefined : JSON.stringify(o.body));
  const req = new Request(`http://localhost/x${o.query ?? ""}`, {
    method,
    headers: {
      ...((o.auth ?? true) ? { cookie: `intake_session=${signSession()}` } : {}),
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    body,
  });
  return (handler as Handler)(req, { params: Promise.resolve(params) as Promise<never> });
}

async function expectError(res: Promise<Response>, status: number, error: string) {
  const r = await res;
  expect([r.status, (await r.json()).error]).toEqual([status, error]);
}

const detail = async (id = h) => (await call(detailGet, "GET", { id })).json();
const close = (id = h, expectedTotalCents = 136_000) =>
  call(monthsPost, "POST", { id }, { body: { month: "2027-01", expectedTotalCents } });
/** What the page would be showing for that month. */
const shown = (homeId: string, month: string, today: string) =>
  openMonths(homeId, today).find((m) => m.month === month)?.totalCents ?? 0;
const closed = () => closeMonth(h, "2027-01", "2027-02-01", "maky", shown(h, "2027-01", "2027-02-01"));

const ROUTES: [string, unknown, string][] = [
  ["GET overview", overviewGet, "GET"],
  ["GET [id]", detailGet, "GET"],
  ["PATCH [id]", detailPatch, "PATCH"],
  ["GET [id]/qr", qrGet, "GET"],
  ["POST [id]/months", monthsPost, "POST"],
  ["POST [id]/adjustments", adjustmentPost, "POST"],
  ["DELETE [id]/adjustments/[adjId]", adjustmentDelete, "DELETE"],
  ["POST [id]/corrections", correctionPost, "POST"],
  ["PATCH statements/[sid]", statementPatch, "PATCH"],
  ["POST statements/[sid]/notify", notifyPost, "POST"],
  ["GET statements/[sid]/document", documentGet, "GET"],
  ["PATCH orders/[id]/referral", referralPatch, "PATCH"],
  ["POST [id]/people", peoplePost, "POST"],
  ["DELETE [id]/people/[personId]", personDelete, "DELETE"],
];

it.each(ROUTES)("%s: 401 sin sesión, sin tocar nada", async (_name, handler, method) => {
  const res = await call(handler, method, { id: h, adjId: "a", sid: "s" }, { auth: false, ...(method === "GET" ? {} : { body: {} }) });
  expect(res.status).toBe(401);
  expect(await res.json()).toEqual({ error: "unauthorized" });
});

const WRITES: [string, unknown, string][] = ROUTES.filter(([, , m]) => m === "PATCH" || m === "POST");

it.each(WRITES)("%s: JSON roto da 400", async (_name, handler, method) => {
  await january(h);
  const s = closed();
  await order("x1", 10_000);
  const res = await call(handler, method, { id: handler === referralPatch ? "x1" : h, sid: s.id }, { raw: "{nope" });
  expect(res.status).toBe(400);
  expect((await res.json()).error).toBe("invalid_body");
});

const KINDS = Object.keys(SELF_ORDERS) as SelfOrder[];

describe("el comprador que se entrega a sí mismo", () => {
  it("no aparece en el resumen ni en la ficha, abierta o cerrada", async () => {
    await selfSales(h);
    // Past their date and not handed over, and one delivery nobody is credited for.
    for (const kind of KINDS) {
      await selfOrder(kind, {}, `late-${kind}`);
      await refer(`late-${kind}`, h);
      await markPaidManual(`late-${kind}`, { method: "cash" });
    }
    await selfOrder("deliveredToBuyer", {}, "maybe");

    const overview = await (await call(overviewGet, "GET")).text();
    expect(JSON.parse(overview).undelivered).toHaveLength(4);
    expect(JSON.parse(overview).possible).toMatchObject([{ orderId: "maybe", recipientName: null }]);
    expect(buyerNamed(overview)).toBe(false);

    const open = await (await call(detailGet, "GET", { id: h })).text();
    expect(JSON.parse(open).months[0].lines).toHaveLength(4);
    expect(JSON.parse(open).pending).toHaveLength(4);
    expect(buyerNamed(open)).toBe(false);

    const after = await (await close(h, JSON.parse(open).months[0].totalCents)).text();
    expect(JSON.parse(after).statements[0].lines).toHaveLength(4);
    expect(buyerNamed(after)).toBe(false);
  });
});

describe("resumen", () => {
  it("junta partners, candidatas y los cuatro avisos", async () => {
    await january(h);
    const statement = closed();
    await sale(other, "jan", 10_000, "2027-01-25T15:00:00.000Z");
    await order("late", 20_000, {}, { day: "2027-01-28", recipient: "Señora Ruiz" });
    await refer("late", h);
    await order("failed", 5_000, {}, { day: "2027-01-29" });
    await refer("failed", h);
    await markPaidManual("late", { method: "cash" });
    await markPaidManual("failed", { method: "cash" });
    getDb().prepare("UPDATE orders SET fulfillment_status = 'failed' WHERE id = 'failed'").run();
    await order("future", 7_000, {}, { day: "2027-02-20" });
    await refer("future", h);
    await order("maybe", 9_000, { createdAt: "2027-01-30T15:00:00.000Z" });
    const plain = addFuneralHome({ name: "Sin Convenio", address: { ...MINEOLA, street1: "1 Other St" } });
    at("2027-02-10T15:00:00.000Z");
    await sale(h, "feb", 40_000, "2027-02-10T15:00:00.000Z");

    const res = await call(overviewGet, "GET");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual(getOverview("2027-02-10"));
    expect(body.partners.map((p: { name: string }) => p.name)).toEqual(["Otra Funeraria", HOME]);
    expect(body.partners[1]).toMatchObject({
      id: h, slug: "roslyn-heights-funeral-home", status: "active",
      monthSalesCents: 40_000, monthCommissionCents: 8_000, pendingCents: 6_400, dueCents: 136_000,
    });
    expect(body.candidates).toEqual([{ id: plain.id, name: "Sin Convenio", city: "Mineola" }]);
    expect(body.possible.map((p: { orderId: string }) => p.orderId)).toEqual(["maybe"]);
    expect(body.undelivered).toEqual([
      { homeId: h, homeName: HOME, orderId: "late", orderNumber: expect.any(Number), recipientName: "Señora Ruiz", method: "delivery", dueDate: "2027-01-28" },
      { homeId: h, homeName: HOME, orderId: "failed", orderNumber: expect.any(Number), recipientName: "Familia Pérez", method: "delivery", dueDate: "2027-01-29" },
    ]);
    expect(body.toClose).toEqual([{ homeId: other, homeName: "Otra Funeraria", month: "2027-01" }]);
    expect(body.toPay).toEqual([{
      homeId: h, homeName: HOME, statementId: statement.id, number: "FC-1001", totalCents: 136_000, dueDate: "2027-02-15",
    }]);
    for (const secret of [BUYER.name, BUYER.phone, BUYER.email, BUYER.cardMessage]) {
      expect(JSON.stringify(body)).not.toContain(secret);
    }
  });

  it("solo avisa de lo pagado, y desde dos días después de su fecha", async () => {
    await order("paid", 20_000, {}, { day: "2027-01-28" });
    await order("unpaid", 20_000, {}, { day: "2027-01-28" });
    await refer("paid", h);
    await refer("unpaid", h);
    await markPaidManual("paid", { method: "cash" });
    expect(getOverview("2027-01-29").undelivered).toEqual([]);
    expect(getOverview("2027-01-30").undelivered.map((u) => u.orderId)).toEqual(["paid"]);
  });

  it("no hace consultas por pedido", async () => {
    await january(h);
    const spy = vi.spyOn(getDb(), "prepare");
    getOverview("2027-02-01");
    const few = spy.mock.calls.length;
    for (let i = 0; i < 10; i++) {
      await order(`more${i}`, 1_000);
      await refer(`more${i}`, h);
    }
    spy.mockClear();
    getOverview("2027-02-01");
    expect(spy.mock.calls.length).toBe(few);
  });
});

describe("ficha", () => {
  it("trae condiciones, links, meses, pendientes, reportes y lo pagado en el año", async () => {
    await january(h);
    await order("p1", 30_000, {}, { day: "2027-02-20" });
    await refer("p1", h);
    const body = await detail();
    expect(body).toEqual(getPartnerDetail(h, "2027-02-01"));
    expect(body.partner).toMatchObject({ id: h, name: HOME });
    expect(body.terms).toEqual(TERMS);
    expect(body.nextTerms).toBeNull();
    expect(body.links).toMatchObject({
      url: "https://makythedivaflowers.com/f/roslyn-heights-funeral-home",
      qrUrl: "https://makythedivaflowers.com/f/roslyn-heights-funeral-home/qr",
    });
    expect(body.links.snippetEn).toContain("Send flowers");
    expect(body.links.snippetEs).toContain("Enviar flores");
    expect(body.months.map((m: { month: string }) => m.month)).toEqual(["2027-01", "2027-02"]);
    expect(body.pending.map((o: { orderId: string }) => o.orderId)).toEqual(["p1"]);
    expect(body).toMatchObject({ statements: [], corrections: [], termsApplyFrom: "2027-03", paidThisYearCents: 0 });
    expect(body).not.toHaveProperty("hasReferredOrders");
    for (const secret of [BUYER.name, BUYER.phone, BUYER.email, BUYER.cardMessage]) {
      expect(JSON.stringify(body)).not.toContain(secret);
    }
  });

  it("dice qué pedidos compró la propia funeraria, hasta que la tienda lo confirme, y no lo guarda en el reporte", async () => {
    await call(detailPatch, "PATCH", { id: h }, { body: { phone: "(516) 999-8877" } });
    await january(h);
    await order("p1", 30_000, {}, { day: "2027-02-20" });
    await refer("p1", h);
    await order("ajeno", 30_000, { contact: { name: "Otra", phone: "5165550000" } });
    await refer("ajeno", h);
    // Only what a link claimed: the shop has not looked at it yet.
    getDb().prepare("UPDATE order_referrals SET actor = 'system' WHERE order_id IN ('o1', 'p1', 'ajeno')").run();
    expect((await detail()).buyerIsHome.sort()).toEqual(["o1", "p1"]);
    await refer("p1", h);
    expect((await detail()).buyerIsHome).toEqual(["o1"]);
    expect(JSON.stringify(closed())).not.toContain("buyerIsHome");
    await call(detailPatch, "PATCH", { id: h }, { body: { phone: "" } });
    expect((await detail()).buyerIsHome).toEqual([]);
  });

  it("una guardada sin convenio responde sin links ni meses", async () => {
    const plain = addFuneralHome({ name: "Sin Convenio", address: MINEOLA });
    expect(await detail(plain.id)).toMatchObject({
      partner: { id: plain.id, status: "none" }, links: null, months: [], pending: [], statements: [],
      corrections: [], termsApplyFrom: "2027-01", paidThisYearCents: 0, nextTerms: null,
    });
  });

  it("dice desde qué mes regirían condiciones nuevas, con la misma regla que las guarda", async () => {
    expect((await detail()).termsApplyFrom).toBe("2027-01");
    // An unpaid web cart is invisible in the panel, but it already counts as history.
    await order("cart", 10_000, { source: "web" });
    await refer("cart", h);
    expect((await detail()).termsApplyFrom).toBe("2027-02");
    await call(detailPatch, "PATCH", { id: h }, { body: { terms: { ...TERMS, basePct: 25 } } });
    expect((await detail()).nextTerms).toMatchObject({ month: "2027-02" });
  });

  it("404 para una que no existe", async () => {
    await expectError(call(detailGet, "GET", { id: "nada" }), 404, "not_found");
    await expectError(call(detailPatch, "PATCH", { id: "nada" }, { body: { notes: "x" } }), 404, "partner_not_found");
  });
});

describe("cambios y alta", () => {
  it("guarda notas, W-9, teléfono y condiciones", async () => {
    const res = await call(detailPatch, "PATCH", { id: h }, {
      body: { notes: "Llamar antes", w9Received: true, phone: "(516) 555-0300", terms: { ...TERMS, basePct: 25 } },
    });
    expect(res.status).toBe(200);
    expect((await res.json()).partner).toMatchObject({ notes: "Llamar antes", w9Received: true, phone: "5165550300" });
    expect(termsFor(h, "2027-01").basePct).toBe(25);
  });

  it("activa una guardada con su link y sus condiciones en una sola petición", async () => {
    const plain = addFuneralHome({ name: "Sin Convenio", address: MINEOLA });
    const res = await call(detailPatch, "PATCH", { id: plain.id }, {
      body: { status: "active", slug: "capilla", terms: { ...TERMS, basePct: 10 } },
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      partner: { status: "active", slug: "capilla", startedOn: "2027-01-01" },
      terms: { basePct: 10 },
      links: { url: "https://makythedivaflowers.com/f/capilla" },
    });
  });

  it("corrige nombre, dirección y teléfono sin mover el link, y el reporte ya cerrado sale con los datos nuevos", async () => {
    await january(h);
    const s = closed();
    const res = await call(detailPatch, "PATCH", { id: h }, {
      body: {
        name: "  Roslyn Memorial Chapel ", phone: "516-555-0311",
        address: { street1: " 80 Mineola Ave ", street2: " Suite 2 ", city: "Roslyn", state: "NY", zip: "11576", country: "US" },
      },
    });
    expect(res.status).toBe(200);
    expect((await res.json()).partner).toMatchObject({
      name: "Roslyn Memorial Chapel", phone: "5165550311", slug: "roslyn-heights-funeral-home",
      address: { street1: "80 Mineola Ave", street2: "Suite 2", city: "Roslyn", state: "NY", zip: "11576", country: "US" },
    });
    const doc = await (await call(documentGet, "GET", { sid: s.id })).text();
    expect(doc).toContain("Roslyn Memorial Chapel");
    expect(doc).toContain("80 Mineola Ave");
  });

  it("vaciar el teléfono lo quita", async () => {
    await call(detailPatch, "PATCH", { id: h }, { body: { phone: "5165550300" } });
    const res = await call(detailPatch, "PATCH", { id: h }, { body: { phone: "" } });
    expect((await res.json()).partner).not.toHaveProperty("phone");
  });

  it("una activa no se muda fuera de la zona; una en pausa sí, y no se reactiva hasta estar dentro", async () => {
    const address = { ...MINEOLA, zip: "99999" };
    await expectError(call(detailPatch, "PATCH", { id: h }, { body: { name: "Otra", address } }), 409, "address_not_in_zone");
    expect(getPartner(h)).toMatchObject({ name: HOME, address: { zip: "11577" } });
    await call(detailPatch, "PATCH", { id: h }, { body: { status: "paused" } });
    expect((await call(detailPatch, "PATCH", { id: h }, { body: { address } })).status).toBe(200);
    await expectError(call(detailPatch, "PATCH", { id: h }, { body: { status: "active" } }), 409, "zip_not_in_zone");
  });

  it.each([
    { name: "x" }, { name: "x".repeat(81) }, { address: { ...MINEOLA, street1: "1" } }, { address: { ...MINEOLA, city: " " } },
    { address: { ...MINEOLA, state: "New York" } }, { address: { ...MINEOLA, zip: "115" } }, { address: { city: "Roslyn" } },
  ])("los mismos límites que al crearla: 400 para %j", async (body) => {
    await expectError(call(detailPatch, "PATCH", { id: h }, { body }), 400, "invalid_body");
  });

  it("con fecha de inicio pasada, un pedido entre la firma y la activación lleva su porcentaje", async () => {
    at("2027-02-10T15:00:00.000Z");
    const plain = addFuneralHome({ name: "Capilla", address: MINEOLA });
    const res = await call(detailPatch, "PATCH", { id: plain.id }, {
      body: { status: "active", startedOn: "2027-01-03", terms: { ...TERMS, basePct: 10 } },
    });
    expect((await res.json()).partner.startedOn).toBe("2027-01-03");
    await sale(plain.id, "antes", 100_000, "2027-01-08T15:00:00.000Z");
    expect(openMonths(plain.id, "2027-02-10")[0]).toMatchObject({ month: "2027-01", commissionCents: 10_000 });
  });

  it("la fecha de inicio: futura 409, fija después, y no es una fecha 400", async () => {
    const plain = addFuneralHome({ name: "Capilla", address: MINEOLA });
    const send = (body: object, id = plain.id) => call(detailPatch, "PATCH", { id }, { body });
    await expectError(send({ status: "active", startedOn: "2027-01-02" }), 409, "start_future");
    await expectError(send({ status: "active", startedOn: "2027-02-30" }), 400, "invalid_body");
    await expectError(send({ status: "active", startedOn: "2026-12-01" }, h), 409, "start_locked");
  });

  it("si la activación falla no queda nada a medias", async () => {
    const far = addFuneralHome({ name: "Lejos", address: { ...MINEOLA, zip: "99999" } });
    await expectError(
      call(detailPatch, "PATCH", { id: far.id }, { body: { status: "active", slug: "lejos", notes: "n", terms: TERMS } }),
      409, "zip_not_in_zone",
    );
    expect(getPartner(far.id)).toMatchObject({ status: "none", slug: null, notes: null });
    expect(getDb().prepare("SELECT COUNT(*) AS n FROM funeral_home_terms WHERE home_id = ?").get(far.id)).toEqual({ n: 0 });
  });

  it("el link de una activada ya no cambia", async () => {
    await expectError(call(detailPatch, "PATCH", { id: h }, { body: { slug: "otro" } }), 409, "slug_locked");
  });

  it.each([
    { status: "none" },
    { terms: { ...TERMS, basePct: 31 } },
    { terms: { ...TERMS, topPct: 31 } },
    { terms: { ...TERMS, topPct: 10 } },
    { terms: { ...TERMS, basePct: 1.5 } },
    { terms: { ...TERMS, thresholdCents: 0 } },
    { terms: { ...TERMS, payDays: -1 } },
    { terms: { basePct: 20 } },
    { w9Received: "yes" },
  ])("400 para %j", async (body) => {
    await expectError(call(detailPatch, "PATCH", { id: h }, { body }), 400, "invalid_body");
    expect(termsFor(h, "2027-01")).toEqual(TERMS);
  });
});

describe("QR", () => {
  const slug = "roslyn-heights-funeral-home";
  const link = `https://makythedivaflowers.com/f/${slug}/qr`;

  it("PNG de al menos 1024 px, adjunto con el slug", async () => {
    const res = await call(qrGet, "GET", { id: h }, { query: "?format=png" });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("content-disposition")).toBe(`attachment; filename="qr-${slug}.png"`);
    const png = Buffer.from(await res.arrayBuffer());
    expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    expect(png.readUInt32BE(16)).toBeGreaterThanOrEqual(1024);
    expect(png.equals(await qrPng(link, 4, 2048))).toBe(true);
  });

  it("SVG", async () => {
    const res = await call(qrGet, "GET", { id: h }, { query: "?format=svg" });
    expect(res.headers.get("content-type")).toBe("image/svg+xml");
    expect(res.headers.get("content-disposition")).toBe(`attachment; filename="qr-${slug}.svg"`);
    const svg = await res.text();
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toBe(await qrSvg(link, 4));
  });

  it("400 formato raro, 404 inexistente, 409 sin slug", async () => {
    await expectError(call(qrGet, "GET", { id: h }, { query: "?format=gif" }), 400, "invalid_body");
    await expectError(call(qrGet, "GET", { id: "nada" }), 404, "not_found");
    const plain = addFuneralHome({ name: "Sin Convenio", address: MINEOLA });
    await expectError(call(qrGet, "GET", { id: plain.id }), 409, "slug_missing");
  });
});

describe("cerrar mes", () => {
  it("201 con el reporte, y otra vez already_closed", async () => {
    await january(h);
    const res = await close();
    expect(res.status).toBe(201);
    expect((await res.json()).statements).toMatchObject([{ number: "FC-1001", totalCents: 136_000, status: "open" }]);
    await expectError(close(), 409, "already_closed");
  });

  it("400 para un mes que no existe, 404 para otra funeraria", async () => {
    for (const month of ["2027-13", "2027-00", "2027-1", "enero"]) {
      await expectError(call(monthsPost, "POST", { id: h }, { body: { month, expectedTotalCents: 0 } }), 400, "invalid_body");
    }
    for (const body of [{ month: "2027-01" }, { month: "2027-01", expectedTotalCents: 1.5 }, { month: "2027-01", expectedTotalCents: "0" }]) {
      await expectError(call(monthsPost, "POST", { id: h }, { body }), 400, "invalid_body");
    }
    await expectError(call(monthsPost, "POST", { id: "nada" }, { body: { month: "2027-01", expectedTotalCents: 0 } }), 404, "not_found");
  });

  it("si el total ya no es el que se vio, month_changed y no escribe nada", async () => {
    await january(h);
    addAdjustment(h, { amountCents: 500, reason: "Llegó después" }, "maky");
    await expectError(close(h, 136_000), 409, "month_changed");
    expect(listStatements(h)).toEqual([]);
    expect(getDb().prepare("SELECT statement_id FROM commission_adjustments").all()).toEqual([{ statement_id: null }]);
    const res = await close(h, 136_500);
    expect(res.status).toBe(201);
    // The refusal took no number.
    expect((await res.json()).statements).toMatchObject([{ number: "FC-1001", totalCents: 136_500 }]);
  });
});

describe("ajustes", () => {
  const add = (body: Record<string, unknown>, id = h) =>
    call(adjustmentPost, "POST", { id }, { body: { id: crypto.randomUUID(), ...body } });
  const rows = () => getDb().prepare("SELECT id, home_id, amount_cents, reason FROM commission_adjustments").all();

  it("el mismo id repetido responde bien y no suma otra fila", async () => {
    const body = { id: crypto.randomUUID(), amountCents: 500, reason: "Bono" };
    expect((await add(body)).status).toBe(200);
    const again = await add({ ...body, reason: "  Bono " });
    expect(again.status).toBe(200);
    expect((await again.json()).months[0].adjustments).toHaveLength(1);
    expect(rows()).toEqual([{ id: body.id, home_id: h, amount_cents: 500, reason: "Bono" }]);
  });

  it("el mismo id con otro monto, motivo o funeraria se niega sin escribir", async () => {
    const body = { id: crypto.randomUUID(), amountCents: 500, reason: "Bono" };
    await add(body);
    await expectError(add({ ...body, amountCents: 600 }), 409, "adjustment_id_used");
    await expectError(add({ ...body, reason: "Otro motivo" }), 409, "adjustment_id_used");
    await expectError(add(body, other), 409, "adjustment_id_used");
    expect(rows()).toEqual([{ id: body.id, home_id: h, amount_cents: 500, reason: "Bono" }]);
  });

  it("dos a la vez con el mismo id dejan una fila", async () => {
    const body = { id: crypto.randomUUID(), amountCents: 500, reason: "Bono" };
    const both = await Promise.all([add(body), add(body)]);
    expect(both.map((r) => r.status)).toEqual([200, 200]);
    expect(rows()).toHaveLength(1);
  });

  it("exige un id con forma de uuid", async () => {
    for (const id of [undefined, "", "abc", 7]) {
      await expectError(add({ id, amountCents: 500, reason: "Bono" }), 400, "invalid_body");
    }
    expect(rows()).toEqual([]);
  });

  it("agrega y quita", async () => {
    const res = await add({ amountCents: -500, reason: "  Flores marchitas " });
    expect(res.status).toBe(200);
    const [a] = (await res.json()).months[0].adjustments;
    expect(a).toMatchObject({ amountCents: -500, reason: "Flores marchitas", kind: "manual" });
    expect(getDb().prepare("SELECT actor FROM commission_adjustments").get()).toEqual({ actor: "maky" });
    const gone = await call(adjustmentDelete, "DELETE", { id: h, adjId: a.id });
    expect((await gone.json()).months[0].adjustments).toEqual([]);
  });

  it("400, 404, y el de otra funeraria no se borra", async () => {
    for (const body of [{ amountCents: 0, reason: "cero" }, { amountCents: 1.5, reason: "medio" }, { amountCents: 10_000_001, reason: "de más" }, { amountCents: -10_000_001, reason: "de más" }, { amountCents: 1e300, reason: "enorme" }, { amountCents: 5, reason: "ab" }, { amountCents: 5, reason: " " }, { amountCents: 5, reason: "x".repeat(201) }, {}]) {
      await expectError(add(body), 400, "invalid_body");
    }
    await expectError(add({ amountCents: 5, reason: "nadie" }, "nada"), 404, "not_found");
    const theirs = addAdjustment(other, { amountCents: 100, reason: "Suyo" }, "maky");
    await expectError(call(adjustmentDelete, "DELETE", { id: h, adjId: theirs.id }), 404, "not_found");
    await expectError(call(adjustmentDelete, "DELETE", { id: h, adjId: "nada" }), 404, "not_found");
    expect(getDb().prepare("SELECT COUNT(*) AS n FROM commission_adjustments").get()).toEqual({ n: 1 });
  });
});

describe("tope de los ajustes", () => {
  it("acepta justo ±$100,000.00 y motivos de 3 letras", async () => {
    for (const amountCents of [10_000_000, -10_000_000]) {
      const res = await call(adjustmentPost, "POST", { id: h }, { body: { id: crypto.randomUUID(), amountCents, reason: "abc" } });
      expect(res.status).toBe(200);
    }
  });

  it("la lib también lo rechaza", () => {
    for (const amountCents of [10_000_001, -10_000_001]) {
      expect(() => addAdjustment(h, { amountCents, reason: "de más" }, "maky"))
        .toThrow(expect.objectContaining({ code: "adjustment_invalid" }));
    }
  });
});

describe("correcciones", () => {
  async function proposal() {
    await january(h);
    const s = closed();
    await refer("o3", null);
    return s;
  }
  const resolve = (body: unknown, id = h) => call(correctionPost, "POST", { id }, { body });

  it("acepta lo que la ficha mostraba", async () => {
    const s = await proposal();
    const [shown] = (await detail()).corrections;
    const res = await resolve({ statementId: s.id, action: "accept", expectedDiffCents: shown.diffCents, orders: shown.orders });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ corrections: [], months: [{ adjustments: [{ amountCents: -30_000, kind: "correction" }] }] });
  });

  it("409 correction_changed si cambió el monto o los pedidos", async () => {
    const s = await proposal();
    const orders = [{ orderId: "o3", nowCents: 0 }];
    await expectError(resolve({ statementId: s.id, action: "dismiss", expectedDiffCents: -1, orders }), 409, "correction_changed");
    await expectError(
      resolve({ statementId: s.id, action: "dismiss", expectedDiffCents: -30_000, orders: [{ orderId: "o2", nowCents: 0 }] }),
      409, "correction_changed",
    );
    expect((await detail()).corrections).toHaveLength(1);
  });

  it("400, y un reporte de otra funeraria es 404", async () => {
    const s = await proposal();
    const good = { statementId: s.id, action: "accept", expectedDiffCents: -30_000, orders: [{ orderId: "o3", nowCents: 0 }] };
    await expectError(resolve({ ...good, action: "maybe" }), 400, "invalid_body");
    await expectError(resolve({ ...good, orders: undefined }), 400, "invalid_body");
    await expectError(resolve(good, other), 404, "not_found");
    await expectError(resolve({ ...good, statementId: "nada" }), 404, "not_found");
    expect((await detail()).corrections).toHaveLength(1);
  });
});

describe("reportes", () => {
  const patch = (sid: string, body: unknown) => call(statementPatch, "PATCH", { sid }, { body });
  const pay = { action: "pay", paidOn: "2027-02-01", method: "zelle", reference: "A-1" };

  it("pagar, deshacer y anular devuelven la ficha de su funeraria", async () => {
    await january(h);
    const s = closed();
    const paid = await patch(s.id, pay);
    expect(paid.status).toBe(200);
    expect(await paid.json()).toMatchObject({
      partner: { id: h }, paidThisYearCents: 136_000,
      statements: [{ status: "paid", paidOn: "2027-02-01", paidMethod: "zelle", paidReference: "A-1" }],
    });
    await expectError(patch(s.id, pay), 409, "not_open");
    expect((await (await patch(s.id, { action: "unpay" })).json()).statements[0].status).toBe("open");
    expect((await (await patch(s.id, { action: "void" })).json()).statements[0].status).toBe("void");
  });

  it("400, 404 y paid_invalid", async () => {
    await january(h);
    const s = closed();
    for (const body of [{ ...pay, paidOn: "2027-02-30" }, { ...pay, paidOn: "hoy" }, { ...pay, method: "bitcoin" }, { action: "delete" }]) {
      await expectError(patch(s.id, body), 400, "invalid_body");
    }
    await expectError(patch("nada", pay), 404, "not_found");
    await expectError(patch(s.id, { ...pay, reference: "x".repeat(121) }), 409, "paid_invalid");
    await expectError(patch(s.id, { ...pay, paidOn: "2027-02-02" }), 409, "paid_future");
    await expectError(patch(s.id, { ...pay, paidOn: "2026-12-31" }), 409, "paid_early");
    expect(listStatements(h)[0].status).toBe("open");
  });
});

describe("documento", () => {
  const get = (sid: string, query = "") => call(documentGet, "GET", { sid }, { query });

  it("HTML privado, sin indexar y sin datos del comprador", async () => {
    await january(h);
    const s = closed();
    const res = await get(s.id, "?locale=es");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("x-robots-tag")).toContain("noindex");
    const html = await res.text();
    expect(html).toContain("Reporte de comisiones");
    expect(html).toContain("$1,360.00");
    for (const secret of [BUYER.name, BUYER.phone, BUYER.email, BUYER.cardMessage]) expect(html).not.toContain(secret);
    expect(await (await get(s.id)).text()).toContain("Commission report");
  });

  it("400 y 404", async () => {
    await january(h);
    await expectError(get(closed().id, "?locale=fr"), 400, "invalid_body");
    await expectError(get("nada"), 404, "not_found");
  });
});

describe("personas con acceso", () => {
  const ANA = { name: "  Ana Director ", phone: "+1 (516) 555-0199", locale: "es" };
  const add = (body: unknown, id = h) => call(peoplePost, "POST", { id }, { body });
  const remove = (personId: string, id = h) => call(personDelete, "DELETE", { id, personId });

  it("agrega y quita, y responde con la ficha", async () => {
    const res = await add(ANA);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.partner.id).toBe(h);
    expect(body.people).toEqual([
      { id: expect.any(String), name: "Ana Director", phone: "5165550199", locale: "es", createdAt: expect.any(String) },
    ]);
    const gone = await remove(body.people[0].id);
    expect(gone.status).toBe(200);
    expect((await gone.json()).people).toEqual([]);
  });

  it("404 lo que no existe y 409 cada regla", async () => {
    const person = (await (await add(ANA)).json()).people[0];
    const plain = addFuneralHome({ name: "Sin Convenio", address: { ...MINEOLA, street1: "1 Other St" } });
    await expectError(add(ANA, "nope"), 404, "partner_not_found");
    await expectError(add(ANA), 409, "person_exists");
    await expectError(add({ ...ANA, phone: "123" }), 409, "phone_invalid");
    await expectError(add(ANA, plain.id), 409, "no_agreement");
    await expectError(remove("nope"), 404, "person_not_found");
    await expectError(remove(person.id, other), 404, "person_not_found");
    await expectError(remove(person.id, "nope"), 404, "partner_not_found");
    expect((await detail()).people).toHaveLength(1);
  });

  it.each([
    ["sin nombre", { phone: "5165550199", locale: "en" }],
    ["nombre corto", { ...ANA, name: " A " }],
    ["nombre largo", { ...ANA, name: "a".repeat(81) }],
    ["teléfono largo", { ...ANA, phone: "1".repeat(21) }],
    ["sin teléfono", { name: "Ana", locale: "en" }],
    ["idioma", { ...ANA, locale: "fr" }],
  ])("400: %s", async (_case, body) => {
    await expectError(add(body), 400, "invalid_body");
  });
});

describe("referido de una orden", () => {
  const patch = (id: string, body: unknown) => call(referralPatch, "PATCH", { id }, { body });
  const read = async (id: string) => (await (await call(orderGet, "GET", { id })).json()).referral;

  it("marca como confirmada por defecto, quita y queda en el historial", async () => {
    await order("o1", 10_000);
    const res = await patch("o1", { homeId: h });
    expect(res.status).toBe(200);
    const referral = { homeId: h, homeName: HOME, via: "confirmed", buyerLooksLikeHome: false };
    expect(await res.json()).toEqual({ referral });
    expect(await read("o1")).toEqual(referral);
    expect(getReferral("o1")!.actor).toBe("maky");
    expect(await (await patch("o1", { homeId: null })).json()).toEqual({ referral: null });
    expect(await read("o1")).toBeNull();
    expect(await listOrderHistory("o1")).toHaveLength(2);
  });

  it("avisa cuando el teléfono del comprador es el de la funeraria", async () => {
    getDb().prepare("UPDATE funeral_homes SET phone = ? WHERE id = ?").run(BUYER.phone, h);
    await order("o1", 10_000);
    const body = await (await patch("o1", { homeId: h, via: "phone" })).json();
    expect(body.referral).toEqual({ homeId: h, homeName: HOME, via: "phone", buyerLooksLikeHome: true });
  });

  it("400, 404 y 409", async () => {
    await order("o1", 10_000);
    await order("ev", 10_000, { source: "event" });
    await expectError(patch("o1", {}), 400, "invalid_body");
    await expectError(patch("o1", { homeId: h, via: "web" }), 400, "invalid_body");
    await expectError(patch("nada", { homeId: h }), 404, "order_not_found");
    await expectError(patch("o1", { homeId: "fh_nada" }), 409, "partner_not_found");
    await expectError(patch("ev", { homeId: h }), 409, "event_order");
  });

  it("el detalle dice si está contada en un mes cerrado, si la marcó la tienda y a quién sugerir", async () => {
    const state = async (id: string) => (await (await call(orderGet, "GET", { id })).json()).referralState;
    await january(h);
    await order("sug", 10_000, {}, { address: getPartner(h)!.address });
    expect(await state("sug")).toEqual({ confirmedByShop: false, inStatement: false, suggestedHomeId: h, directorHomeId: null });
    await patch("sug", { homeId: null });
    expect(await state("sug")).toEqual({ confirmedByShop: true, inStatement: false, suggestedHomeId: null, directorHomeId: null });
    refer("o1", h);
    getDb().prepare("UPDATE order_referrals SET actor = 'system' WHERE order_id = 'o1'").run();
    expect(await state("o1")).toEqual({ confirmedByShop: false, inStatement: false, suggestedHomeId: null, directorHomeId: null });
    closed();
    expect((await state("o1")).inStatement).toBe(true);
  });

  it("si no se puede leer el referido, el detalle de la orden sale igual", async () => {
    await order("o1", 10_000);
    getDb().exec("ALTER TABLE order_referrals RENAME TO broken");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await call(orderGet, "GET", { id: "o1" });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ order: { id: "o1" }, referral: null });
    expect(JSON.parse(log.mock.calls[0][0] as string)).toMatchObject({ event: "referral_read_failed", orderId: "o1" });
  });
});
