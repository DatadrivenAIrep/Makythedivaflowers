import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { updateMaterial } from "@/lib/material-storage";
import { materialPatchSchema } from "@/schemas/event-admin";

export const runtime = "nodejs";

const STATUS = { not_found: 404, duplicate: 409, in_use: 409, invalid: 400 } as const;

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!requireAdmin(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const parsed = materialPatchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const result = updateMaterial(id, parsed.data);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: STATUS[result.error] });
  return NextResponse.json({ material: result.material });
}
