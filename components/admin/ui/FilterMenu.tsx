"use client";
import { useState } from "react";
import { CaretDown } from "@phosphor-icons/react/dist/ssr";
import { useDisclosure } from "./useDisclosure";

type Props = {
  label: string;
  options: readonly { id: string; label: string }[];
  selected: string[] | undefined;
  /** Called on every tick; undefined when nothing is left chosen. */
  onChange: (next: string[] | undefined) => void;
  clearLabel: string;
};

const LIST_WIDTH = 256;

/** A filter with several choices. Its button says what is chosen, so nothing else on the screen has to. */
export default function FilterMenu({ label, options, selected = [], onChange, clearLabel }: Props) {
  const { open, setOpen, panelId, rootRef, triggerRef, onBlur } = useDisclosure();
  const [fromRight, setFromRight] = useState(false);
  const on = selected.length > 0;
  const text = selected.length > 1 ? `${label}: ${selected.length}`
    : on ? `${label}: ${options.find((o) => o.id === selected[0])?.label ?? selected[0]}`
    : label;

  function press() {
    const left = rootRef.current?.getBoundingClientRect().left ?? 0;
    setFromRight(left + LIST_WIDTH + 16 > document.documentElement.clientWidth);
    setOpen((o) => !o);
  }

  function toggle(id: string) {
    const next = selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id];
    onChange(next.length > 0 ? next : undefined);
  }

  return (
    // On phones the list hangs from the whole row of filters, so it never sticks out of the screen.
    <div ref={rootRef} onBlur={onBlur} className="md:relative">
      <button ref={triggerRef} type="button" aria-expanded={open} aria-controls={open ? panelId : undefined} onClick={press}
        className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors ${
          on ? "border-rouge/40 bg-admin-brand text-admin-brand-ink" : "border-ink/15 bg-white text-ink hover:border-ink"
        }`}>
        {text}
        <CaretDown size={14} weight="bold" aria-hidden className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div id={panelId} role="group" aria-label={label}
          className={`absolute inset-x-0 top-full z-[5] mt-1.5 max-h-[60dvh] overflow-y-auto rounded-admin-card border border-admin-line bg-white p-1.5 shadow-[0_16px_44px_-12px_rgb(14_13_12/0.28)] md:w-64 ${fromRight ? "md:left-auto" : "md:right-auto"}`}>
          {options.map((o) => (
            <label key={o.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-[15px] text-ink hover:bg-admin-neutral">
              <input type="checkbox" checked={selected.includes(o.id)} onChange={() => toggle(o.id)} className="size-[18px] accent-rouge" />
              {o.label}
            </label>
          ))}
          {on && (
            <button type="button" onClick={() => { onChange(undefined); triggerRef.current?.focus(); }}
              className="mt-1 flex min-h-11 w-full items-center border-t border-admin-line px-3 text-left text-[15px] font-medium text-rouge hover:underline">
              {clearLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
