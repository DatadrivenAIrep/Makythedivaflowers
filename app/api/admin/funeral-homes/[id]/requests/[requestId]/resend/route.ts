import { requireAdmin } from "@/lib/admin-auth";
import { detailResponse, domainError, notFound, requestOf, unauthorized } from "@/lib/funeral-partner-http";
import { panelRequest } from "@/lib/funeral-partner-overview";
import { attemptRequestLink } from "@/lib/partner-request-sms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Answers with the home as it now is, plus the `request` and whether this press `sent` something. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string; requestId: string }> }): Promise<Response> {
  if (!requireAdmin(req)) return unauthorized();
  const { id, requestId } = await ctx.params;
  try {
    const request = requestOf(id, requestId);
    if (!request) return notFound();
    const { state, sent } = await attemptRequestLink(requestId, "maky");
    // Read again: it may have been paid or canceled meanwhile.
    return detailResponse(id, 200, { request: panelRequest(requestOf(id, requestId) ?? request, state), sent });
  } catch (e) {
    return domainError(e);
  }
}
