import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { appendChunk, completeUpload, getUploadEventId, MAX_CHUNK_BYTES } from "@/lib/event-files";
import { uploadError } from "../../upload-error";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string; uploadId: string }> };

/** One part, as the raw request body. */
export async function PUT(req: Request, ctx: Ctx): Promise<Response> {
  if (!requireAdmin(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, uploadId } = await ctx.params;
  if (getUploadEventId(uploadId) !== id) return uploadError("not_found");
  const index = new URL(req.url).searchParams.get("index") ?? "";
  if (!/^\d+$/.test(index)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  // Refuse on the declared length first, so an oversized body is never read.
  if (Number(req.headers.get("content-length")) > MAX_CHUNK_BYTES) return uploadError("too_large");
  const data = Buffer.from(await req.arrayBuffer());
  if (data.length > MAX_CHUNK_BYTES) return uploadError("too_large");
  const result = appendChunk(uploadId, Number(index), data);
  if (!result.ok) return uploadError(result.error);
  return NextResponse.json({ receivedBytes: result.receivedBytes });
}

/** All parts are in: turn the upload into a file of the event. */
export async function POST(req: Request, ctx: Ctx): Promise<Response> {
  if (!requireAdmin(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, uploadId } = await ctx.params;
  if (getUploadEventId(uploadId) !== id) return uploadError("not_found");
  const result = completeUpload(uploadId);
  if (!result.ok) return uploadError(result.error);
  const url = `/api/admin/event-files/${result.file.token}`;
  return NextResponse.json({ file: result.file, url }, { status: 201 });
}
