"use client";
import { useTranslations } from "next-intl";
import { formatAmount, formatBreakdown, formatDollars, formatExact, materialLabel } from "@/lib/event-format";
import { computeEventTotals, specialChargesTotalCents, type MaterialTotal } from "@/lib/events";
import { useEventSheet } from "./EventSheetView";
import Swatch from "./Swatch";

const TOTALS_ID = "event-material";

/** The shopping list, kept in sight while the recipes change. */
export default function MaterialTotals() {
  const t = useTranslations("admin_events");
  const { sheet } = useEventSheet();
  const { flowers, bases } = computeEventTotals(sheet.sections, sheet.materials);
  const charges = specialChargesTotalCents(sheet.sections);
  const pieces = sheet.sections.flatMap((s) => s.items).reduce((n, i) => n + i.quantity, 0);

  function group(title: string, rows: MaterialTotal[]) {
    if (rows.length === 0) return null;
    return (
      <div>
        <h3 className="sr-only">{title}</h3>
        <ul>
          {rows.map((row) => {
            const material = sheet.materials[row.materialId];
            const amount = formatAmount(t, material.unit, row.display);
            const [value, ...unit] = amount.split(" ");
            const exact = formatExact(row);
            return (
              <li key={`${row.materialId}|${row.rented}`} className="flex gap-3 border-t border-bone/15 py-3">
                <span className="pt-1"><Swatch material={material} /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-base leading-snug">{materialLabel(material)}</p>
                  {row.rented && <p className="text-sm text-petal">{t("rented_return")}</p>}
                  <p className="text-sm text-mute-300">{formatBreakdown(row.breakdown)}</p>
                  {exact !== null && <p className="text-sm text-mute-300">{`${exact} → ${amount}`}</p>}
                </div>
                <p className="whitespace-nowrap text-2xl font-bold leading-none tabular-nums">
                  {value}{unit.length > 0 && <span className="text-sm font-normal text-mute-300"> {unit.join(" ")}</span>}
                </p>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  return (
    <section id={TOTALS_ID} aria-label={t("totals_title")} className="scroll-mt-32 rounded-admin-card bg-ink px-5 pb-4 pt-6 text-bone">
      <h2 className="font-display text-2xl tracking-tight">{t("to_buy")}</h2>
      <p className="mb-4 text-[15px] text-mute-300">
        {flowers.length + bases.length === 0 ? t("totals_empty") : t("items", { count: pieces })}
      </p>
      {group(t("totals_flowers"), flowers)}
      {group(t("totals_bases"), bases)}
      {charges > 0 && <p className="border-t border-bone/15 py-3 text-[15px] font-medium">{t("charges_total", { total: formatDollars(charges) })}</p>}
    </section>
  );
}

/** On a narrow screen the list is far below, so its figures stay at the bottom edge. */
export function MaterialDock() {
  const t = useTranslations("admin_events");
  const { sheet } = useEventSheet();
  const { flowers, bases } = computeEventTotals(sheet.sections, sheet.materials);
  if (flowers.length + bases.length === 0) return null;
  const sum = (rows: MaterialTotal[]) => rows.reduce((n, r) => n + r.display, 0);
  const inUnit = (unit: "stem" | "bunch") => sum(flowers.filter((r) => sheet.materials[r.materialId].unit === unit));
  const figures = [
    inUnit("stem") > 0 && formatAmount(t, "stem", inUnit("stem")),
    inUnit("bunch") > 0 && formatAmount(t, "bunch", inUnit("bunch")),
    bases.length > 0 && t("amount_base", { count: sum(bases) }),
  ].filter((f): f is string => typeof f === "string");
  // Below the header (z-10), whose «Más» list opens over the page.
  return (
    <div className="sticky bottom-4 z-[5] flex min-h-15 items-center gap-4 rounded-full bg-ink py-2 pl-6 pr-2 text-bone shadow-[0_12px_40px_rgb(14_13_12/0.28)] lg:hidden">
      <p className="min-w-0 flex-1 truncate text-base font-medium tabular-nums">{figures.join(" · ")}</p>
      <a href={`#${TOTALS_ID}`} className="flex min-h-11 shrink-0 items-center rounded-full bg-white px-5 text-[15px] font-medium text-ink active:scale-[0.97]">
        {t("see_list")}
      </a>
    </div>
  );
}
