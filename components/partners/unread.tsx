"use client";
import { createContext, useContext, useEffect, useMemo, useState } from "react";

/** `at`: when the server counted it. */
export type Unread = { count: number; at: string };

type Context = {
  /** What a page brought. One kept by the browser from before the last count is passed over. */
  arrived(unread: Unread): void;
  /** What is left after reading. */
  read(count: number): void;
};

export const UnreadContext = createContext<Context | null>(null);
export const useUnreadMenu = () => useContext(UnreadContext);

/** The number in the menu, starting with the one the frame brought. */
export function useUnread(fromFrame: Unread) {
  const [held, setHeld] = useState(fromFrame);
  const shown = fromFrame.at > held.at ? fromFrame : held;
  if (shown !== held) setHeld(shown);
  const context = useMemo<Context>(() => ({
    arrived: (unread) => setHeld((h) => (unread.at > h.at ? unread : h)),
    read: (count) => setHeld((h) => ({ ...h, count })),
  }), []);
  return { count: shown.count, context };
}

/** Goes in every page: moving between pages does not draw the frame again. */
export function UnreadNow({ count, at }: Unread) {
  const menu = useUnreadMenu();
  useEffect(() => menu?.arrived({ count, at }), [menu, count, at]);
  return null;
}
