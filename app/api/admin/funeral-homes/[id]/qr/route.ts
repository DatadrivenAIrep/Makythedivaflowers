import { requireAdmin } from "@/lib/admin-auth";
import { errorResponse, invalidBody, notFound, unauthorized } from "@/lib/funeral-partner-http";
import { getPartner } from "@/lib/funeral-partners";
import { referralQrResponse } from "@/lib/referral-qr";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!requireAdmin(req)) return unauthorized();
  const format = new URL(req.url).searchParams.get("format") ?? "png";
  if (format !== "png" && format !== "svg") return invalidBody();
  const partner = getPartner((await ctx.params).id);
  if (!partner) return notFound();
  if (!partner.slug) return errorResponse("slug_missing", 409);

  return referralQrResponse(partner.slug, format);
}
