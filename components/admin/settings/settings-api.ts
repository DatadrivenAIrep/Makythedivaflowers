import type { Outcome } from "@/components/admin/ui/Result";

/** What GET /api/admin/settings answers: keys come masked, and flags as "true" or "false". */
export type Settings = {
  google_places_api_key: string | null;
  google_review_url: string | null;
  twilio_account_sid: string | null;
  twilio_auth_token: string | null;
  twilio_phone_number: string | null;
  twilio_sms_enabled: string;
  twilio_dry_run: string;
  twilio_account_sid_is_setting: boolean;
  twilio_auth_token_is_setting: boolean;
};

/** `saved` is apart from `ok`: a value can be saved and the screen still be out of date. */
export type SaveOutcome = Outcome & { saved: boolean };

export async function readSettings(): Promise<Settings> {
  const res = await fetch("/api/admin/settings");
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as Settings;
}

/** An empty value removes the setting. `invalid` is a value the server doesn't take. */
export async function putSetting(key: string, value: string): Promise<"saved" | "invalid" | "failed"> {
  try {
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, value }),
    });
    return res.ok ? "saved" : res.status === 400 ? "invalid" : "failed";
  } catch {
    return "failed";
  }
}
