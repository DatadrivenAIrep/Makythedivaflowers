// The same link as printed in the QR code, so a scan can be told apart.
import { followReferral } from "@/lib/referral-link";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }): Promise<Response> {
  const { slug } = await ctx.params;
  return followReferral(req, slug, "qr");
}
