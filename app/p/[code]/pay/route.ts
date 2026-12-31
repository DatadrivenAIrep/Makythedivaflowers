import { openCheckout, type PayStep } from "@/lib/partner-request-checkout";
import { buildRequestPage, requestNotFoundPage } from "@/lib/partner-request-html";
import { chosenLocale, findRequest, htmlResponse, seeOther } from "@/lib/partner-request-page-http";
import { RequestError } from "@/lib/partner-requests";
import { errorCode } from "@/lib/partner-sms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }): Promise<Response> {
  const request = findRequest((await ctx.params).code);
  if (!request) return htmlResponse(requestNotFoundPage(), 404);
  const lang = chosenLocale(new URL(req.url).searchParams);
  let step: PayStep;
  try {
    step = await openCheckout(request.id);
  } catch (e) {
    // Stripe's own failures are already in the log.
    if (!(e instanceof RequestError)) {
      console.error(JSON.stringify({ event: "partner_request_pay_failed", requestId: request.id, error: errorCode(e) }));
    }
    return htmlResponse(await buildRequestPage(request, { locale: lang ?? request.payer.locale, payFailed: true }), 502);
  }
  return seeOther(step.kind === "pay" ? step.url : `/p/${request.code}${lang ? `?lang=${lang}` : ""}`);
}
