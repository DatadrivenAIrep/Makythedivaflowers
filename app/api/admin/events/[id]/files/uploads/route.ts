import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { beginUpload, MAX_CHUNK_BYTES } from "@/lib/event-files";
import { eventUploadBeginSchema } from "@/schemas/event-admin";
import { uploadError } from "../upload-error";

export const runtime = "nodejs";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!requireAdmin(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const parsed = eventUploadBeginSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const result = beginUpload({ eventId: id, ...parsed.data });
  if (!result.ok) return uploadError(result.error);
  return NextResponse.json({ uploadId: result.uploadId, chunkBytes: MAX_CHUNK_BYTES }, { status: 201 });
}
