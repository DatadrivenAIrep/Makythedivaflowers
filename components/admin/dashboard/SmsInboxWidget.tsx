"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { CheckCircle, CaretRight } from "@phosphor-icons/react/dist/ssr";
import EmptyState from "@/components/admin/ui/EmptyState";
import StatusTag from "@/components/admin/ui/StatusTag";
import { parseThreadKey } from "@/lib/partner-thread";
import { relativeTime } from "@/lib/relative-time";
import type { AttentionItem } from "@/lib/attention";

const MAX_SHOWN = 5;

/**
 * Dashboard card for unread customer SMS. Fed by the attention snapshot the
 * Bandeja already polls, so it adds no request of its own. The empty state is
 * deliberate: "Sin mensajes nuevos" tells the shop the inbox is being watched.
 */
export default function SmsInboxWidget({ locale, items, loaded = true }: { locale: string; items: AttentionItem[]; loaded?: boolean }) {
  const t = useTranslations("admin_dashboard");
  const inbox = `/${locale}/admin/messages`;
  const total = items.reduce((n, i) => n + (i.count ?? 1), 0);
  const shown = items.slice(0, MAX_SHOWN);
  const extra = items.length - shown.length;
  const hasUnread = items.length > 0;

  return (
    <section
      data-testid="sms-widget"
      data-unread={hasUnread ? "true" : undefined}
      className={`rounded-admin-card border bg-white p-4 shadow-admin-card transition-colors sm:px-5 ${hasUnread ? "border-rouge/40" : "border-admin-line"}`}
    >
      <header className="mb-1 flex items-center gap-2.5">
        <h2 className="font-display text-xl font-medium tracking-[-0.01em] text-ink">{t("sms_widget_title")}</h2>
        {hasUnread && (
          <span
            data-testid="sms-widget-total"
            className="min-w-[22px] rounded-full bg-rouge px-1.5 text-center text-[13px] font-bold leading-[22px] text-white"
          >
            {total}
          </span>
        )}
        <Link
          href={inbox}
          className="-my-1.5 -mr-2 ml-auto flex min-h-11 shrink-0 items-center gap-0.5 rounded-full px-2 text-sm font-medium text-rouge hover:bg-ink/5"
        >
          {t("sms_widget_view_all")} <CaretRight size={13} weight="bold" aria-hidden />
        </Link>
      </header>

      {hasUnread ? (
        <ul className="divide-y divide-admin-line">
          {shown.map((item) => (
            <li key={item.id}>
              <Link
                href={`${inbox}?c=${encodeURIComponent(item.conversationKey ?? "")}`}
                className="flex min-h-11 items-start gap-2.5 rounded-lg py-2.5 transition-colors hover:bg-admin-soft"
              >
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-rouge" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[15px] font-bold text-ink">{item.label.replace(/^(SMS|Funeraria) · /, "")}</span>
                    <span className="shrink-0 text-[13px] text-mute-500">{relativeTime(item.createdAt, locale)}</span>
                  </span>
                  <span className="block truncate text-[15px] text-mute-600">{item.preview}</span>
                  {parseThreadKey(item.conversationKey ?? "") && <span className="mt-1 flex"><StatusTag tone="neutral">{t("sms_widget_partner")}</StatusTag></span>}
                </span>
                {(item.count ?? 1) > 1 && (
                  <span className="mt-0.5 shrink-0 rounded-full bg-admin-brand px-2 text-[13px] font-bold text-admin-brand-ink">
                    {item.count}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={CheckCircle} loaded={loaded}>{t("sms_widget_empty")}</EmptyState>
      )}
      {extra > 0 && <p className="mt-1 text-[13px] text-mute-500">{t("sms_widget_more", { count: extra })}</p>}
    </section>
  );
}
