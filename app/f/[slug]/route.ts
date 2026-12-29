// A funeral home's link for its website. Outside the locale tree and excluded
// from the proxy matcher, like /c/[code].
import { followReferral } from "@/lib/referral-link";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }): Promise<Response> {
  const { slug } = await ctx.params;
  return followReferral(req, slug, "web");
}
