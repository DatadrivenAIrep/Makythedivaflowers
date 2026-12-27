"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { X } from "@phosphor-icons/react/dist/ssr";
import { materialLabel } from "@/lib/event-format";
import { TEXT_LIMITS, normalizeMaterialKey, normalizeText, type Material, type MaterialKind, type MaterialUnit } from "@/lib/events";
import { ALERT, FIELD, ICON_BUTTON, PRIMARY } from "./styles";
import Swatch from "./Swatch";
import { useOneAtATime } from "./useOneAtATime";

type Props = { kind: MaterialKind; onPick: (m: Material) => void; onClose?: () => void };

const SEARCH_DEBOUNCE_MS = 200;

export default function MaterialPicker({ kind, onPick, onClose }: Props) {
  const t = useTranslations("admin_events");
  const [name, setName] = useState("");
  const [color, setColor] = useState("");
  const [unit, setUnit] = useState<MaterialUnit>("stem");
  const [rentable, setRentable] = useState(false);
  // `q` says which search `materials` answers.
  const [results, setResults] = useState<{ q: string; materials: Material[] } | null>(null);
  const [error, setError] = useState<"search" | "create" | null>(null);
  const [busy, createOnce] = useOneAtATime();
  const flower = kind === "flower";
  // The color narrows the results here: "hydran lila" would match nothing on the server.
  const q = name.trim() || color.trim();

  useEffect(() => {
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/admin/materials?q=${encodeURIComponent(q)}&kind=${kind}`, {
          cache: "no-store",
          signal: abort.signal,
        });
        if (!res.ok) throw new Error(String(res.status));
        const { materials } = (await res.json()) as { materials: Material[] };
        setResults({ q, materials });
        setError(null);
      } catch {
        if (!abort.signal.aborted) setError("search");
      }
    }, SEARCH_DEBOUNCE_MS);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [q, kind]);

  const shown = (results?.materials ?? []).filter((m) => normalizeText(m.color ?? "").includes(normalizeText(color)));
  const key = normalizeMaterialKey(kind, name, color);
  const exact = shown.find((m) => normalizeMaterialKey(m.kind, m.name, m.color) === key);
  const canCreate = name.trim() !== "" && results?.q === q && !exact;
  const newLabel = materialLabel({ name: name.trim(), color: color.trim() || null });

  const create = () => createOnce(async () => {
    try {
      const res = await fetch("/api/admin/materials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(flower
          ? { kind, name: name.trim(), color: color.trim() || undefined, unit }
          : { kind, name: name.trim(), rentableDefault: rentable }),
      });
      if (!res.ok) throw new Error(String(res.status));
      onPick(((await res.json()) as { material: Material }).material);
    } catch {
      setError("create");
    }
  });

  function keys(e: React.KeyboardEvent) {
    if (e.key === "Escape") onClose?.();
    if (e.key !== "Enter") return;
    e.preventDefault();
    const match = exact ?? (shown.length === 1 && results?.q === q ? shown[0] : undefined);
    if (match) onPick(match);
    else if (canCreate && shown.length === 0) void create();
  }

  return (
    <div className="mt-2 flex flex-col gap-2 rounded-admin-card bg-white p-3 shadow-[0_4px_24px_rgb(14_13_12/0.08)]">
      <div className="flex flex-wrap gap-2">
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={keys} maxLength={TEXT_LIMITS.name}
          aria-label={t(flower ? "flower_type" : "base_name")} placeholder={t(flower ? "flower_type" : "base_name")}
          className={`${FIELD} flex-1 basis-32`} />
        {flower && (
          <input value={color} onChange={(e) => setColor(e.target.value)} onKeyDown={keys} maxLength={TEXT_LIMITS.short}
            aria-label={t("color")} placeholder={t("color")} className={`${FIELD} flex-1 basis-32`} />
        )}
        <button type="button" onClick={onClose} aria-label={t("close_search")} className={ICON_BUTTON}>
          <X size={16} weight="bold" />
        </button>
      </div>
      {error && <div role="alert" className={ALERT}>{t(`error_material_${error}`)}</div>}
      <ul className="flex max-h-64 flex-col overflow-y-auto">
        {shown.map((m) => (
          <li key={m.id}>
            <button type="button" onClick={() => onPick(m)} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-base hover:bg-mute-100 active:bg-mute-100">
              <Swatch material={m} />
              {materialLabel(m)}
            </button>
          </li>
        ))}
      </ul>
      {canCreate && (
        <div className="flex flex-wrap items-center gap-2 text-[15px]">
          {flower ? (
            <select value={unit} onChange={(e) => setUnit(e.target.value as MaterialUnit)} aria-label={t("unit")} className={FIELD}>
              <option value="stem">{t("unit_stem")}</option>
              <option value="bunch">{t("unit_bunch")}</option>
            </select>
          ) : (
            <label className="flex min-h-11 items-center gap-2">
              <input type="checkbox" checked={rentable} onChange={(e) => setRentable(e.target.checked)} className="size-5 accent-rouge" />
              {t("usually_rented")}
            </label>
          )}
          <button type="button" onClick={() => void create()} disabled={busy}
            className={`${PRIMARY} flex-1`}>
            {t("create_material", { name: newLabel })}
          </button>
        </div>
      )}
    </div>
  );
}
