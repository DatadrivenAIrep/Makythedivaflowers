import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { unauthorized } from "@/lib/funeral-partner-http";
import { getOverview } from "@/lib/funeral-partner-overview";
import { shopDateStr } from "@/lib/tv-slots";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  if (!requireAdmin(req)) return unauthorized();
  return NextResponse.json(getOverview(shopDateStr(new Date())));
}
