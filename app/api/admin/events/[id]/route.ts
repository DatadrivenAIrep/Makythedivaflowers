import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { withTransaction } from "@/lib/db-tx";
import { detachEventFiles, listEventFiles, unlinkFiles } from "@/lib/event-files";
import { deleteEvent, getEvent, updateEventHeader } from "@/lib/event-storage";
import { confirmsEventName } from "@/lib/events";
import { shopDateStr } from "@/lib/tv-slots";
import { eventDeleteSchema, eventHeaderPatchSchema } from "@/schemas/event-admin";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx): Promise<Response> {
  if (!requireAdmin(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const event = getEvent(id);
  if (!event) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ event, files: listEventFiles(id), today: shopDateStr(new Date()) });
}

export async function PATCH(req: Request, ctx: Ctx): Promise<Response> {
  if (!requireAdmin(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const parsed = eventHeaderPatchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const event = updateEventHeader(id, parsed.data);
  if (!event) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ event });
}

/** The caller has to type the event's exact name. The files on disk go once the rows are gone for good. */
export async function DELETE(req: Request, ctx: Ctx): Promise<Response> {
  if (!requireAdmin(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const parsed = eventDeleteSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const event = getEvent(id);
  if (!event) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!confirmsEventName(parsed.data.confirmName, event.name)) {
    return NextResponse.json({ error: "name_mismatch" }, { status: 400 });
  }
  const { deleted, orphans } = withTransaction(() => ({ orphans: detachEventFiles(id), deleted: deleteEvent(id) }));
  unlinkFiles(orphans);
  return NextResponse.json({ deleted });
}
