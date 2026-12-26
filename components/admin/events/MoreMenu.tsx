"use client";
import { useEffect, useId, useRef, useState } from "react";
import { DotsThree } from "@phosphor-icons/react/dist/ssr";

type Action = { label: string; text: string; icon: React.ReactNode; onSelect: () => void; disabled?: boolean; danger?: boolean };

/**
 * The "⋯" button that keeps moving and deleting out of the way. `label` is the full
 * name for screen readers ("Borrar la pieza Ramo"); `text` is what is seen.
 */
export default function MoreMenu({ label, actions }: { label: string; actions: Action[] }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    // Scrolling closes it, so it has to open fully in sight.
    menu.current?.scrollIntoView?.({ block: "nearest" });
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative shrink-0"
      onBlur={(e) => { if (e.relatedTarget && !root.current?.contains(e.relatedTarget)) setOpen(false); }}>
      <button ref={trigger} type="button" aria-label={label} aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
        className="grid size-11 place-items-center rounded-full text-mute-500 transition-[background-color,transform] hover:bg-ink/5 active:scale-95 aria-expanded:bg-ink/5 aria-expanded:text-ink">
        <DotsThree size={24} weight="bold" />
      </button>
      {open && (
        <div ref={menu} id={id} className="absolute right-0 top-full z-20 mt-1 scroll-mb-24 min-w-52 origin-top-right rounded-2xl bg-white p-1.5 shadow-[0_12px_40px_rgb(14_13_12/0.18)]">
          {actions.map((a) => (
            <button key={a.label} type="button" aria-label={a.label} disabled={a.disabled}
              onClick={() => { trigger.current?.focus(); setOpen(false); a.onSelect(); }}
              className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] hover:bg-mute-100 active:bg-mute-100 disabled:opacity-35 ${a.danger ? "text-error" : ""}`}>
              {a.icon}
              {a.text}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
