"use client";
import { useCallback, useMemo, useRef, useState } from "react";
import type { FuneralAddress, FuneralHome } from "@/lib/funeral-homes";

export type FuneralSnapshot = { homes: FuneralHome[]; recent: FuneralAddress[] };

/** The saved funeral homes, held once so the list and «Referido por» never disagree. */
export function useFuneralHomes() {
  // null until a load succeeds; a failed one keeps what there was.
  const [data, setData] = useState<FuneralSnapshot | null>(null);
  // Requests are numbered so a slow answer cannot undo a newer one.
  const asked = useRef(0);
  const shown = useRef(0);

  const reload = useCallback(() => {
    const mine = ++asked.current;
    fetch("/api/admin/funeral-homes", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: FuneralSnapshot | null) => {
        if (mine <= shown.current || !Array.isArray(d?.homes)) return;
        shown.current = mine;
        setData(d);
      })
      .catch(() => {});
  }, []);
  const replace = useCallback((d: FuneralSnapshot) => {
    shown.current = ++asked.current;
    setData(d);
  }, []);
  /** For when a stale list must not judge a choice about to be restored. */
  const forget = useCallback(() => {
    shown.current = asked.current;
    setData(null);
  }, []);

  return useMemo(() => ({ data, reload, replace, forget }), [data, reload, replace, forget]);
}

export type FuneralDirectory = ReturnType<typeof useFuneralHomes>;
