"use client";
import { useEffect, useRef, useState } from "react";

/** An edit as a function of the list it lands on; null when what it edits is no longer there. */
export type Change<T> = (previous: T) => T | null;

/**
 * A value saved as a whole (a recipe, a list of charges, a quantity). While a save
 * is in flight the next change builds on it, so quick edits don't undo each other;
 * when the last save settles the server's value is shown again. `save` also gets the
 * change itself, to apply it to whatever the server holds by the time it is sent.
 */
export function useSavedValue<T, R>(server: T, save: (next: T, change: Change<T>) => Promise<R>) {
  const [pending, setPending] = useState<{ value: T } | null>(null);
  const serverRef = useRef(server);
  const latest = useRef<{ value: T } | null>(null);
  const count = useRef(0);

  useEffect(() => { serverRef.current = server; });

  async function commit(change: Change<T>): Promise<R> {
    const previous = latest.current ? latest.current.value : serverRef.current;
    const next = { value: change(previous) ?? previous };
    const mine = ++count.current;
    latest.current = next;
    setPending(next);
    const result = await save(next.value, change);
    if (mine === count.current) {
      latest.current = null;
      setPending(null);
    }
    return result;
  }

  return [pending ? pending.value : server, commit] as const;
}
