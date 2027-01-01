import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { newestInView } from "@/components/chat/log";
import { useKeyboard } from "@/components/chat/useKeyboard";
import type { ChatMessage } from "@/lib/partner-chat";

/** This close to the end, they are reading the end. */
const NEAR_PX = 80;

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
    const last = [...log.querySelectorAll("[data-message]")].at(-1);
    const floor = edges(box).top;
    atEnd.current = !last || edges(last).bottom - floor < NEAR_PX;
    if (document.visibilityState !== "visible") return;
    const seen = newestInView(log, "shop", edges(title).bottom, floor);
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

  useKeyboard(boxRef, floorRef, settle);

  useEffect(() => {
    const size = new ResizeObserver(settle);
    if (boxRef.current) size.observe(boxRef.current);
    window.addEventListener("scroll", look, { passive: true });
    document.addEventListener("visibilitychange", look);
    return () => {
      size.disconnect();
      window.removeEventListener("scroll", look);
      document.removeEventListener("visibilitychange", look);
    };
  }, [look, settle]);

  return { titleRef, logRef, boxRef, floorRef, hasNew, toEnd };
}
