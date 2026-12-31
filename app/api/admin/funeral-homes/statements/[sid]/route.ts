import { requireAdmin } from "@/lib/admin-auth";
import { getStatement, markStatementPaid, unmarkStatementPaid, voidStatement } from "@/lib/commission-statements";
import { detailResponse, domainError, invalidBody, notFound, readBody, unauthorized } from "@/lib/funeral-partner-http";
import { statementPatch } from "@/schemas/funeral-partner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(req: Request, ctx: { params: Promise<{ sid: string }> }): Promise<Response> {
  if (!requireAdmin(req)) return unauthorized();
  const { sid } = await ctx.params;
  const body = await readBody(req, statementPatch);
  if (!body) return invalidBody();
  const statement = getStatement(sid);
  if (!statement) return notFound();
  try {
    if (body.action === "pay") markStatementPaid(sid, body);
    else if (body.action === "unpay") unmarkStatementPaid(sid);
    else voidStatement(sid);
  } catch (e) {
    return domainError(e);
  }
  return detailResponse(statement.homeId);
}
