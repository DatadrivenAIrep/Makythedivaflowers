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
vi.mock("@/lib/partner-portal-view", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/partner-portal-view")>();
  return { ...actual, portalStatements: vi.fn(actual.portalStatements) };
});

import { signSession, SESSION_COOKIE } from "@/lib/admin-auth";
import { signCustomerSession, CUSTOMER_SESSION_COOKIE } from "@/lib/customer-auth";
import { addAdjustment, closeMonth, voidStatement } from "@/lib/commission-statements";
import { openMonths } from "@/lib/commission-ledger";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { getPartner, setPartnerStatus } from "@/lib/funeral-partners";
import { PARTNER_SESSION_COOKIE, signPartnerSession } from "@/lib/partner-auth";
import { safePartnerNext } from "@/lib/partner-next";
import { addPerson, removePerson } from "@/lib/partner-people";
import { withPortal } from "@/lib/partner-portal-http";
import { portalOrders, portalStatements, portalSummary } from "@/lib/partner-portal-view";
import { GET as summaryGet } from "@/app/api/partners/[slug]/summary/route";
import { GET as ordersGet } from "@/app/api/partners/[slug]/orders/route";
import { GET as statementsGet } from "@/app/api/partners/[slug]/statements/route";
import { GET as documentGet } from "@/app/api/partners/[slug]/statements/[sid]/document/route";
import { GET as qrGet } from "@/app/api/partners/[slug]/qr/route";
import { GET as panelQrGet } from "@/app/api/admin/funeral-homes/[id]/qr/route";
import { BUYER, MINEOLA, at, buyerNamed, order, partner, refer, sale } from "../helpers/funeral-sales";
import type { Partner } from "@/types/funeral-partner";

const ORDER_FILE = path.join(os.tmpdir(), `diva-test-api-portal-${process.pid}.json`);
const A = "roslyn-heights-funeral-home";
const B = "otra-funeraria";
const PHONE_A = "5165550101";
const PHONE_B = "5165550102";
const NOTES = "NOTAS-DE-LA-CASA";

let h: string;
let other: string;
let personA: string;

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("ORDER_STORAGE_FILE", ORDER_FILE);
  vi.stubEnv("INTAKE_SESSION_SECRET", "test-secret-test-secret-test-secret");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://makythedivaflowers.com");
  vi.useFakeTimers({ toFake: ["Date"] });
  at("2027-01-01T15:00:00.000Z");
  runMigrations();
  h = partner("Roslyn Heights Funeral Home");
  other = partner("Otra Funeraria", MINEOLA);
  getDb().prepare("UPDATE funeral_homes SET notes = ?").run(NOTES);
  personA = addPerson(h, { name: "Directora A", phone: PHONE_A, locale: "en" }).id;
  addPerson(other, { name: "Director B", phone: PHONE_B, locale: "es" });
});
afterEach(() => {
  closeDb();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  fs.rmSync(ORDER_FILE, { force: true });
});

type Params = Record<string, string>;
type Handler = (req: Request, ctx: { params: Promise<never> }) => Promise<Response>;

const session = (phone: string) => `${PARTNER_SESSION_COOKIE}=${signPartnerSession(phone)}`;

async function call(handler: unknown, params: Params, query = "", cookie: string | null = session(PHONE_A)) {
  const req = new Request(`http://localhost/x${query}`, { headers: cookie ? { cookie } : {} });
  const res = await (handler as Handler)(req, { params: Promise.resolve(params) as Promise<never> });
  // Every answer of the portal, errors included.
  expect(res.headers.get("cache-control")).toBe("private, no-store");
  return res;
}

async function expectError(res: Promise<Response>, status: number, error: string) {
  const r = await res;
  expect(r.status).toBe(status);
  expect(await r.json()).toEqual({ error });
}

const ROUTES: [string, unknown][] = [
  ["summary", summaryGet], ["orders", ordersGet], ["statements", statementsGet],
  ["statements/[sid]/document", documentGet], ["qr", qrGet],
];

const home = () => getPartner(h) as Partner;

/** One January sale and one adjustment, closed. */
async function report(homeId: string, orderId: string) {
  at("2027-01-05T15:00:00.000Z");
  await sale(homeId, orderId, 100_000, "2027-01-10T15:00:00.000Z", "Familia Reporte");
  addAdjustment(homeId, { amountCents: 500, reason: "Acuerdo de enero" }, "maky");
  at("2027-02-01T15:00:00.000Z");
  const shown = openMonths(homeId, "2027-02-01").find((m) => m.month === "2027-01")!.totalCents;
  return closeMonth(homeId, "2027-01", "2027-02-01", "maky", shown);
}

describe.each(ROUTES)("%s: la puerta", (_name, handler) => {
  const params = (slug: string) => ({ slug, sid: "s" });

  it("401 sin sesión, y con la del panel o la de un cliente", async () => {
    const cookies = [
      null,
      `${SESSION_COOKIE}=${signSession()}`,
      `${CUSTOMER_SESSION_COOKIE}=${signCustomerSession("cus_1")}`,
      `${PARTNER_SESSION_COOKIE}=${signSession()}`,
      `${PARTNER_SESSION_COOKIE}=${signCustomerSession("cus_1")}`,
    ];
    for (const cookie of cookies) await expectError(call(handler, params(A), "", cookie), 401, "signed_out");
  });

  it("una funeraria ajena y una que no existe responden el mismo 404", async () => {
    for (const slug of [B, "no-existe"]) await expectError(call(handler, params(slug)), 404, "not_found");
  });

  it("quitar a la persona entre dos llamadas cierra la segunda", async () => {
    const cookie = session(PHONE_A);
    expect((await call(handler, params(A), "", cookie)).status).not.toBe(401);
    at("2027-01-01T16:00:00.000Z");
    removePerson(h, personA);
    await expectError(call(handler, params(A), "", cookie), 401, "signed_out");
  });
});

describe("datos", () => {
  beforeEach(async () => {
    await report(h, "ord_secreto-1");
    await order("ord_secreto-2", 10_000, {}, { recipient: "Familia Pendiente", day: "2027-02-20" });
    await refer("ord_secreto-2", h);
  });

  it("cada ruta devuelve lo de la vista, y nada de la ficha ni del comprador", async () => {
    const answers = [
      [summaryGet, portalSummary(home(), "2027-02-01", PHONE_A)],
      [ordersGet, portalOrders(home(), "2027-02-01", {})],
      [statementsGet, { statements: portalStatements(home()) }],
    ] as const;
    for (const [handler, expected] of answers) {
      const res = await call(handler, { slug: A });
      expect(res.status).toBe(200);
      const text = await res.text();
      expect(JSON.parse(text)).toEqual(JSON.parse(JSON.stringify(expected)));
      for (const secret of [NOTES, h, "ord_secreto", "w9", BUYER.phone, BUYER.email]) expect(text).not.toContain(secret);
      expect(buyerNamed(text)).toBe(false);
    }
  });

  it("los pedidos se filtran por mes y estado", async () => {
    const names = async (query: string) =>
      (await (await call(ordersGet, { slug: A }, query)).json()).orders.map((o: { recipientName: string }) => o.recipientName);
    expect(await names("?month=2027-01")).toEqual(["Familia Reporte"]);
    expect(await names("?status=scheduled")).toEqual(["Familia Pendiente"]);
    expect(await names("?status=delivered&month=2027-02")).toEqual([]);
    expect(await names("?status=void")).toEqual([]);
    await order("ord_secreto-3", 10_000, { status: "canceled" }, { recipient: "Familia Cancelada", day: "2027-02-21" });
    await refer("ord_secreto-3", h);
    expect(await names("?status=void")).toEqual(["Familia Cancelada"]);
  });

  it.each([
    "month=2027-13", "month=2027-00", "month=2027-1", "month=enero", "month=", "month=2027-01-05",
    "status=canceled", "status=pending", "status=", "status=Delivered",
  ])("400 con %s", async (query) => {
    await expectError(call(ordersGet, { slug: A }, `?${query}`), 400, "invalid_body");
  });

  const failure = () => Object.assign(new Error(`falló para ${BUYER.name} ${PHONE_A}`), { code: "ERR_SQLITE_ERROR" });
  const failingRoute = (req: Request, { params }: { params: Promise<Params> }) =>
    params.then(({ slug }) => withPortal(req, slug, () => Promise.reject(failure())));

  it.each([
    ["que falla de inmediato", statementsGet, () => {
      vi.mocked(portalStatements).mockImplementationOnce(() => { throw failure(); });
    }],
    ["que rechaza su promesa", failingRoute, () => {}],
  ])("una ruta %s es un 500 sin caché, con su dirección y código en el registro y sin datos personales", async (_name, handler, arrange) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    arrange();
    await expectError(call(handler, { slug: A }), 500, "server_error");
    expect(log).toHaveBeenCalledTimes(1);
    const logged = log.mock.calls[0].map(String).join(" ");
    expect(logged).toContain("[partner-portal] /x: Error ERR_SQLITE_ERROR");
    expect(logged).not.toContain(PHONE_A);
    expect(buyerNamed(logged)).toBe(false);
    log.mockRestore();
  });
});

describe("documento", () => {
  const doc = (sid: string, query = "") => call(documentGet, { slug: A, sid }, query);

  it("abre en los dos idiomas, también anulado, sin el orderId", async () => {
    const { id, number } = await report(h, "ord_secreto-1");
    for (const voided of [false, true]) {
      if (voided) voidStatement(id);
      for (const [query, title] of [["", "Commission report"], ["?locale=en", "Commission report"], ["?locale=es", "Reporte de comisiones"]]) {
        const res = await doc(id, query);
        expect(res.status).toBe(200);
        expect(res.headers.get("content-type")).toBe("text/html; charset=utf-8");
        expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
        const html = await res.text();
        for (const shown of [title, number, "Familia Reporte", "Acuerdo de enero"]) expect(html).toContain(shown);
        for (const secret of ["ord_", "secreto", NOTES, BUYER.phone, BUYER.email]) expect(html).not.toContain(secret);
        expect(buyerNamed(html)).toBe(false);
      }
    }
  });

  it("el reporte de otra funeraria da 404, igual que uno inventado", async () => {
    const theirs = await report(other, "b1");
    await expectError(doc(theirs.id), 404, "not_found");
    await expectError(doc("inventado"), 404, "not_found");
  });

  it("sin sesión, el navegador va al acceso en su idioma y vuelve a los reportes; lo demás recibe el 401", async () => {
    const { id } = await report(h, "o1");
    const visit = async (query: string, accept: string, slug = A) => {
      const req = new Request(`http://localhost/x${query}`, { headers: { accept } });
      const res = await documentGet(req, { params: Promise.resolve({ slug, sid: id }) });
      expect(res.headers.get("cache-control")).toBe("private, no-store");
      return res;
    };
    const browser = "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8";
    for (const [query, locale] of [["", "en"], ["?locale=en", "en"], ["?locale=es", "es"], ["?locale=//x.test", "en"]]) {
      const res = await visit(query, browser);
      expect(res.status).toBe(303);
      const to = res.headers.get("location")!;
      expect(to).toBe(`/${locale}/partners?next=${encodeURIComponent(`/${locale}/partners/${A}/reports`)}`);
      expect(safePartnerNext(new URL(to, "http://x.test").searchParams.get("next"))).not.toBeNull();
    }
    // Nothing typed as the home gets past the sign-in's own address.
    expect((await visit("", browser, "/x.test?a=b&next=c")).headers.get("location")).toMatch(/^\/en\/partners\?next=[^&]*$/);
    for (const accept of ["*/*", "application/json"]) await expectError(visit("", accept), 401, "signed_out");
  });

  it("400 con un idioma raro", async () => {
    const { id } = await report(h, "o1");
    for (const query of ["?locale=fr", "?locale="]) await expectError(doc(id, query), 400, "invalid_body");
  });
});

describe("QR", () => {
  const panel = async (query: string) =>
    panelQrGet(new Request(`http://localhost/x${query}`, { headers: { cookie: `${SESSION_COOKIE}=${signSession()}` } }), {
      params: Promise.resolve({ id: h }),
    });

  it.each([["", "png", "image/png"], ["?format=png", "png", "image/png"], ["?format=svg", "svg", "image/svg+xml"]])(
    "los mismos bytes y cabeceras que en el panel (%s)",
    async (query, ext, type) => {
      const mine = await call(qrGet, { slug: A }, query);
      const theirs = await panel(query);
      expect(mine.status).toBe(200);
      expect(Object.fromEntries(theirs.headers)).toEqual({
        "content-type": type,
        "content-disposition": `attachment; filename="qr-${A}.${ext}"`,
        "cache-control": "private, no-store",
        "x-content-type-options": "nosniff",
      });
      expect(Object.fromEntries(mine.headers)).toEqual(Object.fromEntries(theirs.headers));
      expect(Buffer.from(await mine.arrayBuffer()).equals(Buffer.from(await theirs.arrayBuffer()))).toBe(true);
    },
  );

  it("sigue disponible con el convenio pausado o terminado", async () => {
    for (const status of ["paused", "ended"] as const) {
      setPartnerStatus(h, status, "2027-01-01");
      expect((await call(qrGet, { slug: A })).status).toBe(200);
    }
  });

  it("400 con un formato raro", async () => {
    for (const query of ["?format=gif", "?format="]) {
      await expectError(call(qrGet, { slug: A }, query), 400, "invalid_body");
    }
  });
});
