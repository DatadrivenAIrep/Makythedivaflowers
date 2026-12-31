import { NextResponse } from "next/server";
import { withPortal } from "@/lib/partner-portal-http";
import { portalCatalog } from "@/lib/partner-request-view";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }): Promise<Response> {
  return withPortal(req, (await ctx.params).slug, () => NextResponse.json({ items: portalCatalog() }));
}
