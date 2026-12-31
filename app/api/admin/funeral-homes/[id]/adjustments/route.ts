import { requireAdmin } from "@/lib/admin-auth";
import { addAdjustment } from "@/lib/commission-statements";
import { detailResponse, domainError, invalidBody, readBody, unauthorized } from "@/lib/funeral-partner-http";
import { adjustmentBody } from "@/schemas/funeral-partner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!requireAdmin(req)) return unauthorized();
  const { id } = await ctx.params;
  const body = await readBody(req, adjustmentBody);
  if (!body) return invalidBody();
  try {
    addAdjustment(id, body, "maky");
  } catch (e) {
    return domainError(e);
  }
  return detailResponse(id);
}
