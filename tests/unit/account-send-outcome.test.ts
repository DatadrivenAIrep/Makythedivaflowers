import { expect, it } from "vitest";
import { sendOutcome } from "@/components/admin/accounts/send-outcome";
import type { ScheduledSend } from "@/types/house-account";

const t = (k: string, v?: Record<string, string>) => (v ? `${k}|${Object.values(v).join("|")}` : k);

it.each<[string, Partial<ScheduledSend> | undefined, object]>([
  ["all of it", { status: "sent", smsSid: "s" }, { ok: true, wentOut: true, text: "sent_ok" }],
  ["only the text", { status: "sent", smsSid: "s", error: "sin email" }, { ok: false, wentOut: true, text: "sent_only_sms|sin email" }],
  ["only the email", { status: "sent", emailId: "e", error: "sms: 21610" }, { ok: false, wentOut: true, text: "sent_only_email|sms: 21610" }],
  ["no way to reach them", { status: "skipped", error: "sin teléfono" }, { ok: false, wentOut: false, text: "send_skipped_reason|sin teléfono" }],
  ["it failed", { status: "failed", error: "x" }, { ok: false, wentOut: false, text: "send_failed|x" }],
  ["someone else has it", { status: "sending" }, { ok: false, wentOut: false, text: "send_unknown" }],
  ["an answer without the send", undefined, { ok: false, wentOut: false, text: "send_unknown" }],
])("%s", (_, send, expected) => expect(sendOutcome(t, send)).toEqual(expected));
