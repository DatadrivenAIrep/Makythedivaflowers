import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { deleteItemFiles } from "@/lib/event-files";
import { applyEventOp, getEvent, type EventOp } from "@/lib/event-storage";
import { eventOpSchema } from "@/schemas/event-admin";

export const runtime = "nodejs";

/**
 * Pieces an op is about to remove, looked up inside this event only: an op that
 * will answer not_found must not delete anybody's files.
 */
function removedItemIds(eventId: string, op: EventOp): string[] {
  if (op.op !== "item.remove" && op.op !== "section.remove") return [];
  const sections = getEvent(eventId)?.sections ?? [];
  const items =
    op.op === "item.remove"
      ? sections.flatMap((s) => s.items).filter((i) => i.id === op.id)
      : (sections.find((s) => s.id === op.id)?.items ?? []);
  return items.map((i) => i.id);
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!requireAdmin(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const parsed = eventOpSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  // Files first: removing the piece drops the rows that locate them.
  for (const itemId of removedItemIds(id, parsed.data)) deleteItemFiles(itemId);
  const result = applyEventOp(id, parsed.data);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.error === "not_found" ? 404 : 400 });
  }
  return NextResponse.json({ event: result.sheet });
}
