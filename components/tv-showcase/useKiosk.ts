"use client";
import { useEffect, useRef } from "react";

export const REFRESH_MS = 30 * 60 * 1000;

/**
 * What every unattended shop screen needs: reload now and then for new products
 * and prices, and stay awake. Shared by the TV and the vertical screen.
 */
export function useKiosk(reload: () => void) {
  // `reload` may be a new function every render; the refresh interval must not
  // restart each slide change, so it reads the latest one through a ref.
  const reloadRef = useRef(reload);
  useEffect(() => { reloadRef.current = reload; });

  // New products and prices arrive with a reload. Only reload when the site
  // answers, so a Wi-Fi drop keeps the slideshow up instead of an error page.
  useEffect(() => {
    const id = setInterval(() => {
      fetch(window.location.href, { cache: "no-store" })
        .then((res) => { if (res.ok) reloadRef.current(); })
        .catch(() => {});
    }, REFRESH_MS);
    return () => clearInterval(id);
  }, []);

  // Keep the screen awake where the browser supports it (most TV browsers ignore this).
  useEffect(() => {
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<unknown> } };
    const ask = () => { nav.wakeLock?.request("screen").catch(() => {}); };
    ask();
    const onVisible = () => { if (document.visibilityState === "visible") ask(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);
}
