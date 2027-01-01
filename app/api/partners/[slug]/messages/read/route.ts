import { NextResponse } from "next/server";
import { invalidBody, readBody } from "@/lib/funeral-partner-http";
import { markThreadRead, unreadFor } from "@/lib/partner-chat";
import { withPortal } from "@/lib/partner-portal-http";
import { messagesReadSchema } from "@/schemas/partner-message";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Answers with what is still unread, the same number the summary gives. */
export async function POST(req: Request, ctx: { params: Promise<{ slug: string }> }): Promise<Response> {
  return withPortal(req, (await ctx.params).slug, async (home, _today, phone) => {
    const input = await readBody(req, messagesReadSchema);
    if (!input) return invalidBody();
    const thread = { homeId: home.id, phone };
    markThreadRead(thread, "home", input.upTo);
    return NextResponse.json({ unreadMessages: unreadFor(thread) });
  });
}
