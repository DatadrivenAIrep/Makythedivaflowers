"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { X } from "@phosphor-icons/react/dist/ssr";
import { materialLabel } from "@/lib/event-format";
import type { EventOp } from "@/lib/event-storage";
import type { EventItem, Material, MaterialKind } from "@/lib/events";
import MaterialPicker from "./MaterialPicker";
import SavedField from "./SavedField";
import { useSavedValue } from "./useSavedValue";
import { BUTTON } from "./styles";

type Props = {
  item: EventItem;
  materials: Record<string, Material>;
  runOp: (op: EventOp) => Promise<boolean>;
};

const lineKey = (l: { materialId: string; rented: boolean }) => `${l.materialId}|${l.rented}`;

export default function RecipeEditor({ item, materials, runOp }: Props) {
  const t = useTranslations("admin_events");
  const [lines, commit] = useSavedValue(
    item.recipe.map(({ materialId, qtyPerItem, rented }) => ({ materialId, qtyPerItem, rented })),
    (next) => runOp({ op: "recipe.set", itemId: item.id, lines: next }),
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
    if (lines.some((l) => lineKey(l) === lineKey({ materialId: m.id, rented }))) return;
    void commit((previous) => [...previous, { materialId: m.id, qtyPerItem: 1, rented }]);
  }

  const change = (key: string, patch: { qtyPerItem?: number; rented?: boolean }) =>
    commit((previous) => previous.map((l) => (lineKey(l) === key ? { ...l, ...patch } : l)));

  function saveQty(key: string, current: number, text: string) {
    const qty = Number(text.replace(",", "."));
    if (!text || !Number.isFinite(qty) || qty <= 0 || qty === current) return false;
    return change(key, { qtyPerItem: qty });
  }

  return (
    <div>
      <h4 className="mb-1 text-xs font-semibold uppercase text-ink/60">{t("recipe")}</h4>
      <ul ref={list} className="flex flex-col gap-1">
        {lines.map((line, index) => {
          const material = materials[line.materialId] ?? picked[line.materialId];
          const label = material ? materialLabel(material) : "";
          // Saving gives lines new ids, so the key is the material and which of its lines this is.
          const nth = lines.slice(0, index).filter((l) => l.materialId === line.materialId).length;
          return (
            <li key={`${line.materialId}#${nth}`} data-material={line.materialId} className="flex flex-wrap items-center gap-2 text-sm">
              <SavedField value={String(line.qtyPerItem)} label={t("qty_of", { material: label })} inputMode="decimal"
                className="w-20 text-right" onSave={(text) => saveQty(lineKey(line), line.qtyPerItem, text)} />
              <span className="min-w-0 flex-1">{label}</span>
              {material && material.kind === "flower" && (
                <span className="text-xs text-ink/60">{t(material.unit === "bunch" ? "unit_bunch" : "unit_stem")}</span>
              )}
              {material?.kind === "base" && (
                <label className="flex min-h-11 items-center gap-1">
                  <input type="checkbox" checked={line.rented} className="size-5"
                    onChange={(e) => void change(lineKey(line), { rented: e.target.checked })} />
                  {t("rented")}
                </label>
              )}
              <button type="button" aria-label={t("remove_named", { name: label })} className={BUTTON}
                onClick={() => void commit((previous) => previous.filter((l) => lineKey(l) !== lineKey(line)))}>
                <X size={16} weight="bold" />
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-2 flex gap-2">
        <button type="button" onClick={() => setPicking("flower")} className={BUTTON}>{t("add_flower")}</button>
        <button type="button" onClick={() => setPicking("base")} className={BUTTON}>{t("add_base")}</button>
      </div>
      {picking && <MaterialPicker key={picking} kind={picking} onPick={pick} onClose={() => setPicking(null)} />}
    </div>
  );
}
