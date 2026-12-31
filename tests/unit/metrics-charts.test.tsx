import { afterEach, describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import DeltaNote from "@/components/admin/metrics/DeltaNote";
import SalesTrendChart from "@/components/admin/metrics/SalesTrendChart";
import ChannelColumns from "@/components/admin/metrics/ChannelColumns";
import HeatmapGrid from "@/components/admin/metrics/Heatmap";
import UpcomingLoad from "@/components/admin/metrics/UpcomingLoad";
import { addDaysStr } from "@/lib/tv-slots";
import { money, bucketLabel } from "@/components/admin/metrics/format";

const wrap = (ui: React.ReactNode) =>
  render(<NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>{ui}</NextIntlClientProvider>);

const points = [
  { key: "2026-08", revenueCents: 840000, orders: 60, prevRevenueCents: 710000, prevOrders: 50 },
  { key: "2026-09", revenueCents: 1020000, orders: 80, prevRevenueCents: 800000, prevOrders: 61 },
  { key: "2026-10", revenueCents: 1250000, orders: 96, prevRevenueCents: 1060000, prevOrders: 70 },
];

describe("format", () => {
  it("formats money and bucket labels", () => {
    expect(money(1248000)).toBe("$12,480");
    expect(money(1248000, true)).toBe("$12.5K");
    expect(bucketLabel("2026-10", "month", "es")).toBe("oct");
    expect(bucketLabel("2026-10-12", "day", "es")).toBe("12 oct");
  });
});

describe("DeltaNote", () => {
  it("shows the delta with its direction", () => {
    wrap(<DeltaNote delta={{ kind: "pct", pct: 18 }} />);
    expect(document.body.textContent).toMatch(/sube\s*18%/);
  });
  it("says 'nuevo' when there was nothing before", () => {
    wrap(<DeltaNote delta={{ kind: "new" }} />);
    expect(screen.getByText("nuevo")).toBeDefined();
  });
});

describe("DeltaNote empty delta", () => {
  it("shows a dash when there is no comparison", () => {
    const { container } = wrap(<DeltaNote delta={{ kind: "none" }} />);
    expect(container.textContent).toContain("—");
  });
});

describe("SalesTrendChart", () => {
  it("labels the last point, has a data table, and switches to orders", () => {
    wrap(<SalesTrendChart points={points} granularity="month" locale="es" />);
    expect(screen.getByText("$12.5K")).toBeDefined();
    expect(screen.getByRole("table", { name: "Ventas · este año vs año pasado" })).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Órdenes" }));
    expect(screen.getAllByText("96").length).toBeGreaterThan(0);
  });
  it("shows both years for the point under focus", () => {
    wrap(<SalesTrendChart points={points} granularity="month" locale="es" />);
    const plot = screen.getByRole("img", { name: "Ventas · este año vs año pasado" });
    fireEvent.focus(plot);
    fireEvent.keyDown(plot, { key: "ArrowLeft" });
    const tip = screen.getByRole("status");
    expect(tip.textContent).toContain("$10,200");
    expect(tip.textContent).toContain("$8,000");
  });
});

describe("ChannelColumns", () => {
  it("lists every channel with its share and change in the legend", () => {
    const zero = { web: 0, phone: 0, whatsapp: 0, "walk-in": 0, event: 0, "funeral-home": 0 };
    wrap(
      <ChannelColumns
        granularity="month" locale="es"
        buckets={[{ key: "2026-10", ...zero, web: 600000, phone: 400000 }]}
        shares={[
          { channel: "web", cents: 600000, orders: 40, sharePct: 60, shareDeltaPts: 6 },
          { channel: "phone", cents: 400000, orders: 30, sharePct: 40, shareDeltaPts: -6 },
          { channel: "whatsapp", cents: 0, orders: 0, sharePct: 0, shareDeltaPts: 0 },
          { channel: "walk-in", cents: 0, orders: 0, sharePct: 0, shareDeltaPts: 0 },
          { channel: "event", cents: 0, orders: 0, sharePct: 0, shareDeltaPts: null },
        ]}
      />,
    );
    expect(screen.getByText("Web 60%")).toBeDefined();
    expect(screen.getByText("+6 pts")).toBeDefined();
    expect(screen.getByText("Tienda 0%")).toBeDefined();
  });
});

describe("HeatmapGrid and UpcomingLoad", () => {
  it("prints each cell's count under weekday and slot headers", () => {
    const counts = Array.from({ length: 7 }, () => [0, 0, 0, 0]);
    counts[5][1] = 12;
    wrap(<HeatmapGrid heatmap={{ counts, total: 12 }} />);
    expect(screen.getByText("Sáb")).toBeDefined();
    expect(screen.getByText("Mediodía")).toBeDefined();
    expect(screen.getByText("12")).toBeDefined();
  });
  it("names the busiest upcoming days", () => {
    wrap(
      <UpcomingLoad
        locale="es"
        days={Array.from({ length: 14 }, (_, i) => ({ date: `2026-10-${String(12 + i).padStart(2, "0")}`, count: i === 5 ? 14 : 2 }))}
      />,
    );
    expect(screen.getByText(/14 pedidos/)).toBeDefined();
  });
});

describe("chart accessibility and axes (fix round 1)", () => {
  it("keeps orders-mode ticks distinct for a small peak", () => {
    const small = [
      { key: "2026-09", revenueCents: 100, orders: 0, prevRevenueCents: 0, prevOrders: 0 },
      { key: "2026-10", revenueCents: 200, orders: 1, prevRevenueCents: 0, prevOrders: 0 },
    ];
    const { container } = wrap(<SalesTrendChart points={small} granularity="month" locale="es" />);
    fireEvent.click(screen.getByRole("button", { name: "Órdenes" }));
    const ticks = Array.from(container.querySelectorAll("svg text")).slice(0, 5).map((n) => n.textContent);
    expect(new Set(ticks).size).toBe(5);
    expect(ticks.every((v) => /^\d+$/.test(v ?? ""))).toBe(true);
  });
  it("lets a touch drag scroll the page vertically", () => {
    wrap(<SalesTrendChart points={points} granularity="month" locale="es" />);
    const plot = screen.getByRole("img", { name: "Ventas · este año vs año pasado" });
    expect(plot.getAttribute("class")).toContain("touch-pan-y");
  });
  it("makes an upcoming-load bar focusable and shows its value on focus", () => {
    wrap(
      <UpcomingLoad
        locale="es"
        days={Array.from({ length: 14 }, (_, i) => ({ date: `2026-10-${String(12 + i).padStart(2, "0")}`, count: i === 5 ? 14 : 2 }))}
      />,
    );
    const bars = screen.getAllByRole("img");
    expect(bars.length).toBe(14);
    const bar = bars[5];
    expect(bar.getAttribute("tabindex")).toBe("0");
    expect(bar.getAttribute("aria-label")).toContain("14 pedidos");
    expect(screen.getByRole("status").textContent).toBe("");
    fireEvent.focus(bar);
    expect(screen.getByRole("status").textContent).toContain("14 pedidos");
  });
  it("names each channel bucket group", () => {
    const zero = { web: 0, phone: 0, whatsapp: 0, "walk-in": 0, event: 0, "funeral-home": 0 };
    wrap(
      <ChannelColumns
        granularity="month" locale="es"
        buckets={[{ key: "2026-10", ...zero, web: 600000, phone: 400000 }]}
        shares={[]}
      />,
    );
    expect(screen.getByRole("img", { name: "oct · $10,000" })).toBeDefined();
    expect(screen.getByRole("group", { name: "Ventas por canal" })).toBeDefined();
  });
});

describe("x-axis labels do not collide (final fix)", () => {
  const days = Array.from({ length: 30 }, (_, i) => addDaysStr("2026-09-13", i));
  const axisLabels = (c: HTMLElement) => Array.from(c.querySelectorAll("svg text")).map((n) => n.textContent);
  it("hides the label just before the last one in the trend chart", () => {
    const pts = days.map((key) => ({ key, revenueCents: 1000, orders: 1, prevRevenueCents: 500, prevOrders: 1 }));
    const { container } = wrap(<SalesTrendChart points={pts} granularity="day" locale="es" />);
    const labels = axisLabels(container);
    expect(days[29]).toBe("2026-10-12");
    expect(labels).toContain("12 oct");
    expect(labels).not.toContain("11 oct");
  });
  it("hides the label just before the last one in the channel columns", () => {
    const zero = { web: 0, phone: 0, whatsapp: 0, "walk-in": 0, event: 0, "funeral-home": 0 };
    const { container } = wrap(
      <ChannelColumns granularity="day" locale="es" shares={[]} buckets={days.map((key) => ({ key, ...zero, web: 1000 }))} />,
    );
    const labels = axisLabels(container);
    expect(labels).toContain("12 oct");
    expect(labels).not.toContain("11 oct");
  });
});

describe("charts are drawn at the width they have", () => {
  afterEach(() => vi.restoreAllMocks());
  const zero = { web: 0, phone: 0, whatsapp: 0, "walk-in": 0, event: 0, "funeral-home": 0 };
  const days = Array.from({ length: 30 }, (_, i) => addDaysStr("2026-09-13", i));

  it.each([
    ["trend", () => <SalesTrendChart granularity="day" locale="es" points={days.map((key) => ({ key, revenueCents: 1000, orders: 1, prevRevenueCents: 500, prevOrders: 1 }))} />],
    ["channels", () => <ChannelColumns granularity="day" locale="es" shares={[]} buckets={days.map((key) => ({ key, ...zero, web: 1000 }))} />],
  ])("%s keeps its text legible on a phone", (_name, chart) => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(330);
    const { container } = wrap(chart());
    const svg = container.querySelector("svg[viewBox^='0 0 330 ']")!;
    expect(svg).not.toBeNull();
    const texts = [...svg.querySelectorAll("text")];
    expect(texts.length).toBeGreaterThan(3);
    for (const text of texts) expect(Number(text.getAttribute("font-size"))).toBeGreaterThanOrEqual(13);
    // Dates along the bottom: at least a word's width between them.
    const xs = texts.filter((t) => /^\d+ \S+$/.test(t.textContent ?? "")).map((t) => Number(t.getAttribute("x"))).sort((a, b) => a - b);
    expect(xs.length).toBeGreaterThan(1);
    xs.slice(1).forEach((x, i) => expect(x - xs[i]).toBeGreaterThanOrEqual(44));
  });

  it("each channel keeps its color and place, whatever it sells", () => {
    const share = (channel: "web" | "phone" | "whatsapp" | "walk-in" | "event" | "funeral-home", cents: number) => ({ channel, cents, orders: 1, sharePct: 20, shareDeltaPts: null });
    wrap(<ChannelColumns granularity="day" locale="es" buckets={[]} shares={[share("funeral-home", 6), share("event", 5), share("web", 4), share("walk-in", 3), share("phone", 2), share("whatsapp", 1)]} />);
    const rows = screen.getAllByRole("listitem");
    expect(rows.map((r) => r.textContent?.match(/^\D+(?= 20%)/)?.[0])).toEqual(["Teléfono", "Web", "WhatsApp", "Tienda", "Eventos", "Funeraria"]);
    expect(rows.map((r) => r.querySelector("[data-color]")?.getAttribute("data-color"))).toEqual(["#B8345E", "#4C8FC7", "#A66A00", "#8E6CC9", "#1F8A70", "#2B3A67"]);
  });
});
