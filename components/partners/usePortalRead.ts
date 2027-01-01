import { useCallback } from "react";
import { useReadMark } from "@/components/chat/useReadMark";
import { useUnreadMenu } from "@/components/partners/unread";
import { usePortalExit } from "@/components/partners/usePortalExit";
import type { Answer } from "@/lib/partner-ask";
import type { ChatMessage } from "@/lib/partner-chat";

/** Tells the shop how far this person has read, and the menu what is left. */
export function usePortalRead(slug: string, messages: ChatMessage[]): (id: string) => void {
  const exit = usePortalExit();
  const menu = useUnreadMenu();
  const onAnswer = useCallback(({ status, body }: Answer) => {
    if (exit(status)) return true;
    if (status === 200) menu?.read((body as { unreadMessages: number }).unreadMessages);
    return false;
  }, [exit, menu]);
  return useReadMark(`/api/partners/${slug}/messages/read`, messages, onAnswer);
}
