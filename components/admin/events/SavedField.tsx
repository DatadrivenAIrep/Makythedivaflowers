"use client";
import { useEffect, useRef, useState } from "react";
import { FIELD } from "./styles";

type Props = {
  value: string;
  label: string;
  /** Returning (or resolving) false puts the previous value back. */
  onSave: (next: string) => boolean | Promise<boolean>;
  multiline?: boolean;
  /** Renders a select, which saves as soon as it changes. */
  options?: { value: string; label: string }[];
  selectOnMount?: boolean;
  className?: string;
  type?: string;
  inputMode?: "text" | "decimal" | "numeric" | "tel" | "email";
  list?: string;
  placeholder?: string;
};

/** A field that saves itself: text on blur (or Enter), selects on change. */
export default function SavedField({ value, label, onSave, multiline, options, selectOnMount, className = "", ...input }: Props) {
  // `sent` is what the server holds or has been asked to hold.
  const [state, setState] = useState({ seen: value, sent: value, draft: value });
  const ref = useRef<HTMLInputElement>(null);

  // A new value from the server replaces the draft, unless there is newer typing on top of it.
  if (value !== state.seen) {
    const dirty = state.draft.trim() !== state.sent && state.draft !== state.seen;
    setState({ seen: value, sent: value, draft: dirty ? state.draft : value });
  }

  useEffect(() => {
    if (!selectOnMount) return;
    ref.current?.focus();
    ref.current?.select();
  }, [selectOnMount]);

  async function commit(raw: string) {
    const next = raw.trim();
    if (next === state.sent) {
      // Nothing new to save. Show what was last sent: the server's answer may still be on its way.
      setState((s) => ({ ...s, draft: s.sent }));
      return;
    }
    setState((s) => ({ ...s, sent: next }));
    if (await onSave(next)) return;
    setState((s) => ({ ...s, sent: s.seen, draft: s.draft.trim() === next ? s.seen : s.draft }));
  }

  const edit = (draft: string) => setState((s) => ({ ...s, draft }));
  const shared = { "aria-label": label, value: state.draft, className: `${FIELD} ${className}` };

  if (options) {
    return (
      <select {...shared} onChange={(e) => { edit(e.target.value); void commit(e.target.value); }}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    );
  }
  if (multiline) {
    return (
      <textarea {...shared} rows={3} placeholder={input.placeholder} className={`${shared.className} py-2`}
        onChange={(e) => edit(e.target.value)} onBlur={(e) => void commit(e.target.value)} />
    );
  }
  return (
    <input {...shared} {...input} ref={ref}
      onChange={(e) => edit(e.target.value)} onBlur={(e) => void commit(e.target.value)}
      onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
  );
}
