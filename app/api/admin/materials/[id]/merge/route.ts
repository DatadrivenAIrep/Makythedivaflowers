import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { mergeMaterials } from "@/lib/material-storage";
import { materialMergeSchema } from "@/schemas/event-admin";

export const runtime = "nodejs";

/** Folds the material in the URL into `intoId`. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!requireAdmin(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const parsed = materialMergeSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const result = mergeMaterials(id, parsed.data.intoId);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.error === "not_found" ? 404 : 400 });
  }
  return NextResponse.json({ ok: true });
}
