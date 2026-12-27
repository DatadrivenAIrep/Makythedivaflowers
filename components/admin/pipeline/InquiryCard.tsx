"use client";
import { useTranslations } from "next-intl";
import StatusTag from "@/components/admin/ui/StatusTag";
import { formatDateOnly } from "@/lib/format-datetime";
import type { Inquiry } from "@/lib/inquiry-storage-db";
import { OPEN_STAGES } from "@/lib/pipeline";
import { shopDateStr } from "@/lib/tv-slots";

type Props = { inquiry: Inquiry; locale: string; onOpen: (id: string) => void };

export default function InquiryCard({ inquiry, locale, onOpen }: Props) {
  const t = useTranslations("admin_pipeline");
  const today = shopDateStr(new Date());
  // Once booked and done, an old follow-up is no longer late.
  const pending = OPEN_STAGES.includes(inquiry.stage);
  const due = inquiry.followUpDate;
  return (
    <button
      type="button"
      onClick={() => onOpen(inquiry.id)}
      className="w-full rounded-admin-card border border-admin-line bg-white px-4 py-3 text-left shadow-admin-card transition-colors hover:border-rouge/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rouge"
    >
      <span className="flex items-baseline gap-2">
        {!inquiry.acknowledgedAt && (
          <span data-testid="unseen-dot" className="size-[9px] shrink-0 rounded-full bg-rouge"><span className="sr-only">{t("unseen")}</span></span>
        )}
        <span className="min-w-0 text-base font-bold text-ink [overflow-wrap:anywhere]">{inquiry.contactName}</span>
      </span>
      <span className="mt-0.5 block text-[15px] text-admin-neutral-ink">
        <span>{t(`type_${inquiry.type}`)}</span>
        {inquiry.eventDate && <span> · {formatDateOnly(inquiry.eventDate, locale)}</span>}
      </span>
      {inquiry.budgetBand && <span className="mt-2 block font-display text-[19px] leading-tight text-ink">{t(`band_${inquiry.budgetBand}`)}</span>}
      {due && (
        <span className="mt-2.5 block">
          {pending && due < today ? <StatusTag tone="urgent">{t("follow_up_late", { date: formatDateOnly(due, locale) })}</StatusTag>
            : pending && due === today ? <StatusTag tone="attention">{t("follow_up_today")}</StatusTag>
            : <StatusTag tone="neutral">{t("follow_up_on", { date: formatDateOnly(due, locale) })}</StatusTag>}
        </span>
      )}
    </button>
  );
}
