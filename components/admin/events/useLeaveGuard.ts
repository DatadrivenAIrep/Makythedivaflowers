"use client";
import { useEffect, useRef } from "react";

/** Sends what is being typed: Safari on iPad does not leave a field when a button is tapped. */
export function leaveField() {
  const active = document.activeElement;
  if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) active.blur();
}

type Guard = {
  wouldLoseWork: () => boolean;
  /** Waits for what is being saved; false when something was lost on the way. */
  finishSaving: () => Promise<boolean>;
  confirmLeave: () => boolean;
  go: (href: string) => void;
};

/** The page a tap leads to inside the site, or null when the sheet stays open or the browser asks by itself. */
function destination(e: MouseEvent): string | null {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null;
  const link = e.target instanceof Element ? e.target.closest("a") : null;
  if (!link?.href || (link.target && link.target !== "_self") || link.hasAttribute("download")) return null;
  const url = new URL(link.href);
  if (url.origin !== location.origin || (url.hash && url.pathname === location.pathname)) return null;
  return url.pathname + url.search + url.hash;
}

/**
 * The panel's tabs change page without the browser's own warning, so a tap on any link first
 * lets the saves finish and asks only if something is really going to be lost.
 */
export function useLeaveGuard(guard: Guard) {
  const latest = useRef(guard);
  useEffect(() => { latest.current = guard; });

  useEffect(() => {
    let waiting = false;
    let gone = false;
    function onClick(e: MouseEvent) {
      const href = destination(e);
      if (!href) return;
      leaveField();
      if (!waiting && !latest.current.wouldLoseWork()) return;
      e.preventDefault();
      e.stopPropagation();
      if (waiting) return;
      waiting = true;
      void latest.current.finishSaving().then((saved) => {
        waiting = false;
        if (gone) return;
        if ((saved && !latest.current.wouldLoseWork()) || latest.current.confirmLeave()) latest.current.go(href);
      });
    }
    // On window, to be ahead of the links' own handlers.
    window.addEventListener("click", onClick, true);
    return () => {
      gone = true;
      window.removeEventListener("click", onClick, true);
    };
  }, []);
}
