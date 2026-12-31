// A request a director already sent, waiting for the family to pay. The caller
// stubs the database and fakes Date, which must be before January 8, 2027.
import { addFuneralHome } from "@/lib/funeral-homes";
import { setPartnerStatus } from "@/lib/funeral-partners";
import { addPerson } from "@/lib/partner-people";
import type { PaidSession } from "@/lib/partner-request-paid";
import { createRequest, type PartnerRequest } from "@/lib/partner-requests";
import { requestInputSchema } from "@/schemas/partner-request";
import { ROSLYN } from "./funeral-sales";

/** January 5, 10:00 in New York; the flowers are due on the 8th at 14:00. */
export const NOW = new Date("2027-01-05T15:00:00.000Z");
export const PAYER = "5165550120";
export const HEART = { productId: "p-sym-beloved-heart", variantId: "standing", qty: 1 };

export function sentRequest(over: Record<string, unknown> = {}): PartnerRequest {
  const home = setPartnerStatus(
    addFuneralHome({ name: "Funeraria Peñaranda", phone: "5165550110", address: ROSLYN }).id, "active", "2027-01-01",
  );
  const person = addPerson(home.id, { name: "Dora Ejemplo", phone: "5165550130", locale: "es" });
  return createRequest(home, person.id, requestInputSchema.parse({
    clientKey: crypto.randomUUID(), lines: [HEART], recipientName: "Rosa Ejemplo", address: ROSLYN,
    date: "2027-01-08", time: "14:00", cardMessage: "Con cariño", payerName: "Pablo Ejemplo", payerPhone: PAYER,
    payerLocale: "es", consent: true, ...over,
  }), NOW).request;
}

export function paidSession(request: PartnerRequest, over: Partial<PaidSession> = {}): PaidSession {
  return {
    id: "cs_1", payment_status: "paid", amount_total: request.totals.totalCents, payment_intent: "pi_1",
    customer_details: { email: "pablo@example.com" } as PaidSession["customer_details"],
    ...over,
  };
}
