"use client";
import { useTranslations } from "next-intl";
import { FilePdf } from "@phosphor-icons/react/dist/ssr";
import { PortalStale } from "@/components/partners/PortalStale";
import { PORTAL_H1, PORTAL_LINK } from "@/components/partners/styles";
import { usePortalData } from "@/components/partners/usePortalData";
import { commissionMoney, monthName } from "@/lib/commission-format";
import { formatDateOnly } from "@/lib/format-datetime";
import type { PortalStatement } from "@/lib/partner-portal-view";
import type { Locale } from "@/types/locale";

type Props = { locale: Locale; slug: string; initial: { statements: PortalStatement[] }; loadedAt: string };

export function PortalReports({ locale, slug, initial, loadedAt }: Props) {
  const t = useTranslations("partner_portal.reports");
  const { data, stale, updatedAt } = usePortalData(`/api/partners/${slug}/statements`, initial, loadedAt);
  return (
    <>
      <PortalStale locale={locale} stale={stale} updatedAt={updatedAt} />
      <h1 className={PORTAL_H1}>{t("title")}</h1>
      <p className="mt-4 max-w-prose text-base leading-relaxed text-ink/75">{t(data.statements.length > 0 ? "about" : "none")}</p>
      {data.statements.length > 0 && (
        <ul className="mt-6 border-t border-ink/10 md:mt-8">
          {data.statements.map((s) => <Report key={s.id} locale={locale} slug={slug} report={s} />)}
        </ul>
      )}
    </>
  );
}

function Report({ locale, slug, report: r }: { locale: Locale; slug: string; report: PortalStatement }) {
  const t = useTranslations("partner_portal.reports");
  const date = (day: string) => formatDateOnly(day, locale);
  const total = commissionMoney(r.totalCents, locale);

  function status(): string {
    switch (r.status) {
      case "open": return t("open", { date: date(r.dueDate) });
      case "paid":
        return [r.paidOn && t("paid", { date: date(r.paidOn) }), r.paidMethod && t(`method_${r.paidMethod}`), r.paidReference]
          .filter(Boolean).join(" · ");
      case "settled": return t(r.totalCents < 0 ? "carried" : "settled");
      case "void": return t("void");
    }
  }

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-b border-ink/10 py-5 md:grid-cols-[minmax(0,1fr)_minmax(0,20rem)_9rem] md:gap-x-8">
      <div className="col-start-1 row-start-1">
        <h2 className="font-display text-xl leading-snug tracking-tight first-letter:uppercase">{monthName(r.month, locale)}</h2>
        <p className="mt-0.5 text-base text-ink/75">{r.number} · {t("orders", { count: r.orderCount })}</p>
      </div>
      <div className="col-span-2 row-start-2 mt-2 text-base leading-relaxed [overflow-wrap:anywhere] md:col-span-1 md:col-start-2 md:row-start-1 md:mt-0">
        <p className={r.status === "open" ? "font-medium" : "text-ink/75"}>{status()}</p>
        <a
          href={`/api/partners/${slug}/statements/${encodeURIComponent(r.id)}/document?locale=${locale}`}
          target="_blank"
          rel="noopener"
          className={`${PORTAL_LINK} gap-2`}
        >
          <FilePdf aria-hidden size={20} weight="light" />
          {t("document")}
          <span className="sr-only"> {t("document_hint", { number: r.number })}</span>
        </a>
      </div>
      <p className="col-start-2 row-start-1 whitespace-nowrap text-right text-lg font-medium leading-snug md:col-start-3">
        {r.status === "void" ? <del className="font-normal text-ink/75">{total}</del> : total}
      </p>
    </li>
  );
}
