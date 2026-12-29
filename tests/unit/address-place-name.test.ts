// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";

vi.mock("@/lib/stripe-server", () => ({ stripe: { checkout: { sessions: { create: vi.fn() } } } }));
vi.mock("next-intl", () => ({ useTranslations: () => (k: string) => k }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (k: string) => k }));

import { POST } from "@/app/api/admin/orders/route";
import { PATCH, GET } from "@/app/api/admin/orders/[id]/route";
import { intakeSchema } from "@/schemas/intake";
import { checkoutSchema } from "@/schemas/checkout";
import { signSession } from "@/lib/admin-auth";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { getOrder } from "@/lib/order-storage";
import { sameAddress } from "@/lib/address-key";
import { mapsDirectionsUrl } from "@/lib/maps-url";
import { repeatOrderPayload } from "@/lib/repeat-order";
import { buildSheetHtml } from "@/lib/print-render-html";
import { __buildBody, __buildHtml } from "@/lib/order-notifications";
import { buildInvoiceModel } from "@/lib/invoice";
import { ordersCsv } from "@/lib/ledger-bulk";
import { createElement } from "react";
import { ConfirmationView } from "@/components/checkout/ConfirmationView";
import type { Order } from "@/types/order";
import type { Address } from "@/types/address";

const ORDER_FILE = path.join(os.tmpdir(), `diva-place-orders-${process.pid}.json`);
const PRINT_FILE = path.join(os.tmpdir(), `diva-place-print-${process.pid}.json`);

const PLACE = "Roslyn Heights Funeral Home";
const ADDRESS: Address = { street1: "75 Mineola Ave", city: "Roslyn Heights", state: "NY", zip: "11577", country: "US" };

beforeEach(async () => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("ORDER_STORAGE_FILE", ORDER_FILE);
  vi.stubEnv("PRINT_QUEUE_FILE", PRINT_FILE);
  vi.stubEnv("TWILIO_DRY_RUN", "true");
  vi.stubEnv("INTAKE_SESSION_SECRET", "test-secret-test-secret-test-secret");
  await fs.writeFile(ORDER_FILE, "[]");
  await fs.writeFile(PRINT_FILE, "[]");
  runMigrations();
});
afterEach(async () => {
  closeDb();
  vi.unstubAllEnvs();
  await fs.rm(ORDER_FILE, { force: true });
  await fs.rm(PRINT_FILE, { force: true });
});

function intakeBody(address: Record<string, unknown>) {
  return {
    source: "walk-in",
    customer: { phone: "5165550100", name: "Maria" },
    fulfillment: {
      method: "delivery",
      recipient: { name: "Lola", phone: "5165550199" },
      address,
      window: { date: "2099-01-01", slot: "midday" },
    },
    lines: [{ kind: "custom", title: "Ramo", priceCents: 5000, qty: 1 }],
    payment: { status: "paid", method: "zelle" },
  };
}

async function create(address: Record<string, unknown>): Promise<string> {
  const res = await POST(new Request("http://localhost/api/admin/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(intakeBody(address)),
  }));
  expect(res.status).toBe(201);
  return (await res.json()).orderId;
}

const savedAddress = (id: string) =>
  JSON.parse((getDb().prepare("SELECT address_json FROM orders WHERE id = ?").get(id) as { address_json: string }).address_json);

function adminReq(method: string, body?: unknown) {
  return new Request("http://x", {
    method,
    headers: { "content-type": "application/json", cookie: `intake_session=${signSession()}` },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}
const params = (id: string) => ({ params: Promise.resolve({ id }) });

function order(address: Address): Order {
  return {
    id: "do_det01", orderNumber: 1205, source: "walk-in", locale: "en",
    lines: [{ kind: "custom", title: "Spray", priceCents: 40000, qty: 1 }],
    contact: { name: "Ana", email: "ana@example.com", phone: "5165551234" },
    totals: { subtotalCents: 40000, deliveryCents: 1500, discountCents: 0, tipCents: 0, taxCents: 1720, totalCents: 43220 },
    status: "pending", paymentStatus: "paid",
    createdAt: "2026-09-10T15:30:00.000Z", updatedAt: "2026-09-10T15:30:00.000Z",
    fulfillment: {
      method: "delivery",
      recipient: { name: "Lola Cardona", phone: "5165550101" },
      address,
      window: { date: "2026-09-12", slot: "afternoon" },
    },
  };
}

describe("place name in the schemas", () => {
  const delivery = (placeName: unknown) => intakeSchema.safeParse(intakeBody({ ...ADDRESS, placeName }));
  const parsedAddress = (placeName: unknown) => {
    const r = delivery(placeName);
    if (!r.success || r.data.fulfillment.method !== "delivery") throw new Error("expected a delivery");
    return r.data.fulfillment.address;
  };

  it("trims it", () => {
    expect(parsedAddress(`  ${PLACE}  `).placeName).toBe(PLACE);
  });

  it("has no key at all when empty or blank", () => {
    expect("placeName" in parsedAddress("")).toBe(false);
    expect("placeName" in parsedAddress("   ")).toBe(false);
    expect("placeName" in parsedAddress(undefined)).toBe(false);
  });

  it("takes 80 characters and refuses 81 instead of cutting", () => {
    expect(parsedAddress("x".repeat(80)).placeName).toHaveLength(80);
    expect(delivery("x".repeat(81)).success).toBe(false);
  });

  it("is not part of the buyer's address", () => {
    const r = intakeSchema.parse({
      ...intakeBody({ ...ADDRESS }),
      customer: { phone: "5165550100", name: "Maria", buyerAddress: { ...ADDRESS, placeName: PLACE } },
    });
    expect("placeName" in r.customer.buyerAddress!).toBe(false);
  });

  it("is accepted by web checkout, which may send it empty", () => {
    const form = (placeName: string) => checkoutSchema.parse({
      contact: { name: "Ana", email: "a@b.co", phone: "5165551234" },
      delivery: {
        method: "delivery", recipient: { name: "Lola", phone: "5165550101" },
        address: { ...ADDRESS, placeName }, window: { date: "2099-01-01", slot: "midday" },
      },
    }).delivery;
    const full = form(` ${PLACE} `);
    const empty = form("");
    if (full.method !== "delivery" || empty.method !== "delivery") throw new Error("expected a delivery");
    expect(full.address.placeName).toBe(PLACE);
    expect("placeName" in empty.address).toBe(false);
  });
});

describe("place name through the order", () => {
  it("survives intake, the stored row and reading it back", async () => {
    const id = await create({ ...ADDRESS, placeName: ` ${PLACE} ` });
    expect(savedAddress(id).placeName).toBe(PLACE);
    const read = await getOrder(id);
    expect(read?.fulfillment.method === "delivery" && read.fulfillment.address.placeName).toBe(PLACE);
  });

  it("is absent from the saved JSON when left blank", async () => {
    const id = await create({ ...ADDRESS, placeName: "  " });
    expect(savedAddress(id)).toEqual(ADDRESS);
  });

  it("can be changed on its own, is recorded, and comes back from the detail API", async () => {
    const id = await create({ ...ADDRESS, placeName: PLACE });
    const res = await PATCH(adminReq("PATCH", { address: { ...ADDRESS, placeName: " Fairchild Chapel " } }), params(id));
    expect(res.status).toBe(200);
    const { change } = await res.json();
    expect(change.changes).toEqual([{
      field: "fulfillment.address", label: "Dirección",
      before: `${PLACE}, 75 Mineola Ave, Roslyn Heights, NY 11577`,
      after: "Fairchild Chapel, 75 Mineola Ave, Roslyn Heights, NY 11577",
    }]);
    const detail = await (await GET(adminReq("GET"), params(id))).json();
    expect(detail.order.fulfillment.address.placeName).toBe("Fairchild Chapel");
  });

  it("is removed when an edit sends it empty", async () => {
    const id = await create({ ...ADDRESS, placeName: PLACE });
    const res = await PATCH(adminReq("PATCH", { address: { ...ADDRESS, placeName: "" } }), params(id));
    expect(res.status).toBe(200);
    expect(savedAddress(id)).toEqual(ADDRESS);
  });

  it("is refused by an edit when too long", async () => {
    const id = await create(ADDRESS);
    const res = await PATCH(adminReq("PATCH", { address: { ...ADDRESS, placeName: "x".repeat(81) } }), params(id));
    expect(res.status).toBe(400);
  });

  it("stays when the edit is about something else", async () => {
    const id = await create({ ...ADDRESS, placeName: PLACE });
    await PATCH(adminReq("PATCH", { contact: { phone: "5165550000" } }), params(id));
    expect(savedAddress(id).placeName).toBe(PLACE);
  });

  it("travels with the address when the order is repeated", () => {
    const repeated = repeatOrderPayload(order({ ...ADDRESS, placeName: PLACE }), []);
    expect((repeated.payload.fulfillment as { address: Address }).address.placeName).toBe(PLACE);
  });

  it("does not make two addresses different, nor reach the map link", () => {
    const named: Address = { ...ADDRESS, placeName: PLACE };
    const renamed: Address = { ...ADDRESS, placeName: "Other" };
    expect(sameAddress(named, renamed)).toBe(true);
    expect(mapsDirectionsUrl({ ...ADDRESS, placeName: PLACE })).toBe(mapsDirectionsUrl(ADDRESS));
  });
});

describe("place name on paper, email, invoice and export", () => {
  const withName = order({ ...ADDRESS, placeName: "Smith & <Sons>" });
  const without = order(ADDRESS);
  const body = (html: string) => html.slice(html.indexOf("<body>"));

  it("prints it escaped on the sheet and the cover, above the street", async () => {
    const html = body(await buildSheetHtml(withName));
    const split = html.indexOf('class="card-row"');
    for (const part of [html.slice(0, split), html.slice(split)]) {
      expect(part).toContain("Smith &amp; &lt;Sons&gt;");
      expect(part).not.toContain("<Sons>");
      expect(part.indexOf("Smith &amp;")).toBeLessThan(part.indexOf("75 Mineola Ave"));
    }
  });

  // The two literals are the markup printed before place names existed.
  it("leaves the sheet of an order without one exactly as it was", async () => {
    const html = body(await buildSheetHtml(without));
    expect(html).toContain("<p>(516) 555-0101</p><p>75 Mineola Ave</p><p>Roslyn Heights, NY 11577</p></div>");
    expect(html).toContain('<div class="cr-order">#1205</div></div><div class="cr-line">75 Mineola Ave</div>');
    expect(await buildSheetHtml(order({ ...ADDRESS, placeName: "" }))).toBe(await buildSheetHtml(without));
  });

  it("puts it in the shop email, text and HTML", () => {
    expect(__buildBody(withName)).toContain("\nSmith & <Sons>\n75 Mineola Ave\n");
    expect(__buildHtml(withName)).toContain("Smith &amp; &lt;Sons&gt;<br/>75 Mineola Ave<br/>");
    expect(__buildBody(without)).toContain("(516) 555-0101\n75 Mineola Ave\n");
    expect(__buildHtml(without)).toContain('</div>75 Mineola Ave<br/>Roslyn Heights, NY 11577\n');
  });

  it("puts it on the invoice the buyer gets", () => {
    expect(buildInvoiceModel(withName).fulfillment.addressLines).toEqual(
      ["Smith & <Sons>", "75 Mineola Ave", "Roslyn Heights, NY 11577"]);
    expect(buildInvoiceModel(without).fulfillment.addressLines).toEqual(["75 Mineola Ave", "Roslyn Heights, NY 11577"]);
  });

  it("puts it in the address column of the export", () => {
    expect(ordersCsv([withName], "en", () => "")).toContain('"Smith & <Sons>, 75 Mineola Ave"');
    expect(ordersCsv([without], "en", () => "")).toContain(",75 Mineola Ave,");
  });

  it("puts it on the buyer's confirmation page", async () => {
    const { renderToStaticMarkup } = await import("react-dom/server");
    const render = async (o: Order) => renderToStaticMarkup(createElement("div", null, await ConfirmationView({ order: o, locale: "en" })));
    const html = await render(withName);
    expect(html).toContain("Smith &amp; &lt;Sons&gt;");
    expect(html.indexOf("Smith &amp;")).toBeLessThan(html.indexOf("75 Mineola Ave"));
    expect(await render(without)).not.toContain("Smith");
  });
});
