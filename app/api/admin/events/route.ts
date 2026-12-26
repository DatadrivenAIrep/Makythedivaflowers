import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { storageUsage } from "@/lib/event-files";
import { createEvent, listEvents } from "@/lib/event-storage";
import { eventCreateSchema } from "@/schemas/event-admin";

export const runtime = "nodejs";

export async function GET(req: Request): Promise<Response> {
  if (!requireAdmin(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const q = new URL(req.url).searchParams.get("q") ?? undefined;
  return NextResponse.json({ events: listEvents({ q }), usage: storageUsage() });
}

export async function POST(req: Request): Promise<Response> {
  if (!requireAdmin(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const parsed = eventCreateSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  return NextResponse.json({ event: createEvent(parsed.data) }, { status: 201 });
}
