import { useId } from "react";
import { LABEL } from "./Field";

type Props<T extends string> = {
  label: string;
  /** `hint` says why an option is off. */
  options: readonly { id: T; label: string; disabled?: boolean; hint?: string }[];
  /** null when none of them is what's on screen. */
  value: T | null;
  onChange: (id: T) => void;
  /** `segmented` is for switching what a screen shows; `pills`, for a choice inside a form. */
  look?: "pills" | "segmented";
  /** `radio` when exactly one is always on. */
  as?: "toggle" | "radio";
  /** Write the label above, like a field's. */
  showLabel?: boolean;
};

const LOOK = {
  pills: {
    group: "flex flex-wrap gap-2",
    button: "min-h-11 rounded-full border px-3.5 text-sm font-medium transition-colors",
    on: "border-ink bg-ink text-white",
    off: "border-ink/15 bg-white text-mute-600 enabled:hover:border-ink disabled:bg-admin-neutral disabled:text-mute-500",
  },
  segmented: {
    group: "flex max-w-full flex-wrap rounded-[24px] bg-admin-neutral p-0.5 sm:inline-flex",
    button: "min-h-11 min-w-11 flex-auto whitespace-nowrap rounded-full px-3.5 text-sm font-medium transition-colors",
    on: "bg-white font-bold text-ink shadow-sm",
    off: "text-admin-neutral-ink enabled:hover:text-ink disabled:cursor-not-allowed disabled:opacity-50",
  },
};

/** Pick one of a few, all in view. */
export default function Choices<T extends string>({ label, options, value, onChange, look = "pills", as = "toggle", showLabel }: Props<T>) {
  const c = LOOK[look];
  const labelId = useId();
  const radio = as === "radio";
  const group = (
    <div role={radio ? "radiogroup" : "group"} aria-label={showLabel ? undefined : label} aria-labelledby={showLabel ? labelId : undefined} className={c.group}>
      {options.map((o) => {
        const on = value === o.id;
        return (
          <button key={o.id} type="button" disabled={o.disabled} title={o.disabled ? o.hint : undefined} onClick={() => onChange(o.id)}
            {...(radio ? { role: "radio", "aria-checked": on } : { "aria-pressed": on })}
            className={`${c.button} ${on ? c.on : c.off}`}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
  if (!showLabel) return group;
  return (
    <div className="min-w-0">
      <div id={labelId} className={LABEL}>{label}</div>
      {group}
    </div>
  );
}
