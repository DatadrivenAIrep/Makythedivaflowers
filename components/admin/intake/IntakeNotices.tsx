"use client";
import { useLocale, useTranslations } from "next-intl";
import { ArrowsClockwise, CheckCircle } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Notice from "@/components/admin/ui/Notice";
import { formatDate } from "@/lib/format-datetime";
import type { RepeatedOrder } from "@/lib/repeat-order";

/** The order just saved, and what happened with the customer's message. */
export type SavedOrder = {
  orderId: string; channel?: string; phone?: string; status?: string; reason?: string;
  /** Saved, but without the funeral home that was picked. */
  referralFailed?: boolean;
};

type Props = {
  saved: SavedOrder | null;
  onRetry: () => void;
  onDismiss: () => void;
  /** The past order this one starts from. */
  repeat: Omit<RepeatedOrder, "payload"> | null;
  repeatMissing: boolean;
};

/** What staff should know before filling in the form. */
export default function IntakeNotices({ saved, onRetry, onDismiss, repeat, repeatMissing }: Props) {
  const t = useTranslations("admin_intake");
  const locale = useLocale() as "en" | "es";
  const channel = (saved?.channel ?? "").toUpperCase();
  return (
    <div className="space-y-3 empty:hidden">
      {saved && (
        <div role="status" className="flex flex-wrap items-center gap-x-3 rounded-admin-card bg-admin-good py-1.5 pl-4 pr-1 text-[15px] text-admin-good-ink">
          <CheckCircle size={20} weight="fill" aria-hidden className="shrink-0" />
          <p className="min-w-0 flex-1 py-1 [overflow-wrap:anywhere]">
            <strong className="font-bold">{t("banner_saved", { orderId: saved.orderId })}</strong>
            {saved.channel && saved.status === "sent" && <> · {t("banner_message_sent", { channel, phone: saved.phone ?? "" })}</>}
            {saved.status === "skipped" && <> · {t("banner_message_skipped", { channel, reason: saved.reason ?? "" })}</>}
          </p>
          <AdminButton type="button" variant="ghost" onClick={onDismiss}>{t("banner_dismiss")}</AdminButton>
        </div>
      )}
      {saved?.referralFailed && <Notice>{t("banner_referral_failed")}</Notice>}
      {saved?.status === "failed" && (
        <Notice action={<AdminButton type="button" icon={ArrowsClockwise} onClick={onRetry}>{t("banner_retry")}</AdminButton>}>
          {t("banner_message_failed", { channel, phone: saved.phone ?? "" })}
        </Notice>
      )}
      {repeat && (
        <div role="status" className="rounded-admin-card bg-admin-brand px-4 py-3 text-[15px] text-admin-brand-ink">
          <p className="font-bold">
            {t("repeat_banner", {
              number: repeat.from.orderNumber ? `#${repeat.from.orderNumber}` : repeat.from.id,
              date: formatDate(repeat.from.createdAt, locale),
            })}
          </p>
          <p>{t("repeat_banner_hint")}</p>
        </div>
      )}
      {repeat && repeat.dropped.length > 0 && <Notice>{t("repeat_dropped", { items: repeat.dropped.map((d) => d[locale]).join(", ") })}</Notice>}
      {repeatMissing && <Notice>{t("repeat_missing")}</Notice>}
    </div>
  );
}
