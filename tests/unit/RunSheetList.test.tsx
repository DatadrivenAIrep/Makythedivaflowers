import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import RunSheetList from "@/components/admin/dashboard/RunSheetList";
import type { Order } from "@/types/order";

function wrap(ui: React.ReactNode) {
  return render(
    <NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>
      {ui}
    </NextIntlClientProvider>,
  );
}

// city is deliberately NOT a zone label so the zone chip text stays unique
function deliveryOrder(id: string, name: string, zip: string): Order {
  return {
    id, source: "web", locale: "es", lines: [],
    fulfillment: {
      method: "delivery",
      recipient: { name, phone: "5551234567" },
      address: { street1: "1 Main St", city: "Elsewhere", state: "NY", zip, country: "US" },
      window: { date: "2026-07-04", slot: "midday" },
    },
    contact: { phone: "5551234567" },
    totals: { subtotalCents: 5000, deliveryCents: 1000, discountCents: 0, tipCents: 0, taxCents: 0, totalCents: 6000 },
    status: "pending", paymentStatus: "paid",
    createdAt: "2026-07-04T00:00:00Z", updatedAt: "2026-07-04T00:00:00Z",
  };
}

const handlers = { onOpen: () => {}, onAdvance: () => {} };
/** Each group's name with the count that sits beside it. */
const groups = () => screen.getAllByRole("heading", { level: 2 }).map((h) => [h.textContent, h.nextElementSibling?.textContent]);

describe("RunSheetList", () => {
  it("orders deliveries within a slot by zone (nearer first), even if given farther-first", () => {
    const orders = [
      deliveryOrder("u", "Reci Uno", "11020"), // Great Neck, index 3 (farther)
      deliveryOrder("d", "Reci Dos", "11507"), // Albertson, index 0 (nearer)
    ];
    const { container } = wrap(
      <RunSheetList orders={orders} locale="es" onOpen={() => {}} onAdvance={() => {}} />,
    );
    const text = container.textContent ?? "";
    expect(text.indexOf("Reci Dos")).toBeGreaterThanOrEqual(0);
    expect(text.indexOf("Reci Dos")).toBeLessThan(text.indexOf("Reci Uno"));
    // zone chips render, one per card
    expect(screen.getByText("Albertson")).toBeDefined();
    expect(screen.getByText("Great Neck")).toBeDefined();
  });

  it("renders a Directions button linking to Google Maps directions mode", () => {
    wrap(
      <RunSheetList
        orders={[deliveryOrder("d", "Reci Dos", "11507")]}
        locale="es"
        onOpen={() => {}}
        onAdvance={() => {}}
      />,
    );
    const link = screen.getByRole("link", { name: /Cómo llegar/i });
    const href = link.getAttribute("href") ?? "";
    expect(href).toContain("https://www.google.com/maps/dir/?api=1&destination=");
    expect(href).toContain(encodeURIComponent("1 Main St, Elsewhere, NY 11507"));
  });

  it("shows the place name on its own line before the street", () => {
    const o = deliveryOrder("p", "Reci Lugar", "11507");
    if (o.fulfillment.method === "delivery") o.fulfillment.address.placeName = "Fairchild Chapel";
    wrap(<RunSheetList orders={[o]} locale="es" {...handlers} />);
    const place = screen.getByText("Fairchild Chapel");
    expect(place.nextElementSibling?.textContent).toBe("1 Main St, Elsewhere 11507");
  });

  it("shows the apartment next to the street", () => {
    const o = deliveryOrder("apt", "Reci Apto", "11507");
    if (o.fulfillment.method === "delivery") o.fulfillment.address.street2 = "Apt 4B";
    wrap(<RunSheetList orders={[o]} locale="es" {...handlers} />);
    expect(screen.getByText("1 Main St, Apt 4B, Elsewhere 11507")).toBeDefined();
  });

  it("renders no zone chip when the zip matches no delivery zone", () => {
    wrap(
      <RunSheetList
        orders={[deliveryOrder("x", "Reci Sin", "90210")]} // out of service area → no zone
        locale="es"
        onOpen={() => {}}
        onAdvance={() => {}}
      />,
    );
    // the card still renders, but no zone label chip is present
    expect(screen.getByText("Reci Sin")).toBeDefined();
    expect(
      screen.queryByText(/^(Albertson|Roslyn|Manhasset|Great Neck|Port Washington)$/),
    ).toBeNull();
  });

  it("by zone: groups under zone headers (nearest first, Sin zona last) with counts", () => {
    const orders = [
      deliveryOrder("x", "Reci Sin", "90210"),
      deliveryOrder("r1", "Reci Ros1", "11576"),
      deliveryOrder("a", "Reci Alb", "11507"),
      deliveryOrder("r2", "Reci Ros2", "11577"),
    ];
    wrap(<RunSheetList orders={orders} locale="es" view="zone" onOpen={() => {}} onAdvance={() => {}} />);
    expect(groups()).toEqual([["Albertson", "1 entrega"], ["Roslyn", "2 entregas"], ["Sin zona", "1 entrega"]]);
    // rows are the same cards with their actions
    expect(screen.getAllByRole("link", { name: /Cómo llegar/i })).toHaveLength(4);
  });

  it("by time (default): keeps slot headers", () => {
    wrap(<RunSheetList orders={[deliveryOrder("d", "Reci Dos", "11507")]} locale="es" onOpen={() => {}} onAdvance={() => {}} />);
    expect(groups()).toEqual([["Mediodía", "1 entrega"]]);
  });

  it("shows the photo badge on delivered rows that have a photo", () => {
    const o = { ...deliveryOrder("d", "Reci Dos", "11507"), status: "delivered" as const };
    wrap(<RunSheetList orders={[o]} locale="es" photoOrderIds={["d"]} onOpen={() => {}} onAdvance={() => {}} />);
    expect(screen.getByText("Con foto")).toBeDefined();
  });

  it("only tells the driver to collect when there is something to collect", () => {
    const base = deliveryOrder("a", "Ana", "11576");
    wrap(<RunSheetList {...handlers} locale="es" orders={[
      { ...base, id: "1", paymentStatus: "pending" },
      { ...base, id: "2", paymentStatus: "pending", houseAccountId: "ha_1" },
      { ...base, id: "3", paymentStatus: "refunded" },
    ]} />);
    expect(screen.getAllByText(/^Cobrar/).map((e) => e.textContent)).toEqual(["Cobrar $60.00"]);
    expect(screen.getByText("A cuenta")).toBeDefined();
    expect(screen.getByText("Reembolsado")).toBeDefined();
  });

  it("without a phone there is no call button; without an exact time, the slot shows", () => {
    const o = deliveryOrder("a", "Ana", "11576");
    o.fulfillment.recipient.phone = "";
    const { container } = wrap(<RunSheetList {...handlers} locale="es" orders={[o]} />);
    expect(container.querySelector("a[href^='tel:']")).toBeNull();
    expect(screen.getByTestId("delivery-time").textContent).toBe("Mediodía");
  });

  it("the name opens the order, from the keyboard too", () => {
    const onOpen = vi.fn();
    wrap(<RunSheetList {...handlers} onOpen={onOpen} locale="es" orders={[deliveryOrder("a", "Ana", "11576")]} />);
    fireEvent.click(screen.getByRole("button", { name: "Ana" }));
    expect(onOpen).toHaveBeenCalledExactlyOnceWith("a");
  });
});
