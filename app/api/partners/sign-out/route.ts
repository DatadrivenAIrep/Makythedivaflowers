import { NextResponse } from "next/server";
import { PARTNER_SESSION_COOKIE } from "@/lib/partner-auth";

export const runtime = "nodejs";

export async function POST() {
  const res = NextResponse.json({ ok: true }, { headers: { "cache-control": "private, no-store" } });
  res.cookies.set(PARTNER_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}
