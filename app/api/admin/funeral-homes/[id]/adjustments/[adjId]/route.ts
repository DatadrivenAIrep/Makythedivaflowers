import { requireAdmin } from "@/lib/admin-auth";
import { removeAdjustment } from "@/lib/commission-statements";
import { detailResponse, domainError, unauthorized } from "@/lib/funeral-partner-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string; adjId: string }> }): Promise<Response> {
  if (!requireAdmin(req)) return unauthorized();
  const { id, adjId } = await ctx.params;
  try {
    removeAdjustment(adjId, id);
  } catch (e) {
    return domainError(e);
  }
  return detailResponse(id);
}
