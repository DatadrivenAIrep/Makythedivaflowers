// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { saveOrder } from "@/lib/order-storage";
import { listOrderHistory } from "@/lib/order-history";
import { addFuneralHome } from "@/lib/funeral-homes";
import { getPartner, setPartnerStatus, updatePartner } from "@/lib/funeral-partners";
import { encodeReferral } from "@/lib/referral-cookie";
import {
  ReferralError, attributeDirectorOrder, buyerLooksLikeHome, claimReferralFromCookie, getReferral, ordersBoughtByHome,
  possibleReferrals, referralState, setReferral,
} from "@/lib/referral-storage";
import { addPerson, removePerson } from "@/lib/partner-people";
import { sentRequest } from "../helpers/partner-request";
import type { Order } from "@/types/order";
import type { Address } from "@/types/address";

const ORDER_FILE = "/tmp/diva-test-referral-storage-" + process.pid + ".json";
const ROSLYN: Address = { street1: "75 Mineola Ave", city: "Roslyn Heights", state: "NY", zip: "11577", country: "US" };
const MINEOLA: Address = { street1: "200 Willis Ave", city: "Mineola", state: "NY", zip: "11501", country: "US" };
const HOUSE: Address = { street1: "9 Party Ln", city: "Roslyn", state: "NY", zip: "11576", country: "US" };
const NAME = "Roslyn Heights Funeral Home";
const NOW = new Date("2027-01-20T15:00:00Z");

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("ORDER_STORAGE_FILE", ORDER_FILE);
  runMigrations();
});
afterEach(() => {
  closeDb();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  fs.rmSync(ORDER_FILE, { force: true });
});

function partner(name = NAME, address = ROSLYN, startedOn = "2027-01-10") {
  const home = addFuneralHome({ name, address, phone: "(516) 555-0300" });
  return setPartnerStatus(home.id, "active", startedOn);
}

async function order(id: string, over: Partial<Order> = {}, address: Address = ROSLYN): Promise<Order> {
  const o: Order = {
    id, source: "phone", locale: "es",
    lines: [{ kind: "custom", title: "Corona", priceCents: 25000, qty: 1 }],
    fulfillment: { method: "delivery", recipient: { name: "Familia Pérez", phone: "" }, address, window: { date: "2027-01-16", slot: "morning" } },
    contact: { name: "Ana", phone: "5165550100" },
    totals: { subtotalCents: 25000, deliveryCents: 0, discountCents: 0, tipCents: 0, taxCents: 0, totalCents: 25000 },
    status: "pending", paymentStatus: "paid",
    createdAt: "2027-01-15T12:00:00.000Z", updatedAt: "2027-01-15T12:00:00.000Z",
    ...over,
  };
  await saveOrder(o);
  return o;
}

const cookie = (slug: string, via: "web" | "qr" = "web") => `diva_ref=${encodeReferral(slug, via, NOW)}`;

async function expectCode(promise: Promise<unknown>, code: string) {
  const caught = await promise.then(() => null, (e: unknown) => e);
  expect(caught).toBeInstanceOf(ReferralError);
  expect((caught as ReferralError).code).toBe(code);
}

const assign = (orderId: string, homeId: string | null) => setReferral({ orderId, homeId, via: "phone", actor: "maky" });

describe("cookie", () => {
  it("atribuye por cookie en una sola fila: el mismo link la conserva, otro link gana", async () => {
    const a = partner();
    const b = partner("Otra", MINEOLA);
    await order("o1", { source: "web" });
    expect(getReferral("o1")).toBeNull();
    claimReferralFromCookie("o1", cookie(a.slug!, "qr"), NOW);
    const first = getReferral("o1");
    expect(first).toEqual({ homeId: a.id, homeName: NAME, via: "qr", actor: "system", at: NOW.toISOString() });
    claimReferralFromCookie("o1", cookie(a.slug!), new Date(NOW.getTime() + 60_000));
    expect(getReferral("o1")).toEqual(first);
    const later = new Date(NOW.getTime() + 120_000);
    claimReferralFromCookie("o1", cookie(b.slug!), later);
    expect(getReferral("o1")).toEqual({ homeId: b.id, homeName: "Otra", via: "web", actor: "system", at: later.toISOString() });
    expect(await listOrderHistory("o1")).toEqual([]);
  });

  it("no atribuye si la funeraria está pausada, terminada o no existe", () => {
    const paused = partner();
    const ended = partner("Otra", MINEOLA);
    setPartnerStatus(paused.id, "paused", "2027-01-18");
    setPartnerStatus(ended.id, "ended", "2027-01-18");
    for (const slug of [paused.slug!, ended.slug!, "nadie"]) claimReferralFromCookie("o1", cookie(slug), NOW);
    claimReferralFromCookie("o1", null, NOW);
    claimReferralFromCookie("o1", "diva_ref=%E0%A4%A; ;=", NOW);
    expect(getReferral("o1")).toBeNull();
  });

  it("con la tabla rota no lanza y registra referral_claim_failed", () => {
    const a = partner();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    getDb().exec("DROP TABLE order_referrals");
    expect(() => claimReferralFromCookie("o1", cookie(a.slug!), NOW)).not.toThrow();
    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.parse(log.mock.calls[0][0] as string)).toMatchObject({ event: "referral_claim_failed", orderId: "o1" });
  });
});

describe("pedido armado por el director", () => {
  it("atribuye una sola vez, sin contar como confirmado por la tienda", async () => {
    const a = partner();
    const b = partner("Otra", MINEOLA);
    await order("o1", { source: "funeral-home" });
    expect(attributeDirectorOrder("o1", a.id, NOW)).toBe(true);
    const first = getReferral("o1");
    expect(first).toEqual({ homeId: a.id, homeName: NAME, via: "director", actor: "director", at: NOW.toISOString() });
    expect(referralState("o1").confirmedByShop).toBe(false);
    attributeDirectorOrder("o1", b.id, new Date(NOW.getTime() + 60_000));
    claimReferralFromCookie("o1", cookie(b.slug!), NOW);
    expect(getReferral("o1")).toEqual(first);
    await assign("o1", a.id);
    expect(getReferral("o1")).toMatchObject({ via: "director", actor: "maky" });
    expect(referralState("o1").confirmedByShop).toBe(true);
  });

  it("no pisa el «No» de Maky, y vale con el convenio terminado", async () => {
    const a = partner();
    await order("o1");
    await order("o2");
    await assign("o1", null);
    setPartnerStatus(a.id, "ended", "2027-01-18");
    attributeDirectorOrder("o1", a.id, NOW);
    attributeDirectorOrder("o2", a.id, NOW);
    expect(getReferral("o1")).toMatchObject({ homeId: null, actor: "maky" });
    expect(getReferral("o2")).toMatchObject({ homeId: a.id, actor: "director" });
  });

  it("terminado el convenio antes de pagar, Maky puede volver a ponerla; a otra terminada, no", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-05T15:00:00.000Z") });
    try {
      const { homeId, orderId } = sentRequest();
      const other = partner("Otra", MINEOLA, "2027-01-01");
      for (const id of [homeId, other.id]) setPartnerStatus(id, "ended", "2027-01-05");
      vi.setSystemTime(new Date("2027-01-07T15:00:00.000Z"));
      await order(orderId, { source: "funeral-home", createdAt: "2027-01-07T15:00:00.000Z" });
      await order("o2", { createdAt: "2027-01-07T15:00:00.000Z" });
      attributeDirectorOrder(orderId, homeId);
      expect(await assign(orderId, homeId)).toMatchObject({ homeId, via: "director", actor: "maky" });
      await assign(orderId, null);
      expect(await assign(orderId, homeId)).toMatchObject({ homeId, actor: "maky" });
      await expectCode(assign(orderId, other.id), "out_of_dates");
      await expectCode(assign("o2", homeId), "out_of_dates");
    } finally {
      vi.useRealTimers();
    }
  });

  it("con la tabla rota no lanza y lo registra", () => {
    const a = partner();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    getDb().exec("DROP TABLE order_referrals");
    expect(attributeDirectorOrder("o1", a.id, NOW)).toBe(false);
    expect(JSON.parse(log.mock.calls[0][0] as string)).toMatchObject({ event: "referral_director_failed", orderId: "o1" });
  });

  it("cuenta entre los que pudo comprar la propia funeraria", async () => {
    const a = partner();
    await order("o1", { contact: { phone: "5165550300" } });
    attributeDirectorOrder("o1", a.id, NOW);
    expect(ordersBoughtByHome(a)).toEqual(["o1"]);
  });
});

describe("corrección a mano", () => {
  it("rechaza pedido o funeraria que no existen o nunca tuvieron convenio", async () => {
    const a = partner();
    const never = addFuneralHome({ name: "Sin convenio", address: MINEOLA });
    await order("o1");
    await expectCode(assign("nada", a.id), "order_not_found");
    await expectCode(assign("nada", null), "order_not_found");
    await expectCode(assign("o1", "fh_nada"), "partner_not_found");
    await expectCode(assign("o1", never.id), "partner_not_found");
    expect(getReferral("o1")).toBeNull();
  });

  it("rechaza evento y cuenta por cobrar, pero deja quitar la funeraria", async () => {
    const a = partner();
    await order("ev", { source: "event" });
    await order("acct", { houseAccountId: "ha_1" });
    await order("acct2", { paymentMethod: "house-account", paymentStatus: "pending" });
    await expectCode(assign("ev", a.id), "event_order");
    await expectCode(assign("acct", a.id), "house_account");
    await expectCode(assign("acct2", a.id), "house_account");
    expect(await assign("acct", null)).toMatchObject({ homeId: null, homeName: null, via: null, actor: "maky" });
  });

  it("rechaza un pedido creado fuera del convenio", async () => {
    const a = partner();
    // 10 de enero 04:30 UTC todavía es 9 de enero en Nueva York.
    await order("before", { createdAt: "2027-01-10T04:30:00.000Z" });
    await order("first_day", { createdAt: "2027-01-10T05:30:00.000Z" });
    // 1 de febrero 04:30 UTC todavía es 31 de enero en Nueva York.
    await order("last_day", { createdAt: "2027-02-01T04:30:00.000Z" });
    await order("after", { createdAt: "2027-02-01T05:30:00.000Z" });
    setPartnerStatus(a.id, "ended", "2027-01-31");
    await expectCode(assign("before", a.id), "out_of_dates");
    await expectCode(assign("after", a.id), "out_of_dates");
    expect((await assign("first_day", a.id)).homeId).toBe(a.id);
    expect((await assign("last_day", a.id)).homeId).toBe(a.id);
  });

  it("una pausada se puede asignar a mano", async () => {
    const a = partner();
    await order("o1");
    setPartnerStatus(a.id, "paused", "2027-01-18");
    expect(await assign("o1", a.id)).toMatchObject({ homeId: a.id, homeName: NAME, via: "phone", actor: "maky" });
  });

  it("confirmar la funeraria que ya tiene la marca como del personal: conserva la vía, sin historial", async () => {
    const a = partner();
    const b = partner("Otra Funeraria", MINEOLA);
    await order("o1", { source: "web" });
    claimReferralFromCookie("o1", cookie(a.slug!, "qr"), NOW);
    const confirmed = await setReferral({ orderId: "o1", homeId: a.id, via: "confirmed", actor: "maky" });
    expect(confirmed).toMatchObject({ homeId: a.id, via: "qr", actor: "maky" });
    expect(confirmed.at).not.toBe(NOW.toISOString());
    expect(await listOrderHistory("o1")).toEqual([]);
    // A later link must not replace what staff confirmed.
    claimReferralFromCookie("o1", cookie(b.slug!), NOW);
    expect(getReferral("o1")).toEqual(confirmed);
  });

  it("corregir a mano gana y queda en el historial", async () => {
    const a = partner();
    await order("o1", { source: "web" });
    claimReferralFromCookie("o1", cookie(a.slug!), NOW);
    await assign("o1", null);
    await assign("o1", null);
    claimReferralFromCookie("o1", cookie(a.slug!), NOW);
    expect(getReferral("o1")).toMatchObject({ homeId: null, via: null, actor: "maky" });
    const history = await listOrderHistory("o1");
    expect(history.map((h) => [h.kind, h.actor, h.summary])).toEqual([
      ["referral", "maky", `Referido: ${NAME} → sin funeraria`],
    ]);
    await assign("o1", a.id);
    const at = getReferral("o1")!.at;
    await assign("o1", a.id);
    expect(getReferral("o1")!.at).toBe(at);
    expect((await listOrderHistory("o1")).map((h) => h.summary)).toEqual([
      `Referido: ${NAME} → sin funeraria`,
      `Referido: sin funeraria → ${NAME}`,
    ]);
  });
});

describe("posibles referidos", () => {
  it("sugiere pedidos a la dirección de una asociada activa y deja de sugerir tras un No", async () => {
    const a = partner();
    const older = await order("older", { createdAt: "2027-01-11T12:00:00.000Z" }, { ...ROSLYN, street1: "75 MINEOLA AVE." });
    const newer = await order("newer");
    await order("elsewhere", {}, HOUSE);
    expect(possibleReferrals(NOW)).toEqual([
      { orderId: "newer", orderNumber: newer.orderNumber, createdAt: newer.createdAt, recipientName: "Familia Pérez", homeId: a.id, homeName: NAME },
      { orderId: "older", orderNumber: older.orderNumber, createdAt: older.createdAt, recipientName: "Familia Pérez", homeId: a.id, homeName: NAME },
    ]);
    await assign("newer", null);
    await assign("older", a.id);
    expect(possibleReferrals(NOW)).toEqual([]);
  });

  it("no sugiere web sin pagar, cancelados, eventos, a cuenta, ni anteriores al convenio", async () => {
    partner();
    await order("web_unpaid", { source: "web", paymentStatus: "pending" });
    await order("canceled", { status: "canceled" });
    await order("event", { source: "event" });
    await order("account", { houseAccountId: "ha_1" });
    await order("account2", { paymentMethod: "house-account" });
    await order("before", { createdAt: "2027-01-09T12:00:00.000Z" });
    await order("phone_unpaid", { paymentStatus: "pending" });
    expect(possibleReferrals(NOW).map((p) => p.orderId)).toEqual(["phone_unpaid"]);
  });

  it("mira 90 días y solo asociadas activas", async () => {
    const a = partner(NAME, ROSLYN, "2026-01-01");
    await order("old", { createdAt: "2026-10-21T12:00:00.000Z" });
    await order("recent", { createdAt: "2026-10-23T12:00:00.000Z" });
    expect(possibleReferrals(NOW).map((p) => p.orderId)).toEqual(["recent"]);
    setPartnerStatus(a.id, "paused", "2027-01-19");
    expect(possibleReferrals(NOW)).toEqual([]);
  });
});

describe("comprador que parece la funeraria", () => {
  it("compara los últimos 10 dígitos del teléfono", async () => {
    const a = partner();
    const same = await order("o1", { contact: { phone: "+1 516-555-0300" } });
    const other = await order("o2");
    expect(buyerLooksLikeHome(same, a)).toBe(true);
    expect(buyerLooksLikeHome(other, a)).toBe(false);
    updatePartner(a.id, { phone: "" });
    expect(buyerLooksLikeHome({ ...same, contact: { phone: "" } }, getPartner(a.id)!)).toBe(false);
  });

  it("el celular de una persona activa cuenta igual que el teléfono de la funeraria", async () => {
    const a = partner();
    const director = addPerson(a.id, { name: "Ana Director", phone: "5165550199", locale: "en" });
    const linked = await order("o1", { source: "web", contact: { phone: "+1 (516) 555-0199" } });
    await order("o2", { source: "web" });
    claimReferralFromCookie("o1", cookie(a.slug!), NOW);
    claimReferralFromCookie("o2", cookie(a.slug!), NOW);
    expect(buyerLooksLikeHome(linked, a)).toBe(true);
    expect(ordersBoughtByHome(a)).toEqual(["o1"]);
    // Without a phone of its own, its people still count.
    updatePartner(a.id, { phone: "" });
    expect(buyerLooksLikeHome(linked, getPartner(a.id)!)).toBe(true);
    expect(ordersBoughtByHome(getPartner(a.id)!)).toEqual(["o1"]);

    removePerson(a.id, director.id);
    expect(buyerLooksLikeHome(linked, getPartner(a.id)!)).toBe(false);
    expect(ordersBoughtByHome(getPartner(a.id)!)).toEqual([]);
  });
});
