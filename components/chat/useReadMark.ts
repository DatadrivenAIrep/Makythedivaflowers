import { useCallback, useLayoutEffect, useRef } from "react";
import { ask, type Answer } from "@/lib/partner-ask";

const GIVE_UP_MS = 20_000;

/**
 * Tells `url` how far someone has read, one request at a time. What failed is tried again when
 * `messages` is next read. `onAnswer` must keep its identity; it says true to stop telling.
 */
export function useReadMark(url: string, messages: { id: string }[], onAnswer: (answer: Answer) => boolean): (id: string) => void {
  const order = useRef(messages);
  /** The newest one seen, the last one told, and one the shop did not answer for. */
  const seen = useRef<string | null>(null);
  const told = useRef<string | null>(null);
  const failed = useRef(false);
  const inFlight = useRef(false);

  const tell = useCallback(async () => {
    while (!inFlight.current && !failed.current && seen.current && seen.current !== told.current) {
      const upTo = seen.current;
      inFlight.current = true;
      const answer = await ask(url, { upTo }, GIVE_UP_MS);
      inFlight.current = false;
      if (answer && onAnswer(answer)) return;
      if (answer?.status === 200) told.current = upTo;
      else failed.current = true;
    }
  }, [url, onAnswer]);

  // In the layout: what is on the screen is told right after, and needs the new order.
  useLayoutEffect(() => {
    order.current = messages;
    failed.current = false;
    void tell();
  }, [messages, tell]);

  return useCallback((id: string) => {
    const place = (m: string | null) => order.current.findIndex((o) => o.id === m);
    if (place(id) > place(seen.current)) seen.current = id;
    void tell();
  }, [tell]);
}
