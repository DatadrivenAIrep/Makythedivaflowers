"use client";
import { useCallback, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { playChime } from "@/components/admin/dashboard/chime";
import { withSent } from "@/components/chat/log";
import { useReadMark } from "@/components/chat/useReadMark";
import type { Answer } from "@/lib/partner-ask";
import type { ThreadMessage } from "@/lib/conversation-storage";
import ConversationThread, { type ThreadHandle } from "./ConversationThread";
import ReplyBox from "./ReplyBox";
import SignInAgain from "./SignInAgain";

/** Why what is on the screen may be old. */
export type Stale = "offline" | "session";

type Props = {
  conversationKey: string;
  canReply: boolean;
  smsOff: boolean;
  thread: ThreadMessage[];
  loading: boolean;
  failed: boolean;
  stale: Stale | null;
  label: string;
  locale: string;
  onRetry: () => void;
  onRefresh: () => void;
  /** Something changed that the list and the badges show. */
  onChanged: (what: "read" | "sent") => void;
};

/** A funeral home's thread, the only kind that is answered from here. Give it the conversation as its `key`. */
export default function PartnerChat({ conversationKey, canReply, smsOff, thread, loading, failed, stale, label, locale, onRetry, onRefresh, onChanged }: Props) {
  const t = useTranslations("admin_messages");
  const view = useRef<ThreadHandle>(null);
  const [sent, setSent] = useState<ThreadMessage[]>([]);
  const messages = useMemo(() => withSent(thread, sent), [thread, sent]);
  const onAnswer = useCallback(({ status, body }: Answer) => {
    if (status === 200 && (body as { marked: number }).marked > 0) onChanged("read");
    return false;
  }, [onChanged]);
  const onSeen = useReadMark(`/api/admin/messages/${encodeURIComponent(conversationKey)}/read`, messages, onAnswer);
  const ready = !loading && !failed;

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <ConversationThread ref={view} thread={messages} loading={loading} failed={failed} onRetry={onRetry} label={label} locale={locale}
        onSeen={onSeen} onArrived={playChime} empty={t("partner_empty")} />
      <div role="status">
        {stale && ready && (
          <div className="flex flex-wrap items-center gap-x-3 border-t border-admin-line bg-admin-attention px-4 py-2 text-[15px] text-admin-attention-ink sm:px-5">
            <span>{t(stale === "session" ? "stale_session" : "stale")}</span>
            {stale === "session" && <SignInAgain locale={locale} />}
          </div>
        )}
      </div>
      {ready && (
        <ReplyBox conversationKey={conversationKey} canReply={canReply} smsOff={smsOff} messages={messages} locale={locale} onNoAccess={onRefresh}
          onSent={(message) => {
            view.current?.toEnd();
            setSent((all) => [...all.filter((m) => m.id !== message.id), message]);
            onChanged("sent");
          }} />
      )}
    </div>
  );
}
