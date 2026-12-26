"use client";
import { useTranslations } from "next-intl";
import { CheckCircle } from "@phosphor-icons/react/dist/ssr";
import { materialLabel } from "@/lib/event-format";
import { baseReturnStatus, computeEventTotals } from "@/lib/events";
import { useEventSheet } from "./EventSheetView";
import SavedField from "./SavedField";
import { BUTTON, CARD } from "./styles";

export default function BaseReturns() {
  const t = useTranslations("admin_events");
  const { sheet, runOp } = useEventSheet();
  const rows = baseReturnStatus(computeEventTotals(sheet.sections, sheet.materials).bases, sheet.baseReturns);
  if (rows.length === 0) return null;

  const set = (materialId: string, returnedQty: number) => runOp({ op: "returns.set", materialId, returnedQty });

  /** Whole numbers only, held between 0 and what went out. */
  function save(materialId: string, out: number, returned: number, text: string) {
    const typed = Number(text);
    if (!text || !Number.isInteger(typed)) return false;
    const next = Math.min(Math.max(typed, 0), out);
    return next === returned ? false : set(materialId, next);
  }

  return (
    <section aria-label={t("rented_bases")} className={CARD}>
      <h2 className="mb-1 text-sm font-semibold">{t("rented_bases")}</h2>
      <ul className="flex flex-col divide-y divide-ink/10">
        {rows.map(({ materialId, out, returned, pending }) => {
          const material = materialLabel(sheet.materials[materialId]);
          return (
            <li key={materialId} className="flex flex-wrap items-center gap-2 py-2 text-sm">
              <span className="min-w-0 flex-1 basis-full sm:basis-0">{material}</span>
              <span className="text-ink/60">{t("returns_out", { count: out })}</span>
              <span aria-hidden className="text-ink/60">{t("returns_returned")}</span>
              <SavedField type="number" inputMode="numeric" value={String(returned)} label={t("returns_field", { material })}
                className="w-20 text-right" onSave={(text) => save(materialId, out, returned, text)} />
              <button type="button" aria-label={t("returns_all_of", { material })} disabled={pending === 0} className={BUTTON}
                onClick={() => void set(materialId, out)}>
                {t("returns_all")}
              </button>
              {pending === 0 ? (
                <span className="flex items-center gap-1 font-semibold text-emerald-800">
                  <CheckCircle size={18} weight="fill" aria-hidden />
                  {t("returns_done")}
                </span>
              ) : (
                <span className="font-semibold">{t("returns_pending", { count: pending })}</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
