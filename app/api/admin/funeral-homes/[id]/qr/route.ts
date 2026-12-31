import { requireAdmin } from "@/lib/admin-auth";
import { qrPng, qrSvg } from "@/lib/digital-card-qr";
import { errorResponse, invalidBody, notFound, unauthorized } from "@/lib/funeral-partner-http";
import { getPartner } from "@/lib/funeral-partners";
import { referralQrUrl } from "@/lib/referral-link";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The standard four modules: it gets pasted onto flyers of any colour.
const QUIET_ZONE = 4;
// The library rounds down, so asking for exactly 1024 can give 1023.
const PNG_WIDTH = 2048;

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!requireAdmin(req)) return unauthorized();
  const format = new URL(req.url).searchParams.get("format") ?? "png";
  if (format !== "png" && format !== "svg") return invalidBody();
  const partner = getPartner((await ctx.params).id);
  if (!partner) return notFound();
  if (!partner.slug) return errorResponse("slug_missing", 409);

  const url = referralQrUrl(partner.slug);
  const file = format === "png" ? new Uint8Array(await qrPng(url, QUIET_ZONE, PNG_WIDTH)) : await qrSvg(url, QUIET_ZONE);
  return new Response(file, {
    headers: {
      "Content-Type": format === "png" ? "image/png" : "image/svg+xml",
      "Content-Disposition": `attachment; filename="qr-${partner.slug}.${format}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
