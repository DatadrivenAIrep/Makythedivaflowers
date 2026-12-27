type Props = {
  /** What it turns on and off. */
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  /** Saving: it doesn't answer, and keeps the focus. */
  busy?: boolean;
  /** Can't be used at all. Say why next to it, in the element `describedBy` names. */
  disabled?: boolean;
  describedBy?: string;
  onText: string;
  offText: string;
};

/** On or off, with the word beside it. It shows what it is told, never what was just pressed. */
export default function Switch({ label, checked, onChange, busy, disabled, describedBy, onText, offText }: Props) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} aria-disabled={busy || undefined} aria-describedby={describedBy} disabled={disabled}
      onClick={() => { if (!busy) onChange(!checked); }}
      className={`inline-flex min-h-11 min-w-11 items-center gap-2.5 rounded-full text-sm text-admin-neutral-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rouge disabled:opacity-60 ${busy ? "cursor-progress opacity-60" : ""}`}>
      <span aria-hidden className={`flex h-7 w-12 shrink-0 items-center rounded-full p-[3px] transition-colors ${checked ? "bg-admin-good-ink" : "bg-mute-500"}`}>
        <span className={`size-[22px] rounded-full bg-white shadow-sm transition-transform motion-reduce:transition-none ${checked ? "translate-x-5" : ""}`} />
      </span>
      <span aria-hidden>{checked ? onText : offText}</span>
    </button>
  );
}
