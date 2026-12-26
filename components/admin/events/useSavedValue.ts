"use client";
import { useEffect, useRef, useState } from "react";

/**
 * A value saved as a whole (a recipe, a list of charges, a quantity). While a save
 * is in flight the next change builds on it, so quick edits don't undo each other;
 * when the last save settles the server's value is shown again.
 */
export function useSavedValue<T>(server: T, save: (next: T) => Promise<boolean>) {
  const [pending, setPending] = useState<{ value: T } | null>(null);
  const serverRef = useRef(server);
  const latest = useRef<{ value: T } | null>(null);
  const count = useRef(0);

  useEffect(() => { serverRef.current = server; });

  async function commit(change: (previous: T) => T): Promise<boolean> {
    const next = { value: change(latest.current ? latest.current.value : serverRef.current) };
    const mine = ++count.current;
    latest.current = next;
    setPending(next);
    const ok = await save(next.value);
    if (mine === count.current) {
      latest.current = null;
      setPending(null);
    }
    return ok;
  }

  return [pending ? pending.value : server, commit] as const;
}
