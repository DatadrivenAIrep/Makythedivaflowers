// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { PRODUCTS } from "@/data/products";
import { cartSubtotalCents } from "@/lib/cart-helpers";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { addFuneralHome } from "@/lib/funeral-homes";
import { getPartner, setPartnerStatus } from "@/lib/funeral-partners";
import {
  RequestError, createRequest, getRequest, getRequestByCode, listRequests, payCutoff, priceRequest,
} from "@/lib/partner-requests";
import { applyPriceOverrides, getAllPriceOverrides, setPriceOverride } from "@/lib/product-prices";
import { CODE_PATTERN } from "@/lib/short-code";
import { computeDeliveryCentsForZip, computeOrderTotals } from "@/lib/totals";
import { requestInputSchema, type RequestInput } from "@/schemas/partner-request";
import type { CartLine } from "@/types/order";
import type { Partner } from "@/types/funeral-partner";
import { MINEOLA, ROSLYN } from "../helpers/funeral-sales";

/** January 5, 10:00 in New York. */
const NOW = new Date("2027-01-05T15:00:00.000Z");
const HOME_PHONE = "5165550110";
const KEY = "3b241101-e2bb-4255-8caf-4136c566a962";
const PEACE = { productId: "p-sym-b1-02", variantId: "grand", qty: 2 };
const HEART = { productId: "p-sym-beloved-heart", variantId: "standing", qty: 1 };

let home: Partner;
let other: Partner;

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.spyOn(console, "log").mockImplementation(() => {});
  runMigrations();
  home = activeHome("Funeraria Uno", ROSLYN);
  other = activeHome("Funeraria Dos", MINEOLA);
});
afterEach(() => {
  closeDb();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function activeHome(name: string, address: Partner["address"]): Partner {
  return setPartnerStatus(addFuneralHome({ name, phone: HOME_PHONE, address }).id, "active", "2027-01-01");
}

function raw(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    clientKey: KEY, lines: [PEACE, HEART], recipientName: "Rosa Ejemplo",
    address: { ...ROSLYN, placeName: "Funeraria Uno" }, date: "2027-01-08", time: "14:00",
    cardMessage: "Con cariño", payerName: "Pablo Ejemplo", payerPhone: "(516) 555-0120",
    payerLocale: "es", consent: true, ...over,
  };
}
const input = (over: Record<string, unknown> = {}): RequestInput => requestInputSchema.parse(raw(over));
const create = (over: Record<string, unknown> = {}, now = NOW, h = home) => createRequest(h, "person-1", input(over), now);
const newKey = () => crypto.randomUUID();
const count = (table: string) => (getDb().prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;

function codeOf(fn: () => unknown): string {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(RequestError);
    return (e as RequestError).code;
  }
  throw new Error("nothing was thrown");
}

describe("createRequest", () => {
  it("guarda la solicitud entera y se lee igual por id y por código", () => {
    const { request, created } = create();
    expect(created).toBe(true);
    expect(request).toMatchObject({
      homeId: home.id, personId: "person-1", state: "waiting", paidAt: null, createdAt: NOW.toISOString(),
      payer: { name: "Pablo Ejemplo", phone: "5165550120", locale: "es" },
      lines: [{ kind: "catalog", ...PEACE, addOnIds: [] }, { kind: "catalog", ...HEART, addOnIds: [] }],
      fulfillment: {
        method: "delivery", recipient: { name: "Rosa Ejemplo", phone: HOME_PHONE },
        address: { ...ROSLYN, placeName: "Funeraria Uno" },
        window: { date: "2027-01-08", slot: "midday", time: "14:00" }, cardMessage: "Con cariño",
      },
    });
    expect(request.code).toMatch(CODE_PATTERN);
    expect(request.orderId).toMatch(/^do_[0-9a-z]+_[0-9a-z]{6}$/);
    expect(getRequest(request.id, NOW)).toEqual(request);
    expect(getRequestByCode(request.code, NOW)).toEqual(request);
    expect(getRequest("nada", NOW)).toBeNull();
    expect(getRequestByCode("AbCdEfGh", NOW)).toBeNull();
    expect(getDb().prepare("SELECT consent_at, status, window_date, window_time FROM partner_requests").get())
      .toEqual({ consent_at: NOW.toISOString(), status: "waiting", window_date: "2027-01-08", window_time: "14:00" });
  });

  it("cobra lo mismo que la web, con el precio cambiado en el panel", () => {
    setPriceOverride(PEACE.productId, PEACE.variantId, 23_457);
    const lines: CartLine[] = [PEACE, HEART].map((l) => ({ kind: "catalog", addOnIds: [], ...l }));
    const catalog = applyPriceOverrides(PRODUCTS, getAllPriceOverrides());
    const web = computeOrderTotals(cartSubtotalCents(lines, catalog), computeDeliveryCentsForZip(ROSLYN.zip)!);
    const { request } = create();
    expect(request.totals).toEqual(web);
    expect(request.totals.subtotalCents).toBe(2 * 23_457 + 49_999);
    expect(request.titles).toEqual([
      { en: "Celestial Peace (Grand)", es: expect.stringContaining("(Grand"), qty: 2, cents: 46_914 },
      { en: "Beloved Heart", es: "Corazón Amado", qty: 1, cents: 49_999 },
    ]);
    expect(priceRequest([PEACE, HEART], ROSLYN.zip).totals).toEqual(web);
  });

  it("ignora los precios y extras que mande el navegador", () => {
    const clean = create().request;
    const { request } = create({
      clientKey: newKey(), total: 1, totals: { totalCents: 1 },
      lines: [{ ...PEACE, cents: 1, priceCents: 1, addOnIds: ["x"] }, { ...HEART, cents: 1 }],
    });
    expect(request.totals).toEqual(clean.totals);
    expect(request.lines).toEqual(clean.lines);
  });

  it("cambiar el precio después no mueve lo enviado", () => {
    const { request } = create();
    setPriceOverride(PEACE.productId, PEACE.variantId, 99_900);
    expect(getRequest(request.id, NOW)).toEqual(request);
  });

  it("no toca la tabla de órdenes, y cotizar no guarda nada", () => {
    priceRequest([PEACE], ROSLYN.zip);
    expect(count("partner_requests")).toBe(0);
    create();
    expect(count("orders")).toBe(0);
  });

  it("la misma clave da la misma solicitud, aunque algo haya cambiado entretanto", () => {
    const first = create();
    setPartnerStatus(home.id, "paused", "2027-01-05");
    const again = create({ recipientName: "Otro Nombre" }, new Date("2027-01-05T15:01:00.000Z"));
    expect(again).toEqual({ request: first.request, created: false });
    expect(count("partner_requests")).toBe(1);
  });

  it("la clave de otra funeraria no muestra nada", () => {
    create();
    expect(codeOf(() => create({}, NOW, other))).toBe("not_found");
    expect(count("partner_requests")).toBe(1);
  });

  it("solo una funeraria activa crea, aunque quien llama traiga datos viejos", () => {
    setPartnerStatus(home.id, "paused", "2027-01-05");
    expect(home.status).toBe("active");
    expect(codeOf(() => create())).toBe("not_active");
    setPartnerStatus(home.id, "ended", "2027-01-05");
    expect(codeOf(() => create({}, NOW, getPartner(home.id)!))).toBe("not_active");
    expect(count("partner_requests")).toBe(0);
  });

  it("rechaza lo que no se vende para condolencias", () => {
    const lines = (l: object) => () => create({ lines: [PEACE, { qty: 1, ...l }] });
    const outside = PRODUCTS.find((p) => p.category === "arrangements" && p.active && !p.quoteOnly)!;
    const quote = PRODUCTS.find((p) => p.quoteOnly)!;
    expect(codeOf(lines({ productId: outside.id, variantId: outside.variants[0].id }))).toBe("product_unavailable");
    expect(codeOf(lines({ productId: quote.id, variantId: quote.variants[0]?.id ?? "standard" }))).toBe("product_unavailable");
    expect(codeOf(lines({ productId: "no-existe", variantId: "standard" }))).toBe("product_unavailable");
    expect(codeOf(lines({ productId: HEART.productId, variantId: "no-existe" }))).toBe("product_unavailable");
  });

  it.each([{ quoteOnly: true }, { active: false }])("rechaza una pieza de condolencias con %j", (patch) => {
    const heart = PRODUCTS.find((p) => p.id === HEART.productId)!;
    const before = { ...heart };
    Object.assign(heart, patch);
    try {
      expect(codeOf(() => create())).toBe("product_unavailable");
    } finally {
      Object.assign(heart, { quoteOnly: undefined }, before);
    }
  });

  it("rechaza zona, hora y teléfono que no sirven", () => {
    expect(codeOf(() => create({ address: { ...ROSLYN, zip: "90210" } }))).toBe("zip_not_in_zone");
    expect(codeOf(() => create({ date: "2027-01-05", time: "09:59" }))).toBe("past_time");
    expect(codeOf(() => create({ date: "2027-01-05", time: "10:00" }))).toBe("past_time");
    expect(codeOf(() => create({ date: "2027-01-04", time: "23:00" }))).toBe("past_time");
    expect(codeOf(() => create({ payerPhone: "555-0120" }))).toBe("phone_invalid");
    expect(codeOf(() => create({ payerPhone: "+44 516 555 0120" }))).toBe("phone_invalid");
    expect(count("partner_requests")).toBe(0);
    expect(create({ date: "2027-01-05", time: "10:01" }).created).toBe(true);
  });

  it("treinta en 24 horas por funeraria", () => {
    for (let i = 0; i < 30; i++) create({ clientKey: newKey() });
    expect(codeOf(() => create())).toBe("too_many");
    expect(create({ clientKey: newKey() }, NOW, other).created).toBe(true);
    const nextDay = new Date(NOW.getTime() + 24 * 3_600_000);
    expect(codeOf(() => create({}, new Date(nextDay.getTime() - 1)))).toBe("too_many");
    expect(create({}, nextDay).created).toBe(true);
  });
});

describe("hora límite", () => {
  it.each([
    ["2027-01-08", "2027-01-08T19:00:00.000Z"],
    ["2027-07-08", "2027-07-08T18:00:00.000Z"],
    ["2027-03-13", "2027-03-13T19:00:00.000Z"],
    ["2027-03-14", "2027-03-14T18:00:00.000Z"],
    ["2027-11-06", "2027-11-06T18:00:00.000Z"],
    ["2027-11-07", "2027-11-07T19:00:00.000Z"],
  ])("el %s a las 14:00 de Nueva York", (date, iso) => {
    const { request } = create({ date });
    const cutoff = new Date(iso).getTime();
    expect(payCutoff(request).toISOString()).toBe(iso);
    expect(getRequest(request.id, new Date(cutoff - 60_000))?.state).toBe("waiting");
    expect(getRequest(request.id, new Date(cutoff + 60_000))?.state).toBe("expired");
    expect(getDb().prepare("SELECT status FROM partner_requests").get()).toEqual({ status: "waiting" });
  });

  it("acierta en las horas pegadas al cambio y da un instante válido en la que no existe", () => {
    const at = (date: string, time: string) => payCutoff(create({ clientKey: newKey(), date, time }).request).toISOString();
    expect(at("2027-03-14", "01:59")).toBe("2027-03-14T06:59:00.000Z");
    expect(at("2027-03-14", "02:30")).toBe("2027-03-14T07:30:00.000Z");
    expect(at("2027-03-14", "03:00")).toBe("2027-03-14T07:00:00.000Z");
    expect(at("2027-11-07", "00:30")).toBe("2027-11-07T04:30:00.000Z");
    expect(at("2027-11-07", "02:00")).toBe("2027-11-07T07:00:00.000Z");
  });

  it("pagada o cancelada no vence", () => {
    const { request } = create();
    const later = new Date("2027-01-09T15:00:00.000Z");
    const set = getDb().prepare("UPDATE partner_requests SET status = ?, paid_at = ?");
    set.run("paid", "2027-01-06T15:00:00.000Z");
    expect(getRequest(request.id, later)).toMatchObject({ state: "paid", paidAt: "2027-01-06T15:00:00.000Z" });
    set.run("canceled", null);
    expect(getRequest(request.id, later)?.state).toBe("canceled");
  });
});

describe("listRequests", () => {
  it("todas las que esperan, y las demás de los últimos 30 días, solo de esa funeraria", () => {
    const old = new Date(NOW.getTime() - 31 * 86_400_000);
    const waitingOld = create({ clientKey: newKey(), date: "2027-02-20" }, old).request;
    create({ clientKey: newKey(), date: "2026-12-10" }, old);
    const canceledOld = create({ clientKey: newKey(), date: "2027-02-20" }, old).request;
    const canceled = create({ clientKey: newKey() }).request;
    getDb().prepare("UPDATE partner_requests SET status = 'canceled' WHERE id IN (?, ?)").run(canceledOld.id, canceled.id);
    const expired = create({ clientKey: newKey(), date: "2027-01-05", time: "11:00" }, new Date(NOW.getTime() + 1000)).request;
    create({ clientKey: newKey() }, NOW, other);
    const list = listRequests(home.id, new Date("2027-01-05T17:00:00.000Z"));
    expect(list.map((r) => [r.id, r.state])).toEqual([
      [expired.id, "expired"], [canceled.id, "canceled"], [waitingOld.id, "waiting"],
    ]);
  });
});

describe("requestInputSchema", () => {
  const ok = (over: Record<string, unknown>) => requestInputSchema.safeParse(raw(over)).success;
  it("acepta lo normal y rechaza lo mal hecho", () => {
    expect(ok({})).toBe(true);
    expect(ok({ cardMessage: undefined })).toBe(true);
    expect(ok({ cardMessage: "a".repeat(500) })).toBe(true);
    const bad: Record<string, unknown>[] = [
      { consent: undefined }, { consent: false }, { clientKey: "abc" }, { lines: [] },
      { lines: Array(11).fill(HEART) }, { lines: [{ ...HEART, qty: 0 }] }, { lines: [{ ...HEART, qty: 21 }] },
      { lines: [{ ...HEART, qty: 1.5 }] }, { recipientName: " a " }, { recipientName: "a".repeat(81) },
      { payerName: "" }, { payerLocale: "fr" }, { cardMessage: "a".repeat(501) },
      { date: "2027-02-30" }, { date: "8/1/2027" }, { time: "24:00" }, { time: "9:00" },
      { address: { ...ROSLYN, street1: "" } }, { address: { ...ROSLYN, placeName: "a".repeat(81) } },
    ];
    for (const over of bad) expect([over, ok(over)]).toEqual([over, false]);
  });
});
