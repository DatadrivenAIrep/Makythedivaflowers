"use client";
import { useTranslations } from "next-intl";
import { formatAmount, formatBreakdown, formatDollars, formatExact, materialLabel } from "@/lib/event-format";
import { computeEventTotals, specialChargesTotalCents, type MaterialTotal } from "@/lib/events";
import { useEventSheet } from "./EventSheetView";
import { CARD } from "./styles";

export default function MaterialTotals() {
  const t = useTranslations("admin_events");
  const { sheet } = useEventSheet();
  const { flowers, bases } = computeEventTotals(sheet.sections, sheet.materials);
  const charges = specialChargesTotalCents(sheet.sections);

  function group(title: string, rows: MaterialTotal[]) {
    if (rows.length === 0) return null;
    return (
      <div className="mt-2">
        <h3 className="mb-1 text-xs font-semibold uppercase text-ink/60">{title}</h3>
        <ul className="flex flex-col divide-y divide-ink/10">
          {rows.map((row) => {
            const material = sheet.materials[row.materialId];
            const amount = formatAmount(t, material.unit, row.display);
            const exact = formatExact(row);
            return (
              <li key={`${row.materialId}|${row.rented}`} className="py-2 text-sm">
                <div className="flex items-baseline gap-2">
                  <span className="min-w-0 flex-1">{materialLabel(material)}</span>
                  <span className="font-semibold">{amount}</span>
                </div>
                {row.rented && <p className="text-xs font-semibold text-rose-800">{t("rented_return")}</p>}
                <p className="text-xs text-ink/60">{formatBreakdown(row.breakdown)}</p>
                {exact !== null && <p className="text-xs text-ink/60">{`${exact} → ${amount}`}</p>}
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  return (
    <section aria-label={t("totals_title")} className={CARD}>
      <h2 className="text-sm font-semibold">{t("totals_title")}</h2>
      {flowers.length + bases.length === 0 && <p className="mt-2 text-sm text-ink/60">{t("totals_empty")}</p>}
      {group(t("totals_flowers"), flowers)}
      {group(t("totals_bases"), bases)}
      {charges > 0 && <p className="mt-2 text-sm font-semibold">{t("charges_total", { total: formatDollars(charges) })}</p>}
    </section>
  );
}
