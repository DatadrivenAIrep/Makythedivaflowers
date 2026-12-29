import { NextResponse } from "next/server";
import { z } from "zod";
import { invalidBody } from "@/lib/funeral-partner-http";
import { withPortal } from "@/lib/partner-portal-http";
import { portalOrders } from "@/lib/partner-portal-view";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const filter = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
  status: z.enum(["scheduled", "delivered", "void"]).optional(),
});

export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }): Promise<Response> {
  return withPortal(req, (await ctx.params).slug, (home, today) => {
    const query = new URL(req.url).searchParams;
    const parsed = filter.safeParse({
      month: query.get("month") ?? undefined,
      status: query.get("status") ?? undefined,
    });
    return parsed.success ? NextResponse.json(portalOrders(home, today, parsed.data)) : invalidBody();
  });
}
