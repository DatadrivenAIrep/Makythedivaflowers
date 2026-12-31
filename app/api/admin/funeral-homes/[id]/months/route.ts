import { requireAdmin } from "@/lib/admin-auth";
import { closeMonth } from "@/lib/commission-statements";
import { detailResponse, domainError, invalidBody, readBody, unauthorized } from "@/lib/funeral-partner-http";
import { shopDateStr } from "@/lib/tv-slots";
import { monthBody } from "@/schemas/funeral-partner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!requireAdmin(req)) return unauthorized();
  const { id } = await ctx.params;
  const body = await readBody(req, monthBody);
  if (!body) return invalidBody();
  try {
    closeMonth(id, body.month, shopDateStr(new Date()), "maky", body.expectedTotalCents);
  } catch (e) {
    return domainError(e);
  }
  return detailResponse(id, 201);
}
