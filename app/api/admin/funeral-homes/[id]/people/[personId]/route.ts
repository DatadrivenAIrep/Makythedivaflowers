import { requireAdmin } from "@/lib/admin-auth";
import { detailResponse, domainError, unauthorized } from "@/lib/funeral-partner-http";
import { removePerson } from "@/lib/partner-people";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string; personId: string }> }): Promise<Response> {
  if (!requireAdmin(req)) return unauthorized();
  const { id, personId } = await ctx.params;
  try {
    removePerson(id, personId);
  } catch (e) {
    return domainError(e);
  }
  return detailResponse(id);
}
