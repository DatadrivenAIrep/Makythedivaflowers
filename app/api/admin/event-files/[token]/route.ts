import fs from "node:fs";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { getEventFileByToken } from "@/lib/event-files";
import { parseRange } from "@/lib/http-range";

export const runtime = "nodejs";

/** The uploaded name is untrusted: plain ASCII for `filename`, percent-encoded UTF-8 for `filename*`. */
function attachment(originalName: string): string {
  const ascii = originalName.replace(/[^\x20-\x7e]|["\\]/g, "").trim() || "archivo";
  // The round trip replaces a half surrogate pair, which encodeURIComponent would throw on.
  const encoded = encodeURIComponent(Buffer.from(originalName, "utf8").toString("utf8")).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

export async function GET(req: Request, ctx: { params: Promise<{ token: string }> }): Promise<Response> {
  if (!requireAdmin(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { token } = await ctx.params;
  const found = getEventFileByToken(token);
  if (!found) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const { file, path } = found;

  const range = parseRange(req.headers.get("range"), file.bytes);
  if (range.kind === "unsatisfiable") {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${file.bytes}` } });
  }
  const { start, end } = range.kind === "partial" ? range : { start: 0, end: file.bytes - 1 };

  const download =
    file.mime === "application/pdf" || new URL(req.url).searchParams.get("download") === "1";
  const headers = new Headers({
    "Content-Type": file.mime,
    "Content-Length": String(end - start + 1),
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, max-age=3600",
    "Content-Disposition": download ? attachment(file.originalName) : "inline",
  });
  if (range.kind === "partial") headers.set("Content-Range", `bytes ${start}-${end}/${file.bytes}`);

  // Next answers HEAD with this handler too; do not open a stream nobody will drain.
  const body =
    req.method === "HEAD"
      ? null
      : (Readable.toWeb(fs.createReadStream(path, { start, end })) as ReadableStream<Uint8Array>);
  return new Response(body, { status: range.kind === "partial" ? 206 : 200, headers });
}
