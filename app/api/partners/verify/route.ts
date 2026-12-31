import { NextResponse } from "next/server";
import { z } from "zod";
import {
  checkPartnerCode,
  signPartnerSession,
  PARTNER_SESSION_COOKIE,
  PARTNER_SESSION_TTL_SECONDS,
} from "@/lib/partner-auth";
import { partnerPhone10 } from "@/lib/partner-people";
import { rateLimit, ipFromRequest } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const WINDOW_MS = 15 * 60_000;

const schema = z.object({ phone: z.string(), code: z.string().regex(/^\d{6}$/) });

function reply(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "cache-control": "private, no-store" } });
}
const limited = () => reply({ ok: false, error: "rate_limited" }, 429);
const rejected = () => reply({ ok: false, error: "code_rejected" }, 401);

export async function POST(req: Request) {
  if (!rateLimit(`partner-verify-ip:${ipFromRequest(req)}`, { max: 30, windowMs: WINDOW_MS }).ok) return limited();

  const parsed = schema.safeParse(await req.json().catch(() => null));
  const phone = parsed.success ? partnerPhone10(parsed.data.phone) : null;
  if (!parsed.success || !phone) return rejected();
  if (!rateLimit(`partner-verify:${phone}`, { max: 10, windowMs: WINDOW_MS }).ok) return limited();

  if (!checkPartnerCode(phone, parsed.data.code)) return rejected();

  const res = reply({ ok: true });
  res.cookies.set(PARTNER_SESSION_COOKIE, signPartnerSession(phone), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: PARTNER_SESSION_TTL_SECONDS,
  });
  return res;
}
