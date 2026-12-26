import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { deleteEventFile } from "@/lib/event-files";

export const runtime = "nodejs";

export async function DELETE(
  req: Request,
  ctx: { params: Promise<{ id: string; fileId: string }> },
): Promise<Response> {
  if (!requireAdmin(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, fileId } = await ctx.params;
  return NextResponse.json({ deleted: deleteEventFile(id, fileId) });
}
