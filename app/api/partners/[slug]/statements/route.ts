import { NextResponse } from "next/server";
import { withPortal } from "@/lib/partner-portal-http";
import { portalStatements } from "@/lib/partner-portal-view";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }): Promise<Response> {
  return withPortal(req, (await ctx.params).slug, (home) => NextResponse.json({ statements: portalStatements(home) }));
}
