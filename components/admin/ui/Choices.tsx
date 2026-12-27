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
  /** `radio` when exactly one is always on; `tabs` when each opens its own panel. */
  as?: "toggle" | "radio" | "tabs";
  /** With `tabs`: the id of the panel each one opens. The tab itself is `${panelId}-tab`. */
  panelId?: (id: T) => string;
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
export default function Choices<T extends string>({ label, options, value, onChange, look = "pills", as = "toggle", panelId, showLabel }: Props<T>) {
  const c = LOOK[look];
  const labelId = useId();
  /** Arrows, Home and End move between tabs and open them, as in any tab strip. */
  function onKeyDown(e: React.KeyboardEvent<HTMLElement>) {
    const at = options.findIndex((o) => o.id === value);
    const last = options.length - 1;
    const to = { ArrowRight: at === last ? 0 : at + 1, ArrowLeft: at <= 0 ? last : at - 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    onChange(options[to].id);
    e.currentTarget.querySelectorAll<HTMLElement>("[role=tab]")[to]?.focus();
  }
  const state = (id: T, on: boolean) => {
    if (as === "radio") return { role: "radio", "aria-checked": on };
    if (as === "toggle") return { "aria-pressed": on };
    // Only the open panel exists, so only its tab can point at it.
    return { role: "tab", "aria-selected": on, tabIndex: on ? 0 : -1, id: panelId && `${panelId(id)}-tab`, "aria-controls": on ? panelId?.(id) : undefined };
  };
  const group = (
    <div role={{ radio: "radiogroup", tabs: "tablist", toggle: "group" }[as]} onKeyDown={as === "tabs" ? onKeyDown : undefined} aria-label={showLabel ? undefined : label} aria-labelledby={showLabel ? labelId : undefined} className={c.group}>
      {options.map((o) => {
        const on = value === o.id;
        return (
          <button key={o.id} type="button" disabled={o.disabled} title={o.disabled ? o.hint : undefined} onClick={() => onChange(o.id)}
            {...state(o.id, on)}
            className={`${c.button} focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-rouge ${on ? c.on : c.off}`}>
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
