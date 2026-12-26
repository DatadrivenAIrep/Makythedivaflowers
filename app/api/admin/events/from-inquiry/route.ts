import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { createEventFromInquiry } from "@/lib/event-storage";
import { eventFromInquirySchema } from "@/schemas/event-admin";

export const runtime = "nodejs";

/** Returns the inquiry's sheet, creating it the first time. */
export async function POST(req: Request): Promise<Response> {
  if (!requireAdmin(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const parsed = eventFromInquirySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const event = createEventFromInquiry(parsed.data.inquiryId);
  if (!event) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ event });
}
