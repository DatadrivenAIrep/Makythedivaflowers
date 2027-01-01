// Answers shared by the panel's funeral home routes. Each route still checks the session itself.
import "server-only";
import { NextResponse } from "next/server";
import type { z } from "zod";
import { CommissionError } from "@/lib/commission-statements";
import { getPartnerDetail } from "@/lib/funeral-partner-overview";
import { PartnerError } from "@/lib/funeral-partners";
import { ChatError } from "@/lib/partner-chat";
import { NoticeError } from "@/lib/partner-notices";
import { PeopleError } from "@/lib/partner-people";
import { RequestError, getRequest, type PartnerRequest } from "@/lib/partner-requests";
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
  // The shop has texts turned off: nothing about this home is wrong.
  if (e instanceof NoticeError && e.code === "sms_disabled") return errorResponse(e.code, 503);
  // Nobody knows yet whether the family paid.
  if (e instanceof RequestError && e.code === "stripe_unavailable") return errorResponse(e.code, 503);
  if (e instanceof RequestError && e.code === "rate_limited") return errorResponse(e.code, 429);
  if (e instanceof ChatError) {
    return errorResponse(e.code, { not_found: 404, no_access: 409, rate_limited: 429, empty: 400, too_long: 400 }[e.code]);
  }
  if (!(e instanceof PartnerError || e instanceof ReferralError || e instanceof CommissionError || e instanceof PeopleError || e instanceof NoticeError || e instanceof RequestError)) {
    throw e;
  }
  // A referral body naming an unknown home is a refusal, not a missing page.
  const missing =
    e.code === "not_found" || e.code === "order_not_found" ||
    e.code === "person_not_found" ||
    ((e instanceof PartnerError || e instanceof PeopleError) && e.code === "partner_not_found");
  return errorResponse(e.code, missing ? 404 : 409);
}

/** Another home's request answers like one that does not exist. */
export function requestOf(homeId: string, requestId: string): PartnerRequest | null {
  const request = getRequest(requestId);
  return request?.homeId === homeId ? request : null;
}

/** `extra` tells what the request did, beside the home as it now is. */
export function detailResponse(id: string, status = 200, extra: Record<string, unknown> = {}): Response {
  const detail = getPartnerDetail(id, shopDateStr(new Date()));
  return detail ? NextResponse.json({ ...detail, ...extra }, { status }) : notFound();
}
