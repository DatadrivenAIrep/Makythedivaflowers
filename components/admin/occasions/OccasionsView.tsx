"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Phone, Plus, WhatsappLogo } from "@phosphor-icons/react/dist/ssr";
import { buttonClass } from "@/components/admin/dashboard/AdminButton";
import { DATE_ICONS } from "@/components/admin/customers/date-icons";
import Card from "@/components/admin/ui/Card";
import Choices from "@/components/admin/ui/Choices";
import DaysBox from "@/components/admin/ui/DaysBox";
import EmptyState from "@/components/admin/ui/EmptyState";
import Notice from "@/components/admin/ui/Notice";
import PageHeading from "@/components/admin/ui/PageHeading";
import { formatMonthDay } from "@/lib/customer-dates";
import type { UpcomingOccasion } from "@/lib/customer-dates-storage";
import { whatsappHref } from "@/lib/format";

type Props = { locale: string; initial: UpcomingOccasion[] };
type Range = "7" | "30";

const ROUND = "grid size-11 shrink-0 place-items-center rounded-full border border-ink/15 bg-white text-ink transition-colors hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rouge";

export default function OccasionsView({ locale, initial }: Props) {
  const t = useTranslations("admin_customers");
  const [range, setRange] = useState<Range>("30");
  /** What the list holds, with the range it answers to. */
  const [shown, setShown] = useState<{ range: Range; occasions: UpcomingOccasion[] }>({ range: "30", occasions: initial });
  const [error, setError] = useState(false);
  // Only the last range asked for may change the list.
  const seqRef = useRef(0);

  async function changeRange(next: Range) {
    const seq = ++seqRef.current;
    setRange(next);
    try {
      const res = await fetch(`/api/admin/occasions?days=${next}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const { occasions } = (await res.json()) as { occasions: UpcomingOccasion[] };
      if (seq !== seqRef.current) return;
      setShown({ range: next, occasions });
      setError(false);
    } catch {
      if (seq !== seqRef.current) return;
      setRange(shown.range);
      setError(true);
    }
  }

  function monthDay(o: UpcomingOccasion): string {
    const [, m, d] = o.next.date.split("-").map(Number);
    return formatMonthDay(m, d, locale);
  }

  return (
    <div className="mx-auto max-w-4xl pt-2 sm:pt-4">
      <PageHeading title={t("occasions_title")} description={t("occasions_intro")} />
      <div className="mt-5 flex flex-col gap-3">
        <div>
          <Choices look="segmented" label={t("occasions_range")} value={range} onChange={(id) => void changeRange(id)}
            options={[{ id: "7", label: t("occasions_next_7") }, { id: "30", label: t("occasions_next_30") }]} />
        </div>

        {error && <Notice>{t("error_load")}</Notice>}

        {shown.occasions.length === 0 ? (
          <Card><EmptyState>{t("no_occasions")}</EmptyState></Card>
        ) : (
          <ul className="flex flex-col gap-3">
            {shown.occasions.map((o) => {
              const Icon = DATE_ICONS[o.kind];
              const variant = o.next.daysUntil === 0 ? "primary" : "secondary";
              const name = o.customerName;
              return (
                <li key={o.dateId}>
                  <Card className="flex flex-wrap items-center gap-x-4 gap-y-3">
                    <DaysBox days={o.next.daysUntil} size="lg" />
                    <div className="min-w-0 flex-[1_1_200px]">
                      <Link href={`/${locale}/admin/customers/${o.customerId}`}
                        className="inline-flex min-h-11 items-center text-[17px] font-bold text-ink underline decoration-ink/25 underline-offset-[3px] [overflow-wrap:anywhere] hover:decoration-ink">
                        {name}
                      </Link>
                      <div className="flex flex-wrap items-center gap-x-1.5 text-[15px] text-mute-600">
                        <Icon size={18} aria-hidden className="shrink-0 text-rouge" />
                        <span className="[overflow-wrap:anywhere]">{t(`date_kind_${o.kind}`)}{o.label ? ` · ${o.label}` : ""}</span>
                        <span>· {monthDay(o)}</span>
                      </div>
                    </div>
                    <div className="flex w-full items-center gap-2 sm:w-auto">
                      <a href={`tel:${o.phone}`} aria-label={t("call_name", { name })} className={ROUND}><Phone size={18} aria-hidden /></a>
                      <a href={whatsappHref(o.phone)} target="_blank" rel="noreferrer" aria-label={t("whatsapp_name", { name })} className={ROUND}><WhatsappLogo size={18} aria-hidden /></a>
                      <Link href={`/${locale}/admin/intake?phone=${encodeURIComponent(o.phone)}`} aria-label={t("new_order_name", { name })}
                        data-variant={variant} className={buttonClass(variant, "flex-1 sm:flex-none")}>
                        <Plus size={18} weight="bold" aria-hidden /> {t("new_order_short")}
                      </Link>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
