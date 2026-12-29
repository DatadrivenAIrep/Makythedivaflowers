import { requireAdmin } from "@/lib/admin-auth";
import { detailResponse, domainError, invalidBody, readBody, unauthorized } from "@/lib/funeral-partner-http";
import { addPerson } from "@/lib/partner-people";
import { personBody } from "@/schemas/funeral-partner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!requireAdmin(req)) return unauthorized();
  const { id } = await ctx.params;
  const body = await readBody(req, personBody);
  if (!body) return invalidBody();
  try {
    addPerson(id, body);
  } catch (e) {
    return domainError(e);
  }
  return detailResponse(id);
}
