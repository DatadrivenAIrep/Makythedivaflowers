import { requireAdmin } from "@/lib/admin-auth";
import { detailResponse, domainError, errorResponse, notFound, requestOf, unauthorized } from "@/lib/funeral-partner-http";
import { panelRequest } from "@/lib/funeral-partner-overview";
import { cancelRequest } from "@/lib/partner-request-checkout";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Answers with the home as it now is, plus the `request`. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string; requestId: string }> }): Promise<Response> {
  if (!requireAdmin(req)) return unauthorized();
  const { id, requestId } = await ctx.params;
  try {
    const request = requestOf(id, requestId);
    if (!request) return notFound();
    if (await cancelRequest(requestId, "maky") === "paid") return errorResponse("already_paid", 409);
    return detailResponse(id, 200, { request: panelRequest(requestOf(id, requestId) ?? request) });
  } catch (e) {
    return domainError(e);
  }
}
