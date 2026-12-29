import { NextResponse } from "next/server";
import { getActivePartnerBySlug } from "@/lib/funeral-partners";
import { readReferral } from "@/lib/referral-cookie";
import { rememberReferral } from "@/lib/referral-link";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Where this browser's referral link delivers, to prefill the checkout. Public:
 * only what a delivery needs, never the status, terms, notes or contact.
 */
export async function GET(req: Request): Promise<Response> {
  let home = null;
  try {
    const click = readReferral(req.headers.get("cookie"), new Date());
    const partner = click && getActivePartnerBySlug(click.slug);
    if (partner) home = { name: partner.name, phone: partner.phone ?? null, address: partner.address };
  } catch (e) {
    console.error(JSON.stringify({ event: "referral_lookup_failed", error: String(e) }));
  }
  return NextResponse.json({ home }, { headers: { "Cache-Control": "private, no-store" } });
}

/** Sent by a funeral home's page when it opens: see rememberReferral. */
export async function POST(req: Request): Promise<Response> {
  const body = (await req.json().catch(() => null)) as { slug?: unknown } | null;
  return rememberReferral(req, typeof body?.slug === "string" ? body.slug : "");
}
