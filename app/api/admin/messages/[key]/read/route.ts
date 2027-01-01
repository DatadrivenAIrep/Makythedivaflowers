import { NextResponse } from "next/server";
import { markConversationRead } from "@/lib/conversation-storage";
import { invalidBody, readBody } from "@/lib/funeral-partner-http";
import { parseThreadKey } from "@/lib/partner-chat";
import { messagesReadSchema } from "@/schemas/partner-message";

export const runtime = "nodejs";

// Admin-only: /api/admin/* is gated by proxy.ts.
/** A funeral home's thread needs `{ upTo }` in the body; any other conversation takes none. */
export async function POST(req: Request, ctx: { params: Promise<{ key: string }> }): Promise<Response> {
  const key = decodeURIComponent((await ctx.params).key);
  if (!parseThreadKey(key)) return NextResponse.json({ marked: markConversationRead(key) });
  const input = await readBody(req, messagesReadSchema);
  return input ? NextResponse.json({ marked: markConversationRead(key, input.upTo) }) : invalidBody();
}
