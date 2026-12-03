import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-auth";
import { removeMistakenEntries } from "@/lib/house-account-ledger";

export const runtime = "nodejs";
const body = z.object({ entryIds: z.array(z.string()).min(1).max(20) });

/** Delete mistaken (test) ledger entries; see removeMistakenEntries for the guards. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!requireAdmin(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  try {
    return NextResponse.json(removeMistakenEntries(id, parsed.data.entryIds));
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: msg }, { status: msg === "account_not_found" || msg === "entry_not_found" ? 404 : 409 });
  }
}
