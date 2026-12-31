// @vitest-environment node
import { describe, it, expect } from "vitest";
import { commissionBaseCents, commissionOn, computeCommission } from "@/lib/commission";

const T = { basePct: 20, topPct: 30, thresholdCents: 500_000, payDays: 15 };
const order = { totalCents: 56_813, taxCents: 4_313, deliveryCents: 1_500, tipCents: 1_000, freeDeliveryDiscountCents: 0 };

describe("comisión", () => {
  it("$6,200 con cifra de $5,000 da $1,360", () => expect(commissionOn(620_000, T)).toBe(136_000));
  it("sin cifra no hay tasa alta", () => expect(commissionOn(620_000, { ...T, thresholdCents: null })).toBe(124_000));
  it("justo en la cifra sigue la base", () => expect(commissionOn(500_000, T)).toBe(100_000));
  it("un pedido se parte entre las dos tasas", () => {
    const r = computeCommission([{ orderId: "a", baseCents: 480_000 }, { orderId: "b", baseCents: 140_000 }], T);
    expect(r).toEqual({
      lines: [
        { orderId: "a", baseCents: 480_000, commissionCents: 96_000 },
        { orderId: "b", baseCents: 140_000, commissionCents: 40_000 },
      ],
      salesCents: 620_000,
      commissionCents: 136_000,
    });
  });
  it("las líneas suman exactamente el total con centavos sueltos", () => {
    const r = computeCommission(Array.from({ length: 7 }, (_, i) => ({ orderId: String(i), baseCents: 3_333 })), T);
    expect(r.commissionCents).toBe(commissionOn(23_331, T));
    expect(r.lines.reduce((s, l) => s + l.commissionCents, 0)).toBe(r.commissionCents);
    expect(r.lines.every((l) => Number.isInteger(l.commissionCents))).toBe(true);
  });
  it("al cruzar la cifra con centavos sueltos en las dos tasas redondea una sola vez", () => {
    // 333 × 20% = 66.6 y 5 × 30% = 1.5: juntos 68.1 → 68. Redondear cada tasa daría 67 + 2 = 69.
    const terms = { ...T, thresholdCents: 333 };
    expect(commissionOn(338, terms)).toBe(68);
    const r = computeCommission([{ orderId: "a", baseCents: 200 }, { orderId: "b", baseCents: 138 }], terms);
    expect(r.lines.map((l) => l.commissionCents)).toEqual([40, 28]);
    expect(r.commissionCents).toBe(68);
  });
  it("sin pedidos todo es cero", () => {
    expect(computeCommission([], T)).toEqual({ lines: [], salesCents: 0, commissionCents: 0 });
  });
});

describe("base de la comisión", () => {
  it("la base es lo cobrado por las flores", () => {
    // subtotal 50000, entrega 1500, impuesto 4313, propina 1000 → total 56813
    expect(commissionBaseCents(order)).toBe(50_000);
  });
  it("un total bajado a mano baja la base y nunca queda negativa", () => {
    expect(commissionBaseCents({ ...order, totalCents: 40_000 })).toBe(33_187);
    expect(commissionBaseCents({ ...order, totalCents: 0 })).toBe(0);
  });
  it("un código de entrega gratis no la reduce", () => {
    const free = { totalCents: 50_000, taxCents: 0, deliveryCents: 1_500, tipCents: 0, freeDeliveryDiscountCents: 1_500 };
    expect(commissionBaseCents(free)).toBe(50_000);
    // Un descuento mayor que la entrega no infla la base.
    expect(commissionBaseCents({ ...free, freeDeliveryDiscountCents: 2_000 })).toBe(50_000);
  });
});
