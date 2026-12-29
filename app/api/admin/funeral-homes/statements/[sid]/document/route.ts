import { requireAdmin } from "@/lib/admin-auth";
import { buildCommissionStatementHtml } from "@/lib/commission-statement-html";
import { getStatement } from "@/lib/commission-statements";
import { invalidBody, notFound, unauthorized } from "@/lib/funeral-partner-http";
import { getPartner } from "@/lib/funeral-partners";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ sid: string }> }): Promise<Response> {
  if (!requireAdmin(req)) return unauthorized();
  const locale = new URL(req.url).searchParams.get("locale") ?? "en";
  if (locale !== "en" && locale !== "es") return invalidBody();
  const statement = getStatement((await ctx.params).sid);
  const partner = statement && getPartner(statement.homeId);
  if (!statement || !partner) return notFound();
  return new Response(await buildCommissionStatementHtml(statement, partner, locale), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
