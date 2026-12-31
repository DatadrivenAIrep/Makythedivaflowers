import { buildCommissionStatementHtml } from "@/lib/commission-statement-html";
import { getStatement } from "@/lib/commission-statements";
import { invalidBody, notFound } from "@/lib/funeral-partner-http";
import { withPortal } from "@/lib/partner-portal-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ slug: string; sid: string }> }): Promise<Response> {
  const { slug, sid } = await ctx.params;
  const locale = new URL(req.url).searchParams.get("locale") ?? "en";
  const res = await withPortal(req, slug, async (home) => {
    if (locale !== "en" && locale !== "es") return invalidBody();
    const statement = getStatement(sid);
    // Another home's report answers like one that does not exist.
    if (!statement || statement.homeId !== home.id) return notFound();
    return new Response(await buildCommissionStatementHtml(statement, home, locale), {
      headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex, nofollow" },
    });
  });
  // It opens in its own tab: there, JSON is all the person would see.
  if (res.status !== 401 || !req.headers.get("accept")?.includes("text/html")) return res;
  const portal = `/${locale === "es" ? "es" : "en"}/partners`;
  res.headers.delete("content-type");
  // A relative address: behind the host's proxy, req.url is not the public one.
  res.headers.set("Location", `${portal}?next=${encodeURIComponent(`${portal}/${slug}/reports`)}`);
  return new Response(null, { status: 303, headers: res.headers });
}
