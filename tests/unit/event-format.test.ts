import { describe, it, expect } from "vitest";
import { formatBreakdown, formatDollars, formatExact, formatQty, materialLabel } from "@/lib/event-format";

describe("event formatting", () => {
  it("labels a material with its color when it has one", () => {
    expect(materialLabel({ name: "Rosa", color: "blush" })).toBe("Rosa · blush");
    expect(materialLabel({ name: "Base dorada", color: null })).toBe("Base dorada");
  });

  it("rounds quantities to two decimals without float noise or -0", () => {
    expect(formatQty(7.000000000000001)).toBe("7");
    expect(formatQty(1.5)).toBe("1.5");
    expect(formatQty(0.333333)).toBe("0.33");
    expect(formatQty(-0)).toBe("0");
  });

  it("gives the exact value only when it differs from the rounded up total", () => {
    expect(formatExact({ exact: 1.5, display: 2 })).toBe("1.5");
    expect(formatExact({ exact: 7.000000000000001, display: 7 })).toBeNull();
    expect(formatExact({ exact: 0, display: -0 })).toBeNull();
  });

  it("lists what each piece takes", () => {
    const breakdown = [
      { itemId: "a", itemName: "Centro de mesa", qty: 60 },
      { itemId: "b", itemName: "Ramo novia", qty: 4 },
    ];
    expect(formatBreakdown(breakdown)).toBe("Centro de mesa 60 · Ramo novia 4");
  });

  it("writes money with two decimals", () => {
    expect(formatDollars(18000)).toBe("$180.00");
    expect(formatDollars(1250)).toBe("$12.50");
  });
});
