"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePortalExit } from "@/components/partners/usePortalExit";

const EVERY_MS = 60_000;
/** Below the time between requests: a line that never answers must end up saying that the figures are old. */
const GIVE_UP_MS = 30_000;
/** From here on the figures say how old they are, even while newer ones are on their way. */
const OLD_MS = 5 * 60_000;

type Shown<T> = { data: T; updatedAt: Date; stale: boolean };

/**
 * Keeps what the page brought up to date while the tab is in view. `loadedAt`
 * is when the server read `initial`: going Back can restore a page read long ago.
 */
export function usePortalData<T>(url: string, initial: T, loadedAt: string, everyMs = EVERY_MS): Shown<T> & { refresh(): void } {
  const exit = usePortalExit();
  const source = `${url} ${loadedAt}`;
  const fromPage = { source, data: initial, updatedAt: new Date(loadedAt), stale: false };
  const [held, setHeld] = useState<Shown<T> & { source: string }>(fromPage);
  // Another address, or the page read again: at once, never the previous figures for a moment.
  const shown = held.source === source ? held : fromPage;
  if (shown !== held) setHeld(shown);
  /** The only request whose answer counts. */
  const current = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    current.current?.abort();
    const mine = new AbortController();
    current.current = mine;
    const giveUp = setTimeout(() => mine.abort(), Math.min(GIVE_UP_MS, everyMs * 0.8));
    setHeld((h) => (!h.stale && Date.now() - h.updatedAt.getTime() >= OLD_MS ? { ...h, stale: true } : h));
    try {
      const res = await fetch(url, { signal: mine.signal, cache: "no-store" });
      if (current.current !== mine) return;
      if (exit(res.status)) return;
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as T;
      if (current.current === mine) setHeld({ source, data, updatedAt: new Date(), stale: false });
    } catch {
      if (current.current === mine) setHeld((h) => ({ ...h, stale: true }));
    } finally {
      clearTimeout(giveUp);
    }
  }, [url, source, exit, everyMs]);

  useEffect(() => {
    const update = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    if (Date.now() - Date.parse(loadedAt) >= everyMs) update();
    const timer = setInterval(update, everyMs);
    document.addEventListener("visibilitychange", update);
    window.addEventListener("online", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("online", update);
      current.current?.abort();
      current.current = null;
    };
  }, [refresh, loadedAt, everyMs]);

  return { data: shown.data, updatedAt: shown.updatedAt, stale: shown.stale, refresh };
}
