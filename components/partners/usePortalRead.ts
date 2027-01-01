import { useCallback, useLayoutEffect, useRef } from "react";
import { useUnreadMenu } from "@/components/partners/unread";
import { usePortalExit } from "@/components/partners/usePortalExit";
import { ask } from "@/lib/partner-ask";
import type { ChatMessage } from "@/lib/partner-chat";

const GIVE_UP_MS = 20_000;

/** Tells the shop how far this person has read, one request at a time. What failed is tried again when `messages` is next read. */
export function usePortalRead(slug: string, messages: ChatMessage[]): (id: string) => void {
  const exit = usePortalExit();
  const menu = useUnreadMenu();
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
      const answer = await ask(`/api/partners/${slug}/messages/read`, { upTo }, GIVE_UP_MS);
      inFlight.current = false;
      if (answer && exit(answer.status)) return;
      if (answer?.status === 200) {
        told.current = upTo;
        menu?.read((answer.body as { unreadMessages: number }).unreadMessages);
      } else failed.current = true;
    }
  }, [slug, exit, menu]);

  // In the layout: useChatView says what is on the screen right after, and needs the new order.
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
