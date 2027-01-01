import { NextResponse } from "next/server";
import { conversationKey } from "@/lib/conversation-key";
import { conversationThread } from "@/lib/conversation-storage";

export const runtime = "nodejs";

const NONE = { conversation: null, thread: [] };

export async function GET(_req: Request, ctx: { params: Promise<{ key: string }> }): Promise<Response> {
  const key = conversationKey((await ctx.params).key);
  const { conversation, thread } = key === null ? NONE : conversationThread(key);
  if (!conversation && thread.length === 0) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ conversation, thread });
}
