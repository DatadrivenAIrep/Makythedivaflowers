// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import type { Order } from "@/types/order";
import { buildSheetHtml } from "@/lib/print-render-html";
import { buildOrderSheetHtml } from "@/lib/print-sheet";
import { qrSvgDataUri } from "@/lib/digital-card-qr";
import { getLogoDataUri, getQrWebsiteDataUri } from "@/lib/print-styles";
import { HOLIDAY_CARD, holidayCardUrl } from "@/lib/holiday-card";
import { addFuneralHome } from "@/lib/funeral-homes";
import { PRODUCTS } from "@/data/products";
import { closeDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";

const ADDRESS = { street1: "45 Maple St", city: "Great Neck", state: "NY", zip: "11021", country: "US" } as const;

// One panel of the tri-fold card. Scoped to <body>: the CSS mentions class names too.
function panel(html: string, cls: string) {
  const body = html.slice(html.indexOf("<body>"));
  const start = body.indexOf(`class="card-panel ${cls}`);
  const next = body.indexOf('class="card-panel', start + 1);
  return body.slice(start, next === -1 ? undefined : next);
}

function delivery(date: string, over: Partial<Order> = {}, message = "Con cariño"): Order {
  return {
    id: "do_hol01",
    orderNumber: 1300,
    source: "phone",
    locale: "en",
    lines: [{ kind: "custom", title: "Arrangement", priceCents: 10000, qty: 1 }],
    contact: { name: "Ana", phone: "5165551234" },
    totals: { subtotalCents: 10000, deliveryCents: 0, discountCents: 0, tipCents: 0, taxCents: 0, totalCents: 10000 },
    status: "pending",
    paymentStatus: "paid",
    createdAt: "2026-12-16T15:30:00.000Z",
    updatedAt: "2026-12-16T15:30:00.000Z",
    fulfillment: {
      method: "delivery",
      recipient: { name: "Lola Cardona", phone: "5165550101" },
      address: ADDRESS,
      window: { date, slot: "afternoon" },
      cardMessage: message,
    },
    ...over,
  } as Order;
}

function inStore(createdAt: string): Order {
  return {
    ...delivery("2026-12-20"),
    createdAt,
    fulfillment: { method: "in-store", recipient: { name: "Ana", phone: "5165551234" } },
  } as Order;
}

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  runMigrations();
});
afterEach(() => { closeDb(); vi.unstubAllEnvs(); });

describe("the middle card during the holidays", () => {
  it("carries the holiday card's QR where the logo goes", async () => {
    const mid = panel(await buildOrderSheetHtml(delivery("2026-12-20")), "logo-panel");
    expect(mid).toContain(`src="${await qrSvgDataUri("https://tarjetas.makythedivaflowers.com/i/felices-fiestas")}"`);
    expect(mid).not.toContain(getLogoDataUri());
    expect(mid).toContain("Happy Holidays from Maky");
    expect(mid).toContain("Scan to open the card");
    expect(mid).toContain("@Makythediva");
  });
  it("is captioned in Spanish on Spanish orders", async () => {
    const mid = panel(await buildOrderSheetHtml(delivery("2026-12-20", { locale: "es" })), "logo-panel");
    expect(mid).toContain("Maky te desea felices fiestas");
    expect(mid).toContain("Escanea para abrir la tarjeta");
  });
  it("leaves the other two cards alone", async () => {
    const html = await buildOrderSheetHtml(delivery("2026-12-20"));
    expect(panel(html, "brand-cover")).toContain(getQrWebsiteDataUri());
    expect(panel(html, "inside-msg")).toContain("Con cariño");
  });
  it("is the logo again after the holidays", async () => {
    const mid = panel(await buildOrderSheetHtml(delivery("2027-01-01")), "logo-panel");
    expect(mid).toContain(getLogoDataUri());
    expect(mid).not.toContain("holiday");
  });
  it("is the logo when the sheet is built without a holiday card", async () => {
    expect(panel(await buildSheetHtml(delivery("2026-12-20")), "logo-panel")).toContain(getLogoDataUri());
  });
});

describe("holidayCardUrl", () => {
  it("goes by the day the flowers arrive, December 31 included", () => {
    expect(holidayCardUrl(delivery("2026-12-14"))).toBeNull();
    expect(holidayCardUrl(delivery("2026-12-15"))).toBe(HOLIDAY_CARD.url);
    expect(holidayCardUrl(delivery("2026-12-31"))).toBe(HOLIDAY_CARD.url);
    expect(holidayCardUrl(delivery("2027-01-01"))).toBeNull();
    expect(holidayCardUrl(delivery("2027-12-20"))).toBeNull();
  });
  it("goes by the New York day of the sale for in-store orders", () => {
    expect(holidayCardUrl(inStore("2027-01-01T04:30:00.000Z"))).toBe(HOLIDAY_CARD.url); // Dec 31, 11:30 PM
    expect(holidayCardUrl(inStore("2027-01-01T05:30:00.000Z"))).toBeNull(); // Jan 1, 12:30 AM
  });
  it("never wishes happy holidays on a condolence order", () => {
    const day = "2026-12-20";
    const sympathy = PRODUCTS.find((p) => p.category === "sympathy")!;
    expect(holidayCardUrl(delivery(day, { funeral: true }))).toBeNull();
    expect(holidayCardUrl(delivery(day, {
      lines: [{ kind: "catalog", productId: sympathy.id, variantId: sympathy.variants[0].id, addOnIds: [], qty: 1 }],
    }))).toBeNull();
    expect(holidayCardUrl(delivery(day, {}, "Rest in peace, dear friend"))).toBeNull();
    expect(holidayCardUrl(delivery(day, {}, "Nuestro más sentido pésame"))).toBeNull();

    const toHome = delivery(day);
    toHome.fulfillment.recipient.name = "Smith Funeral Home";
    expect(holidayCardUrl(toHome)).toBeNull();

    expect(holidayCardUrl(delivery(day))).toBe(HOLIDAY_CARD.url);
    addFuneralHome({ name: "Park Chapels", address: ADDRESS });
    expect(holidayCardUrl(delivery(day))).toBeNull();
  });
});
