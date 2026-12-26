"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { X } from "@phosphor-icons/react/dist/ssr";
import { materialLabel } from "@/lib/event-format";
import type { RecipeInput } from "@/lib/event-storage";
import { findItem, type EventItem, type Material, type MaterialKind } from "@/lib/events";
import type { SaveResult } from "./activity";
import MaterialPicker from "./MaterialPicker";
import SavedField from "./SavedField";
import Swatch from "./Swatch";
import { useSavedValue } from "./useSavedValue";
import type { OpInput } from "./useSheet";
import { ICON_BUTTON, TEXT_BUTTON } from "./styles";

type Props = {
  item: EventItem;
  materials: Record<string, Material>;
  runOp: (op: OpInput) => Promise<SaveResult>;
  /** More buttons for the row that adds materials. */
  children?: React.ReactNode;
};

const recipeOf = (item: EventItem): RecipeInput[] =>
  item.recipe.map(({ materialId, qtyPerItem, rented }) => ({ materialId, qtyPerItem, rented }));
const lineKey = (l: { materialId: string; rented: boolean }) => `${l.materialId}|${l.rented}`;

export default function RecipeEditor({ item, materials, runOp, children }: Props) {
  const t = useTranslations("admin_events");
  // Built when its turn to be sent comes, on the newest recipe: never on one that is already old.
  const [lines, commit] = useSavedValue(recipeOf(item), (_, change) =>
    runOp((sheet) => {
      const current = findItem(sheet, item.id);
      const base = current && recipeOf(current);
      const next = base && change(base);
      return next ? { op: "recipe.set", itemId: item.id, base, lines: next } : null;
    }),
  );
  const [picking, setPicking] = useState<MaterialKind | null>(null);
  // Names of materials the sheet doesn't list until the save answers.
  const [picked, setPicked] = useState<Record<string, Material>>({});
  const [focus, setFocus] = useState<{ materialId: string } | null>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!focus) return;
    const input = list.current?.querySelector<HTMLInputElement>(`[data-material="${focus.materialId}"] input`);
    input?.focus();
    input?.select();
  }, [focus]);

  function pick(m: Material) {
    const rented = m.kind === "base" && m.rentableDefault;
    setPicked((p) => ({ ...p, [m.id]: m }));
    setPicking(null);
    setFocus({ materialId: m.id });
    const line = { materialId: m.id, qtyPerItem: 1, rented };
    const has = (recipe: RecipeInput[]) => recipe.some((l) => lineKey(l) === lineKey(line));
    if (!has(lines)) void commit((previous) => (has(previous) ? previous : [...previous, line]));
  }

  /** Null, so nothing is sent, when the line is gone or no longer has the quantity being changed. */
  const change = (key: string, patch: Partial<RecipeInput>, fromQty?: string) =>
    commit((previous) => {
      const isIt = (l: RecipeInput) => lineKey(l) === key && (fromQty === undefined || String(l.qtyPerItem) === fromQty);
      return previous.some(isIt) ? previous.map((l) => (isIt(l) ? { ...l, ...patch } : l)) : null;
    });

  function saveQty(key: string, current: number, text: string, from: string) {
    const qty = Number(text.replace(",", "."));
    if (!text || !Number.isFinite(qty) || qty <= 0 || qty === current) return false;
    return change(key, { qtyPerItem: qty }, from);
  }

  return (
    <div>
      <h4 className={lines.length > 0 ? "mb-1 text-sm text-mute-500" : "sr-only"}>{t("recipe")}</h4>
      <ul ref={list}>
        {lines.map((line, index) => {
          const material = materials[line.materialId] ?? picked[line.materialId];
          const label = material ? materialLabel(material) : "";
          // Saving gives lines new ids, so the key is the material and which of its lines this is.
          const nth = lines.slice(0, index).filter((l) => l.materialId === line.materialId).length;
          return (
            <li key={`${line.materialId}#${nth}`} data-material={line.materialId} className="flex flex-wrap items-center gap-2 border-t border-mute-200 text-base">
              <SavedField quiet value={String(line.qtyPerItem)} label={t("qty_of", { material: label })} inputMode="decimal"
                className="-ml-3 w-16 text-lg! font-bold tabular-nums" onSave={(text, from) => saveQty(lineKey(line), line.qtyPerItem, text, from)} />
              {material && <Swatch material={material} />}
              <span className="min-w-0 flex-1 leading-snug">{label}</span>
              {material && material.kind === "flower" && (
                <span className="text-[15px] text-mute-500">{t(material.unit === "bunch" ? "unit_bunch" : "unit_stem")}</span>
              )}
              {material?.kind === "base" && (
                <label className={`flex min-h-11 items-center gap-2 text-[15px] ${line.rented ? "font-medium text-rouge" : "text-mute-500"}`}>
                  <input type="checkbox" checked={line.rented} className="size-5 accent-rouge"
                    onChange={(e) => void change(lineKey(line), { rented: e.target.checked })} />
                  {t("rented")}
                </label>
              )}
              <button type="button" aria-label={t("remove_named", { name: label })} className={`${ICON_BUTTON} -mr-3`}
                onClick={() => void commit((previous) => previous.filter((l) => lineKey(l) !== lineKey(line)))}>
                <X size={16} weight="bold" />
              </button>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap gap-x-4">
        <button type="button" onClick={() => setPicking("flower")} className={TEXT_BUTTON}>{t("add_flower")}</button>
        <button type="button" onClick={() => setPicking("base")} className={TEXT_BUTTON}>{t("add_base")}</button>
        {children}
      </div>
      {picking && <MaterialPicker key={picking} kind={picking} onPick={pick} onClose={() => setPicking(null)} />}
    </div>
  );
}
