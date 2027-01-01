"use client";
import { useId, useRef } from "react";
import { useTranslations } from "next-intl";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import { FIELD } from "@/components/admin/ui/Field";
import Notice from "@/components/admin/ui/Notice";
import { NEAR_LIMIT, sendOnEnter, useGrowingField } from "@/components/chat/field";
import { useChatSend } from "@/components/chat/useChatSend";
import { useKeyboard } from "@/components/chat/useKeyboard";
import { cn } from "@/lib/cn";
import { MESSAGE_MAX, readReplyDraft, saveReplyDraft } from "@/lib/partner-chat-draft";
import { SMS_TEXT_MAX } from "@/lib/partner-thread";
import type { ThreadMessage } from "@/lib/conversation-storage";
import type { ChatMessage, ReplySms } from "@/lib/partner-chat";
import SignInAgain from "./SignInAgain";

type Problem = "no_access" | "error_session" | "error_too_long" | "error_unknown";

type Props = {
  conversationKey: string;
  canReply: boolean;
  /** Texts are turned off or in test mode: nobody gets one. */
  smsOff: boolean;
  messages: ThreadMessage[];
  locale: string;
  onSent: (message: ThreadMessage) => void;
  onNoAccess: () => void;
};

/** What the shop answers a funeral home: saved in the portal, and sent by SMS. Give it the conversation as its `key`. */
export default function ReplyBox({ conversationKey, canReply, smsOff, messages, locale, onSent, onNoAccess }: Props) {
  const t = useTranslations("admin_messages");
  const id = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const floorRef = useRef<HTMLDivElement>(null);
  useKeyboard(boxRef, floorRef);

  const { draft, problem, sending, fieldRef, change, send } = useChatSend<Problem>({
    url: `/api/admin/messages/${encodeURIComponent(conversationKey)}/reply`,
    author: "shop",
    messages: messages.map((m) => ({ id: m.id, author: m.direction === "in" ? "home" : "shop", body: m.text })),
    read: () => readReplyDraft(conversationKey),
    save: (next) => saveReplyDraft(conversationKey, next),
    onSent: (body) => {
      const { message, sms, dryRun } = body as { message: ChatMessage; sms: ReplySms; dryRun?: true };
      onSent({
        id: message.id, direction: "out", kind: "partner", text: message.body, at: message.at, status: sms, ...(dryRun && { dryRun }),
      });
    },
    explain: (answer) => {
      const { error } = (answer?.body ?? {}) as { error?: string };
      if (answer?.status === 401) return { problem: "error_session" };
      if (error === "no_access") return { problem: "no_access", then: onNoAccess };
      return { problem: error === "too_long" ? "error_too_long" : "error_unknown", newKey: error === "not_found" };
    },
  });
  useGrowingField(fieldRef, draft.body, canReply);

  const length = draft.body.trim().length;
  const left = MESSAGE_MAX - length;
  const isLong = left < 0;
  const isNear = left <= NEAR_LIMIT;

  if (!canReply) {
    return (
      <div className="border-t border-admin-line bg-white px-4 py-3 text-[15px] text-ink sm:px-5">
        <p role="status">{t("no_access")}</p>
        {draft.body.trim() && (
          <div className="mt-2 max-h-36 overflow-y-auto">
            <p className="text-[13px] text-mute-600">{t("reply_unsent")}</p>
            <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{draft.body}</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div ref={boxRef} className="border-t border-admin-line bg-white px-3 py-3 sm:px-5">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        {problem && (
          <div className="mb-2">
            <Notice action={problem === "error_session" && <SignInAgain locale={locale} />}>{t(problem === "no_access" ? problem : `reply_${problem}`)}</Notice>
          </div>
        )}
        <div className="flex items-end gap-3">
          <textarea
            ref={fieldRef}
            rows={1}
            aria-label={t("reply_label")}
            aria-invalid={isLong}
            aria-describedby={[isNear && `${id}-left`, `${id}-note`].filter(Boolean).join(" ")}
            placeholder={t("reply_placeholder")}
            value={draft.body}
            onChange={(e) => change({ body: e.target.value })}
            onKeyDown={(e) => sendOnEnter(e, () => void send())}
            className={cn(FIELD, "block max-h-36 flex-1 resize-none py-2.5 leading-snug aria-invalid:border-admin-urgent-ink")}
          />
          <AdminButton
            type="submit"
            variant="primary"
            aria-disabled={sending || length === 0 || isLong}
            // The focus stays in the field, and with it the keyboard of a phone.
            onMouseDown={(e) => e.preventDefault()}
            className="shrink-0 aria-disabled:opacity-40"
          >
            {t(sending ? "reply_sending" : "reply_send")}
          </AdminButton>
        </div>
        {isNear && (
          <p id={`${id}-left`} className={cn("mt-1.5 text-[13px]", isLong ? "font-bold text-admin-urgent-ink" : "text-ink")}>
            {t(isLong ? "reply_over" : "reply_left", { count: Math.abs(left) })}
          </p>
        )}
        <p id={`${id}-note`} className="mt-1.5 text-[13px] text-mute-600">
          <span>{t(smsOff ? "reply_note_off" : "reply_note")}</span>
          {!smsOff && length > SMS_TEXT_MAX && <span> {t("reply_cut", { count: SMS_TEXT_MAX })}</span>}
        </p>
      </form>
      <div ref={floorRef} aria-hidden className="pointer-events-none fixed bottom-0 left-0 size-0" />
    </div>
  );
}
