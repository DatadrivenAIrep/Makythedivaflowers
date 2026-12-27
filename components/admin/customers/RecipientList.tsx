"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Plus } from "@phosphor-icons/react/dist/ssr";
import { formatDateOnly } from "@/lib/format-datetime";
import { formatPhoneUS } from "@/lib/format";
import { buttonClass } from "@/components/admin/dashboard/AdminButton";
import EmptyState from "@/components/admin/ui/EmptyState";
import StatusTag from "@/components/admin/ui/StatusTag";
import type { KnownRecipient } from "@/lib/recipient-history";
import type { ImportantDate } from "@/lib/customer-dates-storage";
import { formatMonthDay } from "@/lib/customer-dates";
import ProfileCard from "./ProfileCard";

type Props = { locale: string; senderPhone: string; recipients: KnownRecipient[]; dates?: ImportantDate[] };

/** Dates saved for this recipient: matched by phone, or by name for dates typed by hand. */
function datesFor(r: KnownRecipient, dates: ImportantDate[]): ImportantDate[] {
  const name = r.name.trim().toLowerCase();
  return dates.filter(
    (d) => (r.phone && d.recipientPhone === r.phone) || (name !== "" && (d.label ?? "").trim().toLowerCase() === name),
  );
}

/** Intake link that opens a new order from this sender, already addressed to this recipient. */
export function intakeHrefFor(locale: string, senderPhone: string, r: KnownRecipient): string {
  const q = new URLSearchParams({ phone: senderPhone });
  if (r.phone) q.set("rphone", r.phone);
  if (r.name) q.set("rname", r.name);
  return `/${locale}/admin/intake?${q.toString()}`;
}

export default function RecipientList({ locale, senderPhone, recipients, dates = [] }: Props) {
  const t = useTranslations("admin_customers");
  return (
    <ProfileCard title={t("recipients_section")}>
      {recipients.length === 0 ? <EmptyState>{t("recipients_empty")}</EmptyState> : (
        <ul className="-my-1 divide-y divide-admin-line">
          {recipients.map((r) => {
            const label = r.name || "—";
            return (
              <li key={r.phone || `name:${r.name}`} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-3">
                <div className="min-w-0 flex-[1_1_200px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[15px] font-bold text-ink [overflow-wrap:anywhere]">{label}</span>
                    {datesFor(r, dates).map((d) => (
                      <StatusTag key={d.id} tone="brand">
                        {t("recipient_saved_date", {
                          kind: t(`date_kind_${d.kind}`),
                          date: formatMonthDay(d.month, d.day, locale),
                        })}
                      </StatusTag>
                    ))}
                  </div>
                  <div className="text-sm text-mute-600 [overflow-wrap:anywhere]">
                    {[
                      r.phone ? formatPhoneUS(r.phone) : null,
                      r.lastAddress ? `${r.lastAddress.street1}, ${r.lastAddress.city}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                  <div className="text-[13px] text-mute-600">
                    {t(r.orderCount === 1 ? "recipient_orders_one" : "recipient_orders_other", { count: r.orderCount })}
                    {" · "}
                    {t("recipient_last", { date: formatDateOnly(r.lastDate, locale) })}
                  </div>
                </div>
                <Link href={intakeHrefFor(locale, senderPhone, r)} className={buttonClass("secondary")}>
                  <Plus size={16} weight="bold" aria-hidden /> <span className="sr-only">{label}: </span>{t("recipient_new_order")}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </ProfileCard>
  );
}
