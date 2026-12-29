"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { PortalNoOrders } from "@/components/partners/PortalNoOrders";
import { PortalOrderList } from "@/components/partners/PortalOrderList";
import { PortalStale } from "@/components/partners/PortalStale";
import { PORTAL_H1, PORTAL_H2, PORTAL_LINK } from "@/components/partners/styles";
import { usePortalData } from "@/components/partners/usePortalData";
import { commissionMoney, monthName } from "@/lib/commission-format";
import type { PortalSummary } from "@/lib/partner-portal-view";
import type { Locale } from "@/types/locale";

type Props = { locale: Locale; slug: string; initial: PortalSummary; loadedAt: string; canShare: boolean };

export function PortalHome({ locale, slug, initial, loadedAt, canShare }: Props) {
  const t = useTranslations("partner_portal.home");
  const tOrders = useTranslations("partner_portal.orders");
  const { data, stale, updatedAt } = usePortalData(`/api/partners/${slug}/summary`, initial, loadedAt);
  const money = (cents: number) => commissionMoney(cents, locale);

  const figures = [
    { label: t("this_month"), amount: money(data.monthCents), about: t("this_month_about", { month: monthName(data.month, locale) }) },
    {
      label: t("pending"),
      amount: `${data.pendingCount > 0 ? "~" : ""}${money(data.pendingCents)}`,
      about: t("pending_about", { count: data.pendingCount }),
    },
    { label: t("due"), amount: money(data.dueCents), about: t(data.dueCents > 0 ? "due_about" : "due_none") },
  ];

  return (
    <>
      <PortalStale locale={locale} stale={stale} updatedAt={updatedAt} />
      <h1 className={PORTAL_H1}>{t("title")}</h1>
      <dl className="mt-6 border-y border-ink/10 md:mt-8 md:grid md:grid-cols-3 md:gap-x-8">
        {figures.map(({ label, amount, about }) => (
          <div
            key={label}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 border-ink/10 py-5 not-first:border-t md:block md:border-none md:py-7"
          >
            <dt className="text-base font-medium">{label}</dt>
            <dd className="whitespace-nowrap text-right font-display text-3xl leading-none tracking-tight md:mt-3 md:text-left md:text-4xl">{amount}</dd>
            <dd className="col-span-2 mt-2 text-base leading-snug text-ink/75">{about}</dd>
          </div>
        ))}
      </dl>
      {data.inReview.map(({ month, totalCents }) => (
        <p key={month} className="mt-4 text-base leading-relaxed text-ink/75 first-letter:uppercase">
          {t("in_review", { month: monthName(month, locale), amount: money(totalCents) })}
        </p>
      ))}

      <section aria-labelledby="recent-orders" className="mt-10 md:mt-14">
        <h2 id="recent-orders" className={`${PORTAL_H2} mb-4`}>{t("recent")}</h2>
        {data.recent.length > 0 ? (
          <>
            <PortalOrderList locale={locale} orders={data.recent} />
            <Link href={`/${locale}/partners/${slug}/orders`} className={`${PORTAL_LINK} mt-4`}>{tOrders("see_all")}</Link>
          </>
        ) : (
          <PortalNoOrders locale={locale} slug={slug} canShare={canShare} />
        )}
      </section>
    </>
  );
}
