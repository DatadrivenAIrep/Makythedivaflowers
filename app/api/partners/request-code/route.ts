import { after, NextResponse } from "next/server";
import { z } from "zod";
import { issuePartnerCode } from "@/lib/partner-auth";
import { partnerPhone10 } from "@/lib/partner-people";
import { sendSms } from "@/lib/twilio-server";
import { twilioSmsEnabled, twilioDryRun } from "@/lib/twilio-config";
import { rateLimit, ipFromRequest } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const WINDOW_MS = 15 * 60_000;

const schema = z.object({ phone: z.string(), locale: z.enum(["en", "es"]).catch("en") });

const SMS = {
  en: (code: string) => `${code} is your Maky The Diva Flowers partner code. It expires in 10 minutes.`,
  es: (code: string) => `${code} es tu codigo de acceso de Maky The Diva Flowers. Vence en 10 minutos.`,
};

function reply(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "cache-control": "private, no-store" } });
}
const limited = () => reply({ ok: false, error: "rate_limited" }, 429);

export async function POST(req: Request) {
  if (!rateLimit(`partner-code-ip:${ipFromRequest(req)}`, { max: 10, windowMs: WINDOW_MS }).ok) return limited();

  // Anything unusable gets the same answer as a known number: nothing to learn here.
  const parsed = schema.safeParse(await req.json().catch(() => null));
  const phone = parsed.success ? partnerPhone10(parsed.data.phone) : null;
  if (!parsed.success || !phone) return reply({ ok: true });
  if (!rateLimit(`partner-code:${phone}`, { max: 3, windowMs: WINDOW_MS }).ok) return limited();

  const issued = issuePartnerCode(phone);
  if (issued) {
    const text = SMS[parsed.data.locale](issued.code);
    // Sent after the answer, so its timing does not tell whether the number is on file.
    after(() => deliver(issued.phone, text));
  }
  return reply({ ok: true });
}

/** Never logs the code or the whole number; Twilio's error messages can carry both. */
async function deliver(phone: string, text: string) {
  const phoneEnd = phone.slice(-4);
  try {
    if (twilioSmsEnabled() && !twilioDryRun()) await sendSms(phone, text);
    else console.log(JSON.stringify({ event: "partner_code_dry_run", phoneEnd }));
  } catch (e) {
    const { code, name } = e as { code?: unknown; name?: string };
    console.error(JSON.stringify({ event: "partner_code_send_failed", phoneEnd, error: code ?? name }));
  }
}
