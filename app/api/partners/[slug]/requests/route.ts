import { NextResponse } from "next/server";
import { errorResponse, invalidBody } from "@/lib/funeral-partner-http";
import { personLimit, withPortal, withPortalPerson } from "@/lib/partner-portal-http";
import { sendRequestLink } from "@/lib/partner-request-sms";
import { portalRequest, portalRequests } from "@/lib/partner-request-view";
import { createRequest, priceRequest, type PartnerRequest } from "@/lib/partner-requests";
import { errorCode } from "@/lib/partner-sms";
import { requestInputSchema, requestQuoteSchema } from "@/schemas/partner-request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ slug: string }> };

export async function GET(req: Request, ctx: Context): Promise<Response> {
  return withPortal(req, (await ctx.params).slug, (home) => NextResponse.json({ requests: portalRequests(home.id) }));
}

/** With `quote: true`, only what it would cost. Otherwise it creates the request and texts the family. */
export async function POST(req: Request, ctx: Context): Promise<Response> {
  return withPortalPerson(req, (await ctx.params).slug, async (home, person) => {
    const body: unknown = isJson(req) ? await req.json().catch(() => null) : null;
    if ((body as { quote?: unknown } | null)?.quote === true) {
      const quote = requestQuoteSchema.safeParse(body);
      if (!quote.success) return invalidBody();
      if (home.status !== "active") return errorResponse("not_active", 409);
      return NextResponse.json(priceRequest(quote.data.lines, quote.data.zip).totals);
    }
    const input = requestInputSchema.safeParse(body);
    if (!input.success) return invalidBody();
    const limited = personLimit("create", person);
    if (limited) return limited;
    const { request, created } = createRequest(home, person.id, input.data);
    if (!created) return NextResponse.json({ request: portalRequest(request) });
    return NextResponse.json({ request: portalRequest(request, await firstSend(request, person.id)) }, { status: 201 });
  });
}

const isJson = (req: Request) =>
  req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() === "application/json";

/** The request already exists, so nothing that fails here may read as if it did not. */
async function firstSend(request: PartnerRequest, actor: string) {
  try {
    return await sendRequestLink(request.id, actor);
  } catch (e) {
    console.error(JSON.stringify({ event: "partner_request_send_failed", requestId: request.id, error: errorCode(e) }));
    return undefined;
  }
}
