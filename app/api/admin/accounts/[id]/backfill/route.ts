import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-auth";
import { backfillAccountOrders, BackfillError } from "@/lib/house-account-backfill";

export const runtime = "nodejs";

const body = z.object({
  batch: z.string(),
  orders: z.array(z.object({
    date: z.string(),
    items: z.array(z.object({ title: z.string().max(80), qty: z.number().int(), unitCents: z.number().int() })).max(10),
    deliveryCents: z.number().int().optional(),
  })).min(1).max(200),
  issueStatement: z.boolean().optional(),
  holdSends: z.boolean().optional(),
  dryRun: z.boolean().optional(),
});

/**
 * Load historical (paper) orders onto a house account with their real dates.
 * Sends no SMS/email and prints nothing. See lib/house-account-backfill.ts.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!requireAdmin(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_body", details: parsed.error.flatten() }, { status: 400 });
  try {
    const result = await backfillAccountOrders(id, parsed.data);
    return NextResponse.json(result, { status: result.dryRun ? 200 : 201 });
  } catch (e) {
    if (e instanceof BackfillError) {
      const status = e.message === "account_not_found" ? 404 : e.message === "batch_already_loaded" ? 409 : 400;
      return NextResponse.json({ error: e.message }, { status });
    }
    throw e;
  }
}
