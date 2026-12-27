import type { ScheduledSend } from "@/types/house-account";
import type { Outcome } from "@/components/admin/ui/Result";

type T = (key: string, values?: Record<string, string>) => string;

/**
 * What a send really came to. The server answers 200 whatever happened; only `status` tells.
 * `wentOut`: at least one message left, so it must not be sent again.
 */
export function sendOutcome(t: T, send: Partial<ScheduledSend> | null | undefined): Outcome & { wentOut: boolean } {
  const reason = send?.error ?? "";
  switch (send?.status) {
    case "sent":
      // Asked for both channels and only one worked: sent, with the other's error.
      if (reason) return { ok: false, wentOut: true, text: t(send.smsSid ? "sent_only_sms" : "sent_only_email", { reason }) };
      return { ok: true, wentOut: true, text: t("sent_ok") };
    case "skipped": return { ok: false, wentOut: false, text: t("send_skipped_reason", { reason }) };
    case "failed": return { ok: false, wentOut: false, text: t("send_failed", { reason }) };
    default: return { ok: false, wentOut: false, text: t("send_unknown") };
  }
}
