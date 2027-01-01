"use client";
import { useOptimistic, useRef, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { CaretDown } from "@phosphor-icons/react/dist/ssr";
import { PortalNoOrders } from "@/components/partners/PortalNoOrders";
import { PortalOrderList } from "@/components/partners/PortalOrderList";
import { PortalStale } from "@/components/partners/PortalStale";
import { PORTAL_H1, PORTAL_LINK } from "@/components/partners/styles";
import { usePortalData } from "@/components/partners/usePortalData";
import { SelectInput } from "@/components/ui/form/SelectInput";
import { monthName } from "@/lib/commission-format";
import type { PortalOrder, PortalOrderFilter } from "@/lib/partner-portal-view";
import type { Locale } from "@/types/locale";

type Data = { months: string[]; orders: PortalOrder[] };
type Props = {
  locale: Locale;
  slug: string;
  /** From the address, so that Back and a reload keep it. */
  filter: PortalOrderFilter;
  initial: Data;
  loadedAt: string;
  canShare: boolean;
  /** What the home sent and is not paid yet. */
  unpaid?: React.ReactNode;
};

const STATUSES = ["scheduled", "delivered", "void"] as const;

function queryOf({ month, status }: PortalOrderFilter): string {
  const query = new URLSearchParams({ ...(month && { month }), ...(status && { status }) }).toString();
  return query && `?${query}`;
}

export function PortalOrders({ locale, slug, filter, initial, loadedAt, canShare, unpaid }: Props) {
  const t = useTranslations("partner_portal.orders");
  const tWait = useTranslations("partner_portal.sign_in");
  const router = useRouter();
  const page = `/${locale}/partners/${slug}/orders`;
  const { data, stale, updatedAt } = usePortalData(`/api/partners/${slug}/orders${queryOf(filter)}`, initial, loadedAt);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [waiting, startFilter] = useTransition();
  const [chosen, choose] = useOptimistic(filter);

  function change(next: PortalOrderFilter) {
    startFilter(() => {
      choose(next);
      router.push(page + queryOf(next), { scroll: false });
    });
  }

  const months = [...new Set([...data.months, ...(chosen.month ? [chosen.month] : [])])].sort().reverse();
  const filtered = filter.month !== undefined || filter.status !== undefined;

  // Not the previous rows while waiting: they would pass for the new filter's.
  const shown = waiting ? [] : data.orders;
  let empty: React.ReactNode;
  if (waiting) {
    empty = <p role="status" className="border-t border-ink/10 py-8 text-base text-ink/75">{tWait("sending")}</p>;
  } else if (filtered) {
    empty = (
      <div className="border-t border-ink/10 py-8">
        <p className="text-base leading-relaxed text-ink/75">{t("no_match")}</p>
        <Link href={page} className={PORTAL_LINK}>{t("see_all")}</Link>
      </div>
    );
  } else {
    empty = <PortalNoOrders locale={locale} slug={slug} canShare={canShare} />;
  }

  return (
    <>
      <PortalStale locale={locale} stale={stale} updatedAt={updatedAt} />
      <h1 ref={headingRef} tabIndex={-1} className={PORTAL_H1}>{t("title")}</h1>
      {unpaid && <div className="mt-6">{unpaid}</div>}
      <p className="mt-4 max-w-prose text-base leading-relaxed text-ink/75">{t("about")}</p>
      <div className="mb-6 mt-6 grid gap-4 min-[480px]:grid-cols-2 md:max-w-xl">
        <Filter label={t("month")} value={chosen.month ?? ""} onChange={(month) => change({ ...chosen, month: month || undefined })}>
          <option value="">{t("all_months")}</option>
          {months.map((m) => <option key={m} value={m}>{monthName(m, locale)}</option>)}
        </Filter>
        <Filter
          label={t("status")}
          value={chosen.status ?? ""}
          onChange={(status) => change({ ...chosen, status: STATUSES.find((s) => s === status) })}
        >
          <option value="">{t("all_statuses")}</option>
          {STATUSES.map((s) => <option key={s} value={s}>{t(s)}</option>)}
        </Filter>
      </div>
      {shown.some((o) => o.estimated) && <p className="mb-4 text-base leading-relaxed text-ink/75">{t("estimate_about")}</p>}
      <PortalOrderList locale={locale} slug={slug} orders={shown} empty={empty} headingRef={headingRef} />
    </>
  );
}

type FilterProps = { label: string; value: string; onChange: (value: string) => void; children: React.ReactNode };

function Filter({ label, value, onChange, children }: FilterProps) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-base">{label}</span>
      <span className="relative block">
        <SelectInput value={value} onChange={(e) => onChange(e.target.value)} className="truncate pr-10">{children}</SelectInput>
        <CaretDown aria-hidden size={16} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-ink/70" />
      </span>
    </label>
  );
}
