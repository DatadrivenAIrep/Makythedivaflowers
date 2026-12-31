import { invalidBody, notFound } from "@/lib/funeral-partner-http";
import { withPortal } from "@/lib/partner-portal-http";
import { referralQrResponse } from "@/lib/referral-qr";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }): Promise<Response> {
  return withPortal(req, (await ctx.params).slug, (home) => {
    const format = new URL(req.url).searchParams.get("format") ?? "png";
    if (format !== "png" && format !== "svg") return invalidBody();
    return home.slug ? referralQrResponse(home.slug, format) : notFound();
  });
}
