import { NextResponse } from "next/server";
import { errorResponse, invalidBody, readBody } from "@/lib/funeral-partner-http";
import { ChatError, readThread, sendFromHome } from "@/lib/partner-chat";
import { withPortal, withPortalPerson } from "@/lib/partner-portal-http";
import { messageInputSchema } from "@/schemas/partner-message";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ slug: string }> };

export async function GET(req: Request, ctx: Context): Promise<Response> {
  return withPortal(req, (await ctx.params).slug, (home, _today, phone) =>
    NextResponse.json({ messages: readThread({ homeId: home.id, phone }) }));
}

export async function POST(req: Request, ctx: Context): Promise<Response> {
  return withPortalPerson(req, (await ctx.params).slug, async (home, person) => {
    const input = await readBody(req, messageInputSchema);
    if (!input) return invalidBody();
    try {
      const { message, created } = sendFromHome({ homeId: home.id, phone: person.phone }, input);
      return NextResponse.json({ message }, { status: created ? 201 : 200 });
    } catch (e) {
      // 404 is for whoever has no access, and the screen takes them out. Here it is the order, or the key.
      if (e instanceof ChatError && e.code === "not_found") return errorResponse("refused", 409);
      throw e;
    }
  });
}
