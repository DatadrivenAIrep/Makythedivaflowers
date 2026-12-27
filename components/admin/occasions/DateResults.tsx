"use client";
import { useTranslations } from "next-intl";
import Card from "@/components/admin/ui/Card";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import StatBand from "@/components/admin/ui/StatBand";
import { money } from "@/components/admin/ui/money";
import type { DateResults as Results } from "@/lib/date-results";

const STAGES = ["d7", "d3"] as const;

/** The 90-day readout of stamps-for-data. Numbers only; the note says not to over-read them. */
export default function DateResults({ results }: { results: Results }) {
  const t = useTranslations("admin_customers");
  return (
    <section aria-label={t("results_title")} className="mx-auto max-w-4xl pb-8 pt-8">
      <SectionTitle large title={t("results_title")} />
      <div className="mt-3 flex flex-col gap-3">
        <StatBand items={[
          { id: "own_dates", label: t("results_customers"), value: String(results.customersWithOwnDates) },
          { id: "with_sms", label: t("results_with_sms"), value: String(results.withSms) },
          { id: "stops", label: t("results_stops"), value: String(results.stopsWithin48h) },
        ]} />
        <Card className="p-0 sm:px-0">
          <div role="region" aria-label={t("results_stage")} tabIndex={0} className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-rouge">
            <table className="w-full text-[15px]">
              <thead>
                <tr className="border-b border-admin-line text-right text-[13px] text-mute-600 [&>th]:whitespace-nowrap [&>th]:px-4 [&>th]:py-3 [&>th]:font-medium">
                  <th scope="col" className="text-left">{t("results_stage")}</th>
                  <th scope="col">{t("results_sent")}</th>
                  <th scope="col">{t("results_skipped")}</th>
                  <th scope="col">{t("results_orders")}</th>
                  <th scope="col">{t("results_revenue")}</th>
                </tr>
              </thead>
              <tbody>
                {STAGES.map((s) => (
                  <tr key={s} className="border-b border-admin-line text-right last:border-0 [&>td]:whitespace-nowrap [&>td]:px-4 [&>td]:py-3">
                    <td className="text-left">{t(`results_stage_${s}`)}</td>
                    <td>{results.stages[s].sent}</td>
                    <td>{results.stages[s].skipped}</td>
                    <td>{results.stages[s].orders}</td>
                    <td className="font-display text-lg">{money(results.stages[s].revenueCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <p className="text-[13px] text-mute-600">{t("results_note")}</p>
      </div>
    </section>
  );
}
