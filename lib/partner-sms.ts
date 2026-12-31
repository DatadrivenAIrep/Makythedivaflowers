// One text to one person, with a clear answer about what became of it.
import "server-only";
import { phoneOptedOut } from "@/lib/customer-storage";
import { partnerPhone10 } from "@/lib/partner-phone";
import { sendSms } from "@/lib/twilio-server";

/** Twilio's code for a number that replied STOP. */
export const UNSUBSCRIBED = "21610";
/** Saved as the error of every test-mode row: nobody was really told, or failed to be. */
export const TEST_MODE = "dry_run";

/** `unknown`: no clear answer from Twilio, it may have gone out. */
export type SmsOutcome = { result: "sent" | "skipped" | "failed" | "unknown"; error?: string };

/** A short code, never Twilio's own message: that one can carry the number. */
export function errorCode(e: unknown): string {
  const { code, status, name } = (e ?? {}) as { code?: unknown; status?: unknown; name?: unknown };
  return String(code ?? status ?? name ?? "unknown").slice(0, 40);
}

/** What stops a text before anything is asked of Twilio. */
const NOT_ASKED: Record<string, string> = {
  twilio_not_configured: "twilio_not_configured",
  twilio_from_missing: "twilio_from_missing",
  "accountSid must start with AC": "twilio_account_invalid",
};

/** `failed` only when it surely did not go out, since that can be repeated at once. */
function sendError(e: unknown): SmsOutcome {
  const { code, status, message } = (e ?? {}) as { code?: unknown; status?: unknown; message?: unknown };
  const ours = typeof message === "string" ? NOT_ASKED[message] : undefined;
  if (ours) return { result: "failed", error: ours };
  const error = errorCode(e);
  // 408 is a timeout too. Twilio's codes are numbers; a dropped connection's is text («ECONNRESET»).
  const rejected = typeof status === "number" ? status >= 400 && status < 500 && status !== 408 : typeof code === "number";
  if (!rejected) return { result: "unknown", error };
  return { result: error === UNSUBSCRIBED ? "skipped" : "failed", error };
}

/** Never throws. With `dryRun`, says what would have happened and sends nothing. */
export async function textPerson(phone: string, text: string, dryRun: boolean): Promise<SmsOutcome> {
  try {
    if (phoneOptedOut(phone)) return { result: "skipped", error: "opted_out" };
  } catch (e) {
    return { result: "failed", error: errorCode(e) };
  }
  if (!partnerPhone10(phone)) return { result: "failed", error: "phone_invalid" };
  if (dryRun) return { result: "sent" };
  try {
    await sendSms(phone, text);
    return { result: "sent" };
  } catch (e) {
    return sendError(e);
  }
}
