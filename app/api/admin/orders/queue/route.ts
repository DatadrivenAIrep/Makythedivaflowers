import { NextResponse } from "next/server";
import { getPendingQueue } from "@/lib/order-queue";
import { countDeliveriesForDate } from "@/lib/order-storage";
import { shopDateStr } from "@/lib/tv-slots";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  // The server's own clock may be in UTC, where the evening is already tomorrow.
  const date = new URL(req.url).searchParams.get("date") ?? shopDateStr(new Date());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "invalid_date" }, { status: 400 });
  }
  const [items, deliveriesToday] = await Promise.all([getPendingQueue(), countDeliveriesForDate(date)]);
  return NextResponse.json({
    items: items.map((i) => ({ orderId: i.orderId, reason: i.reason, order: i.order })),
    deliveriesToday,
    generatedAt: new Date().toISOString(),
  });
}
