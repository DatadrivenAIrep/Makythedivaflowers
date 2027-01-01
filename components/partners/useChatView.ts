import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ChatMessage } from "@/lib/partner-chat";

/** This close to the end, they are reading the end. */
const NEAR_PX = 80;
/** A keyboard takes more than this; the browser's own bars, less. */
const KEYBOARD_PX = 120;
/** With less than this, the menu leaves too little to read. */
const SHORT_PX = 500;

const edges = (el: Element) => el.getBoundingClientRect();
const lastShop = (messages: ChatMessage[]) => messages.findLast((m) => m.author === "shop")?.id;

/**
 * The page itself scrolls, and the box sticks to its bottom. Everything is measured
 * against the box: on an iPhone the height of the window does not tell what the keyboard covers.
 * `onSeen` gets the newest message of the shop that is really on the screen.
 */
export function useChatView(messages: ChatMessage[], onSeen: (id: string) => void) {
  const titleRef = useRef<HTMLDivElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  /** Fixed at the bottom of the page's own window, which the keyboard does not move. */
  const floorRef = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const newest = useRef(lastShop(messages));
  const last = useRef(messages.at(-1)?.id);
  const [hasNew, setHasNew] = useState(false);

  const look = useCallback(() => {
    const [title, log, box] = [titleRef.current, logRef.current, boxRef.current];
    if (!title || !log || !box) return;
    const all = [...log.querySelectorAll<HTMLElement>("[data-message]")];
    const last = all.at(-1);
    const floor = edges(box).top;
    atEnd.current = !last || edges(last).bottom - floor < NEAR_PX;
    if (document.visibilityState !== "visible") return;
    const ceiling = edges(title).bottom;
    // By its last line: a message cut by the box has not been read to the end.
    const seen = all.findLast((el) => {
      if (el.dataset.author !== "shop") return false;
      const { bottom } = edges(el);
      return bottom > ceiling && bottom <= floor + 1;
    })?.dataset.message;
    if (!seen) return;
    if (seen === newest.current) setHasNew(false);
    onSeen(seen);
  }, [onSeen]);

  const toEnd = useCallback(() => {
    atEnd.current = true;
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" });
    look();
  }, [look]);

  /** After something changed size: whoever was at the end stays there. */
  const settle = useCallback(() => (atEnd.current ? toEnd() : look()), [toEnd, look]);

  // After the browser and Next have placed the page, or they would take it back to the top.
  useEffect(() => {
    toEnd();
  }, [toEnd]);

  useLayoutEffect(() => {
    const id = lastShop(messages);
    const isNew = id !== newest.current;
    newest.current = id;
    if (isNew && !atEnd.current) setHasNew(true);
    const end = messages.at(-1)?.id;
    const hasGrown = end !== last.current;
    last.current = end;
    if (hasGrown) settle();
    else look();
  }, [messages, settle, look]);

  useEffect(() => {
    const root = document.documentElement;
    const view = window.visualViewport;
    let timer: ReturnType<typeof setTimeout>;

    function measure() {
      const box = boxRef.current;
      const floor = floorRef.current;
      if (!box || !floor) return;
      // Zoomed in, the visible part is small without any keyboard.
      const covered = view && view.scale < 1.05 ? edges(floor).bottom - view.height : 0;
      const isOpen = box.contains(document.activeElement) && (covered > KEYBOARD_PX || window.innerHeight <= SHORT_PX);
      if (isOpen) {
        root.dataset.keyboard = "";
        // Safari also slides the page up under the keyboard: that part is no longer covered.
        root.style.setProperty("--keyboard", `${Math.max(0, covered - (view?.offsetTop ?? 0))}px`);
      } else {
        delete root.dataset.keyboard;
        root.style.removeProperty("--keyboard");
      }
      settle();
    }
    /** Not at once: the menu coming back would move the button from under the finger. */
    const measureSoon = () => {
      clearTimeout(timer);
      timer = setTimeout(measure, 250);
    };

    const size = new ResizeObserver(settle);
    if (boxRef.current) size.observe(boxRef.current);
    window.addEventListener("scroll", look, { passive: true });
    window.addEventListener("resize", measure);
    document.addEventListener("visibilitychange", look);
    document.addEventListener("focusin", measureSoon);
    document.addEventListener("focusout", measureSoon);
    view?.addEventListener("resize", measure);
    view?.addEventListener("scroll", measure);
    return () => {
      clearTimeout(timer);
      size.disconnect();
      window.removeEventListener("scroll", look);
      window.removeEventListener("resize", measure);
      document.removeEventListener("visibilitychange", look);
      document.removeEventListener("focusin", measureSoon);
      document.removeEventListener("focusout", measureSoon);
      view?.removeEventListener("resize", measure);
      view?.removeEventListener("scroll", measure);
      delete root.dataset.keyboard;
      root.style.removeProperty("--keyboard");
    };
  }, [look, settle]);

  return { titleRef, logRef, boxRef, floorRef, hasNew, toEnd };
}
