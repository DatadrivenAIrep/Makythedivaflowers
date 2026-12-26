"use client";
import { useRef, useState } from "react";

/** Ignores new calls while one is running. The ref catches a second tap that beats the render of `busy`. */
export function useOneAtATime() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);

  async function run(task: () => Promise<unknown>): Promise<void> {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await task();
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return [busy, run] as const;
}
