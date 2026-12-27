"use client";
import { useEffect, useId, useRef, useState } from "react";

/** A list that opens under its button: Escape, a press outside or the focus leaving closes it. */
export function useDisclosure() {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const onBlur = (e: React.FocusEvent) => {
    if (e.relatedTarget && !rootRef.current?.contains(e.relatedTarget)) setOpen(false);
  };

  return { open, setOpen, panelId, rootRef, triggerRef, onBlur };
}
