import { NextResponse } from "next/server";
import { z } from "zod";
import { addFuneralHome, listFuneralHomes, recentFuneralAddresses, removeFuneralHome } from "@/lib/funeral-homes";
import { PartnerError } from "@/lib/funeral-partners";
import { homeAddress, homeName, homePhone } from "@/schemas/funeral-partner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createBody = z.object({ name: homeName, phone: homePhone.optional(), address: homeAddress });
const deleteBody = z.object({ id: z.string().min(1) });

function snapshot() {
  return { homes: listFuneralHomes(), recent: recentFuneralAddresses() };
}

export async function GET(): Promise<Response> {
  return NextResponse.json(snapshot());
}

export async function POST(req: Request): Promise<Response> {
  const parsed = createBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  addFuneralHome(parsed.data);
  return NextResponse.json(snapshot(), { status: 201 });
}

export async function DELETE(req: Request): Promise<Response> {
  const parsed = deleteBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  try {
    removeFuneralHome(parsed.data.id);
  } catch (e) {
    if (e instanceof PartnerError) return NextResponse.json({ error: e.code }, { status: 409 });
    throw e;
  }
  return NextResponse.json(snapshot());
}
