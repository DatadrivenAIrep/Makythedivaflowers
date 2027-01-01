import { useEffect, type RefObject } from "react";

/** A keyboard takes more than this; the browser's own bars, less. */
const KEYBOARD_PX = 120;
/** With less than this, a menu leaves too little to read. */
const SHORT_PX = 500;

function clear() {
  const root = document.documentElement;
  delete root.dataset.keyboard;
  root.style.removeProperty("--keyboard");
  root.style.removeProperty("--view-top");
}

/**
 * While someone writes inside `boxRef` with the keyboard of a phone or a tablet open, `<html>` has
 * `data-keyboard`, and the part of the page's window left in view is between `--view-top` (from its
 * top) and `--keyboard` (from its bottom). On an iPhone the window's own height does not tell:
 * `floorRef`, fixed at its bottom, does not move with the keyboard.
 */
export function useKeyboard(boxRef: RefObject<HTMLElement | null>, floorRef: RefObject<HTMLElement | null>, onChange?: () => void): void {
  // The box went away while they wrote, and its keyboard with it.
  useEffect(() => {
    if (!boxRef.current) clear();
  });

  useEffect(() => {
    const root = document.documentElement;
    const view = window.visualViewport;
    let timer: ReturnType<typeof setTimeout>;

    function measure() {
      const box = boxRef.current;
      const floor = floorRef.current;
      if (!box || !floor) return clear();
      // Zoomed in, the visible part is small without any keyboard.
      const covered = view && view.scale < 1.05 ? floor.getBoundingClientRect().bottom - view.height : 0;
      const isOpen = box.contains(document.activeElement) && (covered > KEYBOARD_PX || window.innerHeight <= SHORT_PX);
      if (isOpen) {
        const slid = view?.offsetTop ?? 0;
        root.dataset.keyboard = "";
        // Safari also slides the page up under the keyboard: that part is no longer covered.
        root.style.setProperty("--keyboard", `${Math.max(0, covered - slid)}px`);
        root.style.setProperty("--view-top", `${slid}px`);
      } else clear();
      onChange?.();
    }
    /** Not at once: the page moving back would take the button from under the finger. */
    const measureSoon = () => {
      clearTimeout(timer);
      timer = setTimeout(measure, 250);
    };

    window.addEventListener("resize", measure);
    document.addEventListener("focusin", measureSoon);
    document.addEventListener("focusout", measureSoon);
    view?.addEventListener("resize", measure);
    view?.addEventListener("scroll", measure);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", measure);
      document.removeEventListener("focusin", measureSoon);
      document.removeEventListener("focusout", measureSoon);
      view?.removeEventListener("resize", measure);
      view?.removeEventListener("scroll", measure);
      clear();
    };
  }, [boxRef, floorRef, onChange]);
}
