"use client";
import { useId, useRef, useState } from "react";
import { Eye, EyeSlash } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import EmptyState from "@/components/admin/ui/EmptyState";
import { FIELD } from "@/components/admin/ui/Field";
import Result, { type Outcome } from "@/components/admin/ui/Result";
import type { SaveOutcome } from "./settings-api";

export type SecretFieldLabels = {
  current: string;
  notSet: string;
  /** The value in use could not be read. */
  unknown: string;
  save: string;
  saving: string;
  delete: string;
  /** These name the credential: there is one of each per field. */
  show: string;
  hide: string;
  confirmDelete: string;
  envSource?: string;
};

type Props = {
  label: string;
  description?: string;
  placeholder: string;
  /** undefined = loading, null = not set, string = masked current value */
  currentMasked: string | null | undefined;
  /** The current value could not be read: it is not «not set». */
  failed?: boolean;
  minLength?: number;
  labels: SecretFieldLabels;
  /** False when the value comes from the server's environment: there is nothing here to remove. */
  canDelete?: boolean;
  onSave: (value: string) => Promise<SaveOutcome>;
  onDelete: () => Promise<SaveOutcome>;
};

export default function SecretField({
  label, description, placeholder, currentMasked, failed = false, minLength = 10, labels, canDelete = true, onSave, onDelete,
}: Props) {
  const id = useId();
  const [input, setInput] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // `busy` reaches the button on the next render; a double press can beat it.
  const working = useRef(false);

  async function run(action: () => Promise<SaveOutcome>) {
    if (working.current) return false;
    working.current = true;
    setBusy(true); setOutcome(null);
    const result = await action();
    working.current = false;
    setBusy(false); setOutcome(result);
    return result.saved;
  }

  async function save() {
    if (await run(() => onSave(input.trim()))) setInput("");
  }

  async function remove() {
    if (working.current || !window.confirm(labels.confirmDelete)) return;
    // Its button goes away with the value, so the keyboard moves on to the box.
    if (await run(onDelete)) inputRef.current?.focus();
  }

  return (
    <div>
      <label htmlFor={id} className="block text-[15px] font-bold text-ink">{label}</label>
      {description && <p className="mt-0.5 text-sm text-mute-600">{description}</p>}

      <div className="flex min-h-11 flex-wrap items-center gap-x-3 text-[15px] text-mute-600">
        {failed ? (
          <p>{labels.unknown}</p>
        ) : currentMasked === undefined ? (
          <div className="flex-1"><EmptyState loaded={false}>{null}</EmptyState></div>
        ) : currentMasked ? (
          <>
            <p>{labels.current} <span className="tabular-nums text-ink">{currentMasked}</span></p>
            {canDelete ? (
              <AdminButton type="button" variant="danger" className="ml-auto" aria-label={`${labels.delete} ${label}`} disabled={busy} onClick={() => void remove()}>
                {labels.delete}
              </AdminButton>
            ) : (
              <span className="ml-auto text-sm">{labels.envSource ?? ""}</span>
            )}
          </>
        ) : (
          <p>{labels.notSet}</p>
        )}
      </div>

      <div className="mt-1 flex flex-wrap gap-2">
        <div className="relative min-w-0 flex-1 basis-56">
          <input ref={inputRef} id={id} type={show ? "text" : "password"} value={input} readOnly={busy}
            onChange={(e) => { setInput(e.target.value); setOutcome(null); }}
            placeholder={placeholder} autoComplete="off" spellCheck={false} className={`${FIELD} pr-12`} />
          <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? labels.hide : labels.show}
            className="absolute right-0 top-0 grid size-11 place-items-center rounded-xl text-mute-600 hover:text-ink focus-visible:outline-2 focus-visible:outline-rouge">
            {show ? <EyeSlash size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
          </button>
        </div>
        <AdminButton type="button" disabled={input.trim().length < minLength || busy} onClick={() => void save()}>
          {busy ? labels.saving : labels.save}
        </AdminButton>
      </div>
      <Result outcome={outcome} />
    </div>
  );
}
