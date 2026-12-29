import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { domainError, invalidBody, readBody, unauthorized } from "@/lib/funeral-partner-http";
import { getOrder } from "@/lib/order-storage";
import { referralView, setReferral } from "@/lib/referral-storage";
import { referralPatch } from "@/schemas/funeral-partner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!requireAdmin(req)) return unauthorized();
  const { id } = await ctx.params;
  const body = await readBody(req, referralPatch);
  if (!body) return invalidBody();
  try {
    await setReferral({ orderId: id, ...body, actor: "maky" });
  } catch (e) {
    return domainError(e);
  }
  const order = await getOrder(id);
  return NextResponse.json({ referral: order ? referralView(order) : null });
}
