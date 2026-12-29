import { buildCommissionStatementHtml } from "@/lib/commission-statement-html";
import { getStatement } from "@/lib/commission-statements";
import { invalidBody, notFound } from "@/lib/funeral-partner-http";
import { withPortal } from "@/lib/partner-portal-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ slug: string; sid: string }> }): Promise<Response> {
  const { slug, sid } = await ctx.params;
  return withPortal(req, slug, async (home) => {
    const locale = new URL(req.url).searchParams.get("locale") ?? "en";
    if (locale !== "en" && locale !== "es") return invalidBody();
    const statement = getStatement(sid);
    // Another home's report answers like one that does not exist.
    if (!statement || statement.homeId !== home.id) return notFound();
    return new Response(await buildCommissionStatementHtml(statement, home, locale), {
      headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex, nofollow" },
    });
  });
}
