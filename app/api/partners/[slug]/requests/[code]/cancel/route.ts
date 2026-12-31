import { NextResponse } from "next/server";
import { errorResponse, notFound } from "@/lib/funeral-partner-http";
import { homeRequest, withPortalPerson } from "@/lib/partner-portal-http";
import { cancelRequest } from "@/lib/partner-request-checkout";
import { portalRequest } from "@/lib/partner-request-view";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ slug: string; code: string }> }): Promise<Response> {
  const { slug, code } = await ctx.params;
  return withPortalPerson(req, slug, async (home, person) => {
    const request = homeRequest(home, code);
    if (!request) return notFound();
    if (await cancelRequest(request.id, person.id) === "paid") return errorResponse("already_paid", 409);
    return NextResponse.json({ request: portalRequest(homeRequest(home, code) ?? request) });
  });
}
