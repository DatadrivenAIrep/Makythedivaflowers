"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useActivity, type SaveResult } from "./activity";
import { BUTTON, FIELD, QUIET_FIELD } from "./styles";

type Props = {
  value: string;
  label: string;
  /**
   * `from` is the value the person was changing, which may no longer be the current one.
   * Returning false means the text makes no sense here, and puts the current value back.
   */
  onSave: (next: string, from: string) => false | Promise<SaveResult | false>;
  multiline?: boolean;
  /** Renders a select, which saves as soon as it changes. */
  options?: { value: string; label: string }[];
  selectOnMount?: boolean;
  /** Looks like plain text until it is touched. */
  quiet?: boolean;
  className?: string;
  type?: string;
  inputMode?: "text" | "decimal" | "numeric" | "tel" | "email";
  list?: string;
  placeholder?: string;
  maxLength?: number;
};

type State = {
  /** The last `value` received. */
  seen: string;
  /** What the server holds or has been asked to hold. */
  sent: string;
  draft: string;
  /** The value the draft was typed over. */
  from: string;
  saving: number;
  failed: boolean;
};

/** Where the box can't grow with its text (older Safari), enough rows to read it all. */
const rowsFor = (text: string) => Math.min(20, Math.max(2, text.split("\n").reduce((n, line) => n + Math.max(1, Math.ceil(line.length / 40)), 0)));

/**
 * A field that saves itself: text on blur (or Enter), selects on change. Text that could
 * not be saved stays, marked, and is sent again on the next blur; a number or a choice,
 * quick to enter again, goes back to the current value.
 */
export default function SavedField({ value, label, onSave, multiline, options, selectOnMount, quiet, className = "", ...input }: Props) {
  const t = useTranslations("admin_events");
  const drafts = useActivity()?.drafts;
  const recovered = useActivity()?.recovered;
  const id = useId();
  const [state, setState] = useState<State>({ seen: value, sent: value, draft: value, from: value, saving: 0, failed: false });
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const commits = useRef(0);
  const isText = !options && !input.type && input.inputMode !== "decimal" && input.inputMode !== "numeric";

  if (value !== state.seen) {
    const typing = state.failed || state.draft.trim() !== state.sent;
    // While a save is under way, what it is saving stays in sight until its answer comes.
    const waiting = !typing && state.saving > 0;
    setState({
      ...state,
      seen: value,
      sent: waiting ? state.sent : value,
      draft: typing || waiting ? state.draft : value,
      from: typing ? state.from : value,
    });
  }

  useEffect(() => {
    if (!selectOnMount) return;
    ref.current?.focus();
    ref.current?.select();
  }, [selectOnMount]);

  useEffect(() => () => { drafts?.delete(id); }, [drafts, id]);

  async function commit(raw: string) {
    const next = raw.trim();
    drafts?.delete(id);
    if (next === state.sent) {
      // Nothing new to save. Show what was last sent: the server's answer may still be on its way.
      setState((s) => ({ ...s, draft: s.sent, failed: false }));
      return;
    }
    const { from, failed } = state;
    const mine = ++commits.current;
    setState((s) => ({ ...s, sent: next, saving: s.saving + 1, failed: false }));
    const result = await onSave(next, from);
    // A later commit of this field decides what it shows.
    if (mine !== commits.current) return setState((s) => ({ ...s, saving: s.saving - 1 }));
    if (result === "failed" && isText) {
      drafts?.add(id);
      setState((s) => ({ ...s, saving: s.saving - 1, sent: from, from, failed: true }));
      return;
    }
    if (result === "saved" && failed) recovered?.();
    setState((s) => {
      const untouched = s.draft.trim() === next;
      return { ...s, saving: s.saving - 1, sent: s.seen, draft: untouched ? s.seen : s.draft, from: untouched ? s.seen : s.from };
    });
  }

  function edit(draft: string) {
    if (draft.trim() === state.sent) drafts?.delete(id);
    else drafts?.add(id);
    setState((s) => ({ ...s, draft }));
  }

  const noticeId = `${id}-notice`;
  const shared = {
    "aria-label": label,
    "aria-invalid": state.failed || undefined,
    "aria-describedby": state.failed ? noticeId : undefined,
    value: state.draft,
    className: `${quiet ? QUIET_FIELD : FIELD} ${className} ${state.failed ? "bg-admin-urgent! outline-2 outline-admin-urgent-ink" : ""}`,
  };

  if (options) {
    return (
      <select {...shared} onChange={(e) => { edit(e.target.value); void commit(e.target.value); }}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    );
  }
  return (
    <>
      {multiline ? (
        <textarea {...shared} ref={ref} rows={rowsFor(state.draft)} placeholder={input.placeholder} maxLength={input.maxLength} className={`${shared.className} field-sizing-content resize-none py-2.5 leading-snug`}
          onChange={(e) => edit(e.target.value)} onBlur={(e) => void commit(e.target.value)} />
      ) : (
        <input {...shared} {...input} ref={ref}
          onChange={(e) => edit(e.target.value)} onBlur={(e) => void commit(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
      )}
      {state.failed && (
        <div className="flex basis-full items-center gap-2 text-[15px] text-admin-urgent-ink">
          <span id={noticeId}>{t("unsaved")}</span>
          <button type="button" aria-label={t("retry_named", { name: label })} className={BUTTON}
            onClick={() => void commit(state.draft)}>
            {t("retry")}
          </button>
        </div>
      )}
    </>
  );
}
