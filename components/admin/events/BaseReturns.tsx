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
      <h2 className="mb-1 font-display text-xl font-medium tracking-[-0.01em]">{t("rented_bases")}</h2>
      <ul className="flex flex-col gap-5">
        {rows.map(({ materialId, out, returned, pending }) => {
          const material = materialLabel(sheet.materials[materialId]);
          return (
            <li key={materialId}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 text-base font-medium">{material}</span>
                <span className="shrink-0 text-sm text-mute-500">{t("returns_out", { count: out })}</span>
              </div>
              <div aria-hidden className="my-2 h-1.5 overflow-hidden rounded-full bg-mute-200">
                <div className={`h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none ${pending === 0 ? "bg-admin-good-ink" : "bg-rouge"}`}
                  style={{ width: `${(returned / out) * 100}%` }} />
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[15px]">
                <span aria-hidden className="text-mute-500">{t("returns_returned")}</span>
                <SavedField type="number" inputMode="numeric" value={String(returned)} label={t("returns_field", { material })}
                  className="w-18 text-center" onSave={(text) => save(materialId, out, returned, text)} />
                {pending === 0 ? (
                  <span className="ml-auto flex items-center gap-1 font-medium text-admin-good-ink">
                    <CheckCircle size={18} weight="fill" aria-hidden />
                    {t("returns_done")}
                  </span>
                ) : (
                  <span className="ml-auto font-medium">{t("returns_pending", { count: pending })}</span>
                )}
              </div>
              <button type="button" aria-label={t("returns_all_of", { material })} disabled={pending === 0}
                className={`${BUTTON} mt-2 w-full`} onClick={() => void set(materialId, out)}>
                {t("returns_all")}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
