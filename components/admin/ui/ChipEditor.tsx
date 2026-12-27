"use client";
import { useId, useState } from "react";
import { Plus, X } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import { cn } from "@/lib/cn";
import { FIELD, LABEL } from "./Field";
import { TONE_FILL, type StatusTone } from "./status-tones";

type Props = {
  label: string;
  items: string[];
  tone?: StatusTone;
  suggestions?: string[];
  placeholder: string;
  addLabel: string;
  removeLabel: (item: string) => string;
  /** Both answer whether it was saved: what was typed goes away only when it was. */
  onAdd: (value: string) => Promise<boolean>;
  onRemove: (value: string) => Promise<boolean>;
};

/** Short words kept on a record: each one can be taken off, and a field adds the next. */
export default function ChipEditor({ label, items, tone = "neutral", suggestions = [], placeholder, addLabel, removeLabel, onAdd, onRemove }: Props) {
  const id = useId();
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = draft.trim();
    if (!value || busy) return;
    setBusy(true);
    if (await onAdd(value)) setDraft("");
    setBusy(false);
  }

  return (
    <div className="min-w-0">
      <label htmlFor={id} className={LABEL}>{label}</label>
      {items.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-2">
          {items.map((item) => (
            <li key={item} data-tone={tone} className={`inline-flex max-w-full items-center rounded-full pl-3.5 text-sm font-medium ${TONE_FILL[tone]}`}>
              <span className="min-w-0 [overflow-wrap:anywhere]">{item}</span>
              <button type="button" aria-label={removeLabel(item)} onClick={() => void onRemove(item)}
                className="grid size-11 shrink-0 place-items-center rounded-full opacity-70 transition-opacity hover:opacity-100 focus-visible:outline-2 focus-visible:outline-rouge">
                <X size={14} weight="bold" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={(e) => void submit(e)} className="flex max-w-sm gap-2">
        <input id={id} value={draft} onChange={(e) => setDraft(e.target.value)} disabled={busy} placeholder={placeholder}
          list={suggestions.length > 0 ? `${id}-list` : undefined} className={cn(FIELD, "flex-1")} />
        {suggestions.length > 0 && <datalist id={`${id}-list`}>{suggestions.map((s) => <option key={s} value={s} />)}</datalist>}
        <AdminButton type="submit" icon={Plus} disabled={busy} aria-label={`${addLabel}: ${label}`}>{addLabel}</AdminButton>
      </form>
    </div>
  );
}
