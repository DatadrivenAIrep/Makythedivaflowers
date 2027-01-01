import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { domainError, invalidBody, notFound, readBody, unauthorized } from "@/lib/funeral-partner-http";
import { parseThreadKey, replyToThread, type Thread } from "@/lib/partner-chat";
import { messageInputSchema } from "@/schemas/partner-message";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const replySchema = messageInputSchema.omit({ about: true });

/** Next may hand the key over with its `:` still encoded. */
function threadOf(key: string): Thread | null {
  try {
    return parseThreadKey(decodeURIComponent(key));
  } catch {
    return null;
  }
}

/** Only a funeral home's thread can be answered from here: any other conversation is a 404. */
export async function POST(req: Request, ctx: { params: Promise<{ key: string }> }): Promise<Response> {
  if (!requireAdmin(req)) return unauthorized();
  const thread = threadOf((await ctx.params).key);
  if (!thread) return notFound();
  const input = await readBody(req, replySchema);
  if (!input) return invalidBody();
  try {
    return NextResponse.json(await replyToThread(thread, input));
  } catch (e) {
    return domainError(e);
  }
}
