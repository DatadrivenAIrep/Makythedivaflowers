// Answers shared by the panel's funeral home routes. Each route still checks the session itself.
import "server-only";
import { NextResponse } from "next/server";
import type { z } from "zod";
import { CommissionError } from "@/lib/commission-statements";
import { getPartnerDetail } from "@/lib/funeral-partner-overview";
import { PartnerError } from "@/lib/funeral-partners";
import { PeopleError } from "@/lib/partner-people";
import { ReferralError } from "@/lib/referral-storage";
import { shopDateStr } from "@/lib/tv-slots";

export const errorResponse = (error: string, status: number) => NextResponse.json({ error }, { status });
export const unauthorized = () => errorResponse("unauthorized", 401);
export const invalidBody = () => errorResponse("invalid_body", 400);
export const notFound = () => errorResponse("not_found", 404);

/** null for malformed JSON as much as for a body of the wrong shape. */
export async function readBody<S extends z.ZodType>(req: Request, schema: S): Promise<z.output<S> | null> {
  const parsed = schema.safeParse(await req.json().catch(() => undefined));
  return parsed.success ? parsed.data : null;
}

/** A missing thing is 404, a rule that says no is 409; anything else is a real failure. */
export function domainError(e: unknown): Response {
  if (!(e instanceof PartnerError || e instanceof ReferralError || e instanceof CommissionError || e instanceof PeopleError)) {
    throw e;
  }
  // A referral body naming an unknown home is a refusal, not a missing page.
  const missing =
    e.code === "not_found" || e.code === "order_not_found" ||
    e.code === "person_not_found" ||
    ((e instanceof PartnerError || e instanceof PeopleError) && e.code === "partner_not_found");
  return errorResponse(e.code, missing ? 404 : 409);
}

export function detailResponse(id: string, status = 200): Response {
  const detail = getPartnerDetail(id, shopDateStr(new Date()));
  return detail ? NextResponse.json(detail, { status }) : notFound();
}
