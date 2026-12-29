import { after, NextResponse } from "next/server";
import { z } from "zod";
import { issuePartnerCode, requirePartnerSecret } from "@/lib/partner-auth";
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

  requirePartnerSecret();
  // Issued and sent after the answer: neither its timing nor a failure tells whether the number is on file.
  after(() => deliver(phone, parsed.data.locale));
  return reply({ ok: true });
}

/** Never logs the code or the whole number; Twilio's error messages can carry both. */
async function deliver(phone: string, locale: keyof typeof SMS) {
  const phoneEnd = phone.slice(-4);
  const note = (event: string) => console.log(JSON.stringify({ event, phoneEnd }));
  let step = "issue";
  try {
    const issued = issuePartnerCode(phone);
    if (!issued) return;
    step = "send";
    if (!twilioSmsEnabled()) note("partner_code_sms_disabled");
    else if (twilioDryRun()) note("partner_code_dry_run");
    else await sendSms(phone, SMS[locale](issued.code));
  } catch (e) {
    const { code, name } = e as { code?: unknown; name?: string };
    console.error(JSON.stringify({ event: `partner_code_${step}_failed`, phoneEnd, error: code ?? name }));
  }
}
