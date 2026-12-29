"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

const EVERY_MS = 60_000;
/** Below EVERY_MS: a line that never answers must end up saying that the figures are old. */
const GIVE_UP_MS = 30_000;

type Shown<T> = { data: T; updatedAt: Date; stale: boolean };

/**
 * Keeps what the page brought up to date while the tab is in view. `loadedAt`
 * is when the server read `initial`: going Back can restore a page read long ago.
 */
export function usePortalData<T>(url: string, initial: T, loadedAt: string): Shown<T> & { refresh(): void } {
  const router = useRouter();
  const pathname = usePathname();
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
    const giveUp = setTimeout(() => mine.abort(), GIVE_UP_MS);
    const leave = (to: string) => {
      router.replace(to);
      // Also drops the pages the browser still holds, with their names and amounts.
      router.refresh();
    };
    try {
      const res = await fetch(url, { signal: mine.signal, cache: "no-store" });
      if (current.current !== mine) return;
      const portal = `/${pathname.split("/")[1]}/partners`;
      if (res.status === 401) return leave(`${portal}?next=${encodeURIComponent(pathname)}`);
      if (res.status === 404) return leave(portal);
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as T;
      if (current.current === mine) setHeld({ source, data, updatedAt: new Date(), stale: false });
    } catch {
      if (current.current === mine) setHeld((h) => ({ ...h, stale: true }));
    } finally {
      clearTimeout(giveUp);
    }
  }, [url, source, pathname, router]);

  useEffect(() => {
    const update = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    if (Date.now() - Date.parse(loadedAt) >= EVERY_MS) update();
    const timer = setInterval(update, EVERY_MS);
    document.addEventListener("visibilitychange", update);
    window.addEventListener("online", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("online", update);
      current.current?.abort();
      current.current = null;
    };
  }, [refresh, loadedAt]);

  return { data: shown.data, updatedAt: shown.updatedAt, stale: shown.stale, refresh };
}
