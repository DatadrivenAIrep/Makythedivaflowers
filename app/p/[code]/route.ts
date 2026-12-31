// Public, unguessable-code page where a family reviews what the funeral home
// chose. Outside the locale tree and excluded from the proxy matcher, like
// /s/[code]. Looking at it never calls Stripe: only the button does.
import { buildRequestPage, requestNotFoundPage } from "@/lib/partner-request-html";
import { chosenLocale, findRequest, htmlResponse } from "@/lib/partner-request-page-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ code: string }> }): Promise<Response> {
  const request = findRequest((await ctx.params).code);
  if (!request) return htmlResponse(requestNotFoundPage(), 404);
  const query = new URL(req.url).searchParams;
  return htmlResponse(await buildRequestPage(request, {
    locale: chosenLocale(query) ?? request.payer.locale,
    justPaid: query.get("paid") === "1",
    reloads: Number.parseInt(query.get("n") ?? "", 10) || 0,
  }), 200);
}
