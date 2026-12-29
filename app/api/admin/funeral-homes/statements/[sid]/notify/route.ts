import { requireAdmin } from "@/lib/admin-auth";
import { getStatement } from "@/lib/commission-statements";
import { detailResponse, domainError, invalidBody, notFound, readBody, unauthorized } from "@/lib/funeral-partner-http";
import { notifyStatement } from "@/lib/partner-notices";
import { noticeBody } from "@/schemas/funeral-partner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Answers with the home as it now is, plus what came of the notice: `notified`. */
export async function POST(req: Request, ctx: { params: Promise<{ sid: string }> }): Promise<Response> {
  if (!requireAdmin(req)) return unauthorized();
  const { sid } = await ctx.params;
  const body = await readBody(req, noticeBody);
  if (!body) return invalidBody();
  const statement = getStatement(sid);
  if (!statement) return notFound();
  try {
    const notified = await notifyStatement(sid, new Date(), body.personIds);
    return detailResponse(statement.homeId, 200, { notified });
  } catch (e) {
    return domainError(e);
  }
}
