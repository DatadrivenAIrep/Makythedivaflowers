import type { Terms } from "@/types/funeral-partner";

/** Limits of a manual adjustment, shared by the request schema and the lib. */
export const ADJUSTMENT_MAX_CENTS = 10_000_000;
export const REASON_MIN = 3;
export const REASON_MAX = 200;

export type CommissionInput = { orderId: string; baseCents: number };
export type CommissionLine = CommissionInput & { commissionCents: number };

/** The base rate up to the threshold, the top rate on what goes past it. Rounds once. */
export function commissionOn(salesCents: number, terms: Terms): number {
  const low = terms.thresholdCents === null ? salesCents : Math.min(salesCents, terms.thresholdCents);
  return Math.round((low * terms.basePct + (salesCents - low) * terms.topPct) / 100);
}

/** Lines keep their order: the ones past the threshold earn the top rate. */
export function computeCommission(
  lines: CommissionInput[],
  terms: Terms,
): { lines: CommissionLine[]; salesCents: number; commissionCents: number } {
  let salesCents = 0;
  let commissionCents = 0;
  const out = lines.map((line) => {
    salesCents += line.baseCents;
    // Difference of running totals, so the lines add up to the total to the cent.
    const running = commissionOn(salesCents, terms);
    const own = running - commissionCents;
    commissionCents = running;
    return { ...line, commissionCents: own };
  });
  return { lines: out, salesCents, commissionCents };
}

/** Canceled, refunded or on account: no commission, now or later. */
export function neverEarns(o: { status: string; paymentStatus: string; houseAccountId?: string | null; paymentMethod?: string | null }): boolean {
  return o.status === "canceled" || o.paymentStatus === "refunded" || !!o.houseAccountId || o.paymentMethod === "house-account";
}

/** What was collected for the flowers: no tax, no tip, no delivery actually charged. */
export function commissionBaseCents(o: {
  totalCents: number;
  taxCents: number;
  deliveryCents: number;
  tipCents: number;
  freeDeliveryDiscountCents: number;
}): number {
  const deliveryCharged = Math.max(0, o.deliveryCents - o.freeDeliveryDiscountCents);
  return Math.max(0, o.totalCents - o.taxCents - o.tipCents - deliveryCharged);
}
