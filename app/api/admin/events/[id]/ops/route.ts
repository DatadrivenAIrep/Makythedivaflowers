import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { withTransaction } from "@/lib/db-tx";
import { detachItemFiles, unlinkFiles } from "@/lib/event-files";
import { applyEventOp, getEvent, type EventOp, type OpError } from "@/lib/event-storage";
import { eventOpSchema } from "@/schemas/event-admin";

export const runtime = "nodejs";

const STATUS: Record<OpError, number> = { not_found: 404, invalid: 400, stale: 409 };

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
  // The files go only after the commit, so a failed write never leaves a piece without its photos.
  const { result, orphans } = withTransaction(() => {
    const itemIds = removedItemIds(id, parsed.data);
    const result = applyEventOp(id, parsed.data);
    return { result, orphans: result.ok ? itemIds.flatMap(detachItemFiles) : [] };
  });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: STATUS[result.error] });
  unlinkFiles(orphans);
  return NextResponse.json({ event: result.sheet });
}
