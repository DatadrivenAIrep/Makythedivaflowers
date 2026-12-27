type Props<T extends string> = {
  label: string;
  options: readonly { id: T; label: string }[];
  /** null when none of them is what's on screen. */
  value: T | null;
  onChange: (id: T) => void;
  /** `segmented` is for switching what a screen shows; `pills`, for a choice inside a form. */
  look?: "pills" | "segmented";
};

const LOOK = {
  pills: {
    group: "flex flex-wrap gap-2",
    button: "min-h-11 rounded-full border px-3.5 text-sm font-medium transition-colors",
    on: "border-ink bg-ink text-white",
    off: "border-ink/15 bg-white text-mute-600 hover:border-ink",
  },
  segmented: {
    group: "flex max-w-full rounded-full bg-admin-neutral p-0.5 sm:inline-flex",
    button: "min-h-11 min-w-11 flex-1 whitespace-nowrap rounded-full px-3.5 text-sm font-medium transition-colors",
    on: "bg-white font-bold text-ink shadow-sm",
    off: "text-admin-neutral-ink hover:text-ink",
  },
};

/** Pick one of a few, all in view. */
export default function Choices<T extends string>({ label, options, value, onChange, look = "pills" }: Props<T>) {
  const c = LOOK[look];
  return (
    <div role="group" aria-label={label} className={c.group}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)}
          className={`${c.button} ${value === o.id ? c.on : c.off}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
