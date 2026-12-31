import { requireAdmin } from "@/lib/admin-auth";
import { detailResponse, domainError, invalidBody, readBody, unauthorized } from "@/lib/funeral-partner-http";
import { savePartnerChanges } from "@/lib/funeral-partners";
import { shopDateStr } from "@/lib/tv-slots";
import { partnerPatch } from "@/schemas/funeral-partner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx): Promise<Response> {
  if (!requireAdmin(req)) return unauthorized();
  return detailResponse((await ctx.params).id);
}

export async function PATCH(req: Request, ctx: Ctx): Promise<Response> {
  if (!requireAdmin(req)) return unauthorized();
  const { id } = await ctx.params;
  const body = await readBody(req, partnerPatch);
  if (!body) return invalidBody();
  try {
    savePartnerChanges(id, body, shopDateStr(new Date()));
  } catch (e) {
    return domainError(e);
  }
  return detailResponse(id);
}
