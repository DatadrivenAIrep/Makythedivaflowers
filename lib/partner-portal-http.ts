// The door of the portal's data routes. A handler answers only with what
// partner-portal-view or partner-request-view give, or a document: `home` is the
// whole partner record (W-9, internal notes) and is never serialized.
import "server-only";
import { domainError, errorResponse, notFound } from "@/lib/funeral-partner-http";
import { partnerPhone, portalAccess } from "@/lib/partner-auth";
import { personFor } from "@/lib/partner-people";
import { getRequestByCode, type PartnerRequest } from "@/lib/partner-requests";
import { rateLimit } from "@/lib/rate-limit";
import { shopDateStr } from "@/lib/tv-slots";
import type { Partner, PartnerPerson } from "@/types/funeral-partner";

export async function withPortal(
  req: Request,
  slug: string,
  handler: (home: Partner, today: string, phone: string) => Response | Promise<Response>,
): Promise<Response> {
  let res: Response;
  try {
    const today = shopDateStr(new Date());
    const access = portalAccess(partnerPhone(req), slug, today);
    if (access.ok) res = await handler(access.home, today, access.phone);
    else res = access.reason === "signed_out" ? errorResponse("signed_out", 401) : notFound();
  } catch (e) {
    // Never the message: it can carry what was being read.
    const frames = e instanceof Error ? e.stack?.split("\n").filter((l) => l.startsWith("    at ")).join("\n") : "";
    const code = (e as { code?: unknown } | null)?.code;
    const what = [e instanceof Error ? e.name : "unknown", typeof code === "string" && code].filter(Boolean).join(" ");
    // The code of a request is the family's link.
    const path = new URL(req.url).pathname.replace(/\/requests\/[^/]+/, "/requests/[code]");
    console.error(`[partner-portal] ${path}: ${what}\n${frames}`);
    res = errorResponse("server_error", 500);
  }
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}

/** The same door, for what is done in someone's name: a rule that says no answers with its code. */
export function withPortalPerson(
  req: Request,
  slug: string,
  handler: (home: Partner, person: PartnerPerson) => Promise<Response>,
): Promise<Response> {
  return withPortal(req, slug, async (home, _today, phone) => {
    const person = personFor(home.id, phone);
    if (!person) return errorResponse("signed_out", 401);
    try {
      return await handler(home, person);
    } catch (e) {
      return domainError(e);
    }
  });
}

/** Another home's request answers like one that does not exist. */
export function homeRequest(home: Partner, code: string): PartnerRequest | null {
  const request = getRequestByCode(code);
  return request?.homeId === home.id ? request : null;
}

/** 10 every 15 minutes for each person, counted apart for each action. Null while there is room. */
export function personLimit(action: "create" | "resend", person: PartnerPerson): Response | null {
  const { ok } = rateLimit(`partner-request-${action}:${person.id}`, { max: 10, windowMs: 15 * 60_000 });
  return ok ? null : errorResponse("rate_limited", 429);
}
