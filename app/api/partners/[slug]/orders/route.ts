import { NextResponse } from "next/server";
import { invalidBody } from "@/lib/funeral-partner-http";
import { withPortal } from "@/lib/partner-portal-http";
import { portalOrders } from "@/lib/partner-portal-view";
import { portalOrderFilter } from "@/schemas/partner-portal";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }): Promise<Response> {
  return withPortal(req, (await ctx.params).slug, (home, today) => {
    const query = new URL(req.url).searchParams;
    const parsed = portalOrderFilter.safeParse({
      month: query.get("month") ?? undefined,
      status: query.get("status") ?? undefined,
    });
    return parsed.success ? NextResponse.json(portalOrders(home, today, parsed.data)) : invalidBody();
  });
}
