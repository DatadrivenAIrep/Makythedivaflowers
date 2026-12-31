// The door of the portal's data routes. A handler answers only with what
// partner-portal-view gives, or a document: `home` is the whole partner record
// (W-9, internal notes) and is never serialized.
import "server-only";
import { errorResponse, notFound } from "@/lib/funeral-partner-http";
import { partnerPhone, portalAccess } from "@/lib/partner-auth";
import { shopDateStr } from "@/lib/tv-slots";
import type { Partner } from "@/types/funeral-partner";

export async function withPortal(
  req: Request,
  slug: string,
  handler: (home: Partner, today: string) => Response | Promise<Response>,
): Promise<Response> {
  let res: Response;
  try {
    const today = shopDateStr(new Date());
    const access = portalAccess(partnerPhone(req), slug, today);
    if (access.ok) res = await handler(access.home, today);
    else res = access.reason === "signed_out" ? errorResponse("signed_out", 401) : notFound();
  } catch (e) {
    // Never the message: it can carry what was being read.
    const frames = e instanceof Error ? e.stack?.split("\n").filter((l) => l.startsWith("    at ")).join("\n") : "";
    const code = (e as { code?: unknown } | null)?.code;
    const what = [e instanceof Error ? e.name : "unknown", typeof code === "string" && code].filter(Boolean).join(" ");
    console.error(`[partner-portal] ${new URL(req.url).pathname}: ${what}\n${frames}`);
    res = errorResponse("server_error", 500);
  }
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
