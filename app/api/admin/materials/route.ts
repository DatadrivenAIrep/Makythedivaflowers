import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { findOrCreateMaterial, listMaterialsWithUsage, searchMaterials } from "@/lib/material-storage";
import { materialCreateSchema, materialKindSchema } from "@/schemas/event-admin";

export const runtime = "nodejs";

/** `?usage=1` is the whole list with usage counts; otherwise a search by `q` and `kind`. */
export async function GET(req: Request): Promise<Response> {
  if (!requireAdmin(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const params = new URL(req.url).searchParams;
  if (params.get("usage") === "1") return NextResponse.json({ materials: listMaterialsWithUsage() });
  const kind = materialKindSchema.optional().safeParse(params.get("kind") || undefined);
  if (!kind.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  return NextResponse.json({ materials: searchMaterials({ q: params.get("q") ?? undefined, kind: kind.data }) });
}

export async function POST(req: Request): Promise<Response> {
  if (!requireAdmin(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const parsed = materialCreateSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  return NextResponse.json(findOrCreateMaterial(parsed.data));
}
