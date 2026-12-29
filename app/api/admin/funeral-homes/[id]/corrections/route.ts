import { requireAdmin } from "@/lib/admin-auth";
import { getStatement, resolveCorrection } from "@/lib/commission-statements";
import { detailResponse, domainError, invalidBody, notFound, readBody, unauthorized } from "@/lib/funeral-partner-http";
import { correctionBody } from "@/schemas/funeral-partner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!requireAdmin(req)) return unauthorized();
  const { id } = await ctx.params;
  const body = await readBody(req, correctionBody);
  if (!body) return invalidBody();
  if (getStatement(body.statementId)?.homeId !== id) return notFound();
  try {
    resolveCorrection(body, "maky");
  } catch (e) {
    return domainError(e);
  }
  return detailResponse(id);
}
