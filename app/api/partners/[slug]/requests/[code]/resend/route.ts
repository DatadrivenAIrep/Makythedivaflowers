import { NextResponse } from "next/server";
import { notFound } from "@/lib/funeral-partner-http";
import { homeRequest, personLimit, withPortalPerson } from "@/lib/partner-portal-http";
import { attemptRequestLink } from "@/lib/partner-request-sms";
import { portalRequest } from "@/lib/partner-request-view";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ slug: string; code: string }> }): Promise<Response> {
  const { slug, code } = await ctx.params;
  return withPortalPerson(req, slug, async (home, person) => {
    // Failed sends use up no resend, so only this stops endless taps.
    const limited = personLimit("resend", person);
    if (limited) return limited;
    const request = homeRequest(home, code);
    if (!request) return notFound();
    const { state, sent } = await attemptRequestLink(request.id, person.id);
    // Read again: it may have been paid or canceled meanwhile.
    return NextResponse.json({ request: portalRequest(homeRequest(home, code) ?? request, state), sent });
  });
}
