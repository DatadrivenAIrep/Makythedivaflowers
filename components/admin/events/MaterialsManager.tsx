"use client";
import { useId, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft } from "@phosphor-icons/react/dist/ssr";
import PageHeading from "@/components/admin/ui/PageHeading";
import { materialLabel } from "@/lib/event-format";
import { TEXT_LIMITS, normalizeMaterialKey, normalizeText, type Material, type MaterialKind } from "@/lib/events";
import type { SaveResult } from "./activity";
import MaterialPicker from "./MaterialPicker";
import SavedField from "./SavedField";
import { useSavedValue } from "./useSavedValue";
import { ALERT, BUTTON, HEADING, PRIMARY, SEARCH, TEXT_BUTTON } from "./styles";
import Swatch from "./Swatch";

type Row = Material & { usedInItems: number };
type Patch = Partial<Pick<Material, "name" | "color" | "unit" | "rentableDefault">>;
type ErrorKey = "error_material_save" | "error_unit_in_use" | "error_merge_unit" | "error_merge";
/** What one row is telling or asking; only one row does at a time. */
type Notice = { id: string } & (
  | { kind: "pick" }
  | { kind: "confirm"; into: Material; duplicate: boolean }
  | { kind: "error"; message: ErrorKey }
);

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

async function fetchMaterials(): Promise<Row[]> {
  const res = await fetch("/api/admin/materials?usage=1", { cache: "no-store" });
  if (!res.ok) throw new Error(String(res.status));
  return ((await res.json()) as { materials: Row[] }).materials;
}

export default function MaterialsManager({ locale, initial }: { locale: string; initial: Row[] }) {
  const t = useTranslations("admin_events");
  const [materials, setMaterials] = useState(initial);
  const [filter, setFilter] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [merging, setMerging] = useState(false);
  const sending = useRef(false);

  const fail = (id: string, message: ErrorKey) => setNotice({ id, kind: "error", message });

  /** The API says only that the name is taken: find by whom, here or in a fresh list. */
  async function findClash(row: Row, patch: Patch) {
    const next = { ...row, ...patch };
    const key = normalizeMaterialKey(row.kind, next.name, next.color);
    const clash = (list: Row[]) =>
      list.find((m) => m.id !== row.id && normalizeMaterialKey(m.kind, m.name, m.color) === key);
    const known = clash(materials);
    if (known) return known;
    const fresh = await fetchMaterials();
    setMaterials(fresh);
    return clash(fresh);
  }

  /** False when the list refuses the change, which its notice explains; the row then shows the old value. */
  async function save(row: Row, patch: Patch): Promise<SaveResult | false> {
    setNotice((n) => (n?.id === row.id ? null : n));
    try {
      const res = await fetch(`/api/admin/materials/${row.id}`, json("PATCH", patch));
      if (res.ok) {
        const { material } = (await res.json()) as { material: Material };
        setMaterials((list) => list.map((m) => (m.id === row.id ? { ...m, ...material } : m)));
        return "saved";
      }
      if (res.status >= 500 || res.status === 401) throw new Error(String(res.status));
      const { error } = (await res.json()) as { error?: string };
      if (error === "in_use") fail(row.id, "error_unit_in_use");
      else {
        const into = error === "duplicate" ? await findClash(row, patch) : undefined;
        if (into) setNotice({ id: row.id, kind: "confirm", into, duplicate: true });
        else fail(row.id, "error_material_save");
      }
      return false;
    } catch {
      fail(row.id, "error_material_save");
      return "failed";
    }
  }

  async function merge(fromId: string, intoId: string) {
    if (sending.current) return;
    sending.current = true;
    setMerging(true);
    try {
      const res = await fetch(`/api/admin/materials/${fromId}/merge`, json("POST", { intoId }));
      if (!res.ok) {
        const { error } = (await res.json()) as { error?: string };
        fail(fromId, error === "unit_mismatch" ? "error_merge_unit" : "error_merge");
      } else {
        setNotice(null);
        // The merge is done even if the reload fails: the old row must not linger.
        setMaterials((list) => list.filter((m) => m.id !== fromId));
        try {
          setMaterials(await fetchMaterials());
          setLoadError(false);
        } catch {
          setLoadError(true);
        }
      }
    } catch {
      fail(fromId, "error_merge");
    } finally {
      sending.current = false;
      setMerging(false);
    }
  }

  const needle = normalizeText(filter);
  const shown = materials.filter((m) => normalizeText(materialLabel(m)).includes(needle));
  const section = (kind: MaterialKind, title: string) => {
    const rows = shown.filter((m) => m.kind === kind);
    if (rows.length === 0) return null;
    return (
      <Section title={title}>
        {rows.map((m) => (
          <MaterialRow key={m.id} material={m} notice={notice?.id === m.id ? notice : null} merging={merging}
            onSave={(patch) => save(m, patch)}
            onNotice={setNotice}
            onMerge={(intoId) => void merge(m.id, intoId)} />
        ))}
      </Section>
    );
  };

  return (
    <div className="mx-auto max-w-4xl pb-16">
      <Link href={`/${locale}/admin/events`} className="inline-flex min-h-11 items-center gap-1.5 text-[15px] text-mute-600 hover:text-ink"><ArrowLeft size={18} aria-hidden /> {t("back")}</Link>
      <div className="mb-6 mt-1"><PageHeading title={t("materials")} /></div>
      <input type="search" value={filter} onChange={(e) => setFilter(e.target.value)}
        aria-label={t("materials_filter")} placeholder={t("materials_filter")} className={`${SEARCH} mb-8`} />

      {loadError && <div role="alert" className={`${ALERT} mb-4`}>{t("error_load")}</div>}

      {shown.length === 0 && (
        <p className="rounded-admin-card border border-admin-line bg-white shadow-admin-card px-6 py-12 text-center text-mute-500">
          {t(materials.length === 0 ? "materials_empty" : "materials_no_results")}
        </p>
      )}
      {section("flower", t("totals_flowers"))}
      {section("base", t("totals_bases"))}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="mb-10">
      <h2 id={headingId} className={`${HEADING} mb-3`}>{title}</h2>
      <ul className="divide-y divide-mute-200 rounded-admin-card border border-admin-line bg-white shadow-admin-card px-5 py-1">{children}</ul>
    </section>
  );
}

function MaterialRow({ material, notice, merging, onSave, onNotice, onMerge }: {
  material: Row;
  notice: Notice | null;
  merging: boolean;
  onSave: (patch: Patch) => Promise<SaveResult | false>;
  onNotice: (next: Notice | null) => void;
  onMerge: (intoId: string) => void;
}) {
  const t = useTranslations("admin_events");
  const { id, kind, unit } = material;
  const label = materialLabel(material);
  const [rentable, setRentable] = useSavedValue(material.rentableDefault, (next) => onSave({ rentableDefault: next }));

  return (
    <li aria-label={label} className="py-3">
      <div className="flex flex-wrap items-center gap-2">
        <Swatch material={material} />
        <SavedField quiet value={material.name} label={t("name_of", { name: label })} className="flex-1 basis-40 font-medium" maxLength={TEXT_LIMITS.name}
          onSave={(name) => (name ? onSave({ name }) : false)} />
        {kind === "flower" ? (
          <>
            <SavedField quiet value={material.color ?? ""} label={t("color_of", { name: label })} placeholder={t("color")}
              className="w-32" maxLength={TEXT_LIMITS.short} onSave={(color) => onSave({ color: color || null })} />
            <SavedField quiet value={unit} label={t("unit_of", { name: label })}
              options={[{ value: "stem", label: t("unit_stem") }, { value: "bunch", label: t("unit_bunch") }]}
              onSave={(next) => onSave({ unit: next as Material["unit"] })} />
          </>
        ) : (
          <>
            <span className="text-[15px] text-mute-500">{t("unit_unit")}</span>
            <label className="flex min-h-11 items-center gap-2 text-[15px]">
              <input type="checkbox" checked={rentable} onChange={(e) => void setRentable(() => e.target.checked)}
                aria-label={t("rented_default_of", { name: label })} className="size-5 accent-rouge" />
              {t("usually_rented")}
            </label>
          </>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 pl-8">
        <span className="text-sm text-mute-500">{t("used_in", { count: material.usedInItems })}</span>
        <button type="button" onClick={() => onNotice({ id, kind: "pick" })}
          aria-label={t("merge_named", { name: label })} className={`${TEXT_BUTTON} text-mute-500!`}>
          {t("merge_with")}
        </button>
      </div>

      {notice?.kind === "pick" && (
        <MaterialPicker kind={kind} onClose={() => onNotice(null)}
          onPick={(into) => { if (into.id !== id) onNotice({ id, kind: "confirm", into, duplicate: false }); }} />
      )}
      {notice?.kind === "error" && (
        <div role="alert" className="mt-2 rounded-admin-card bg-admin-urgent p-4 text-[15px] text-admin-urgent-ink">{t(notice.message)}</div>
      )}
      {notice?.kind === "confirm" && (
        <div role="alert" className="mt-2 flex flex-col gap-2 rounded-admin-card bg-admin-urgent p-4 text-[15px] text-admin-urgent-ink">
          {notice.duplicate && <p className="font-semibold">{t("duplicate_material", { name: materialLabel(notice.into) })}</p>}
          <p>{t("merge_warning", { from: label, into: materialLabel(notice.into) })}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={merging} onClick={() => onMerge(notice.into.id)}
              className={PRIMARY}>{t("merge")}</button>
            <button type="button" disabled={merging} onClick={() => onNotice(null)} className={BUTTON}>{t("cancel")}</button>
          </div>
        </div>
      )}
    </li>
  );
}
