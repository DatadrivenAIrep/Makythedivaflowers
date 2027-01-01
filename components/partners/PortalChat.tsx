"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowDown, Phone } from "@phosphor-icons/react/dist/ssr";
import { withSent } from "@/components/chat/log";
import { useChatSend } from "@/components/chat/useChatSend";
import { ChatBox, type SendProblem } from "@/components/partners/ChatBox";
import { ChatLog } from "@/components/partners/ChatLog";
import { PORTAL_BUTTON, PORTAL_H1 } from "@/components/partners/styles";
import { useChatView } from "@/components/partners/useChatView";
import { usePortalData } from "@/components/partners/usePortalData";
import { usePortalExit } from "@/components/partners/usePortalExit";
import { usePortalRead } from "@/components/partners/usePortalRead";
import { SITE } from "@/data/site";
import { cn } from "@/lib/cn";
import type { ChatMessage } from "@/lib/partner-chat";
import { aboutFromHash, readChatDraft, saveChatDraft } from "@/lib/partner-chat-draft";
import { DRAFTS_CLEARED } from "@/lib/partner-order-draft";
import type { Locale } from "@/types/locale";

const EVERY_MS = 15_000;

type Props = {
  locale: Locale;
  slug: string;
  /** Whose message it is, without saying who. */
  owner: string;
  initial: { messages: ChatMessage[] };
  loadedAt: string;
  /** The flowers of each unpaid request, by its code, for the label of one they ask about. */
  titles: Record<string, string>;
};

export function PortalChat({ locale, slug, owner, initial, loadedAt, titles }: Props) {
  const t = useTranslations("partner_portal.chat");
  const tFrame = useTranslations("partner_portal.frame");
  const pathname = usePathname();
  const exit = usePortalExit();
  const api = `/api/partners/${slug}/messages`;
  const { data, stale, updatedAt } = usePortalData(api, initial, loadedAt, EVERY_MS);
  const [sent, setSent] = useState<ChatMessage[]>([]);
  const messages = useMemo(() => withSent(data.messages, sent), [data, sent]);
  const onSeen = usePortalRead(slug, messages);
  const { titleRef, logRef, boxRef, floorRef, hasNew, toEnd } = useChatView(messages, onSeen);

  const signedOut = useRef(false);
  const { draft, problem, sending, fieldRef, change, send } = useChatSend<SendProblem>({
    url: api, author: "home", messages,
    read: () => readChatDraft(slug, owner),
    save: (next) => {
      if (!signedOut.current) saveChatDraft(slug, owner, next);
    },
    begin: (kept) => {
      const about = aboutFromHash(window.location.hash);
      return about ? { ...kept, about } : kept;
    },
    onSent: (body) => {
      const { message } = body as { message: ChatMessage };
      toEnd();
      setSent((all) => [...all.filter((m) => m.id !== message.id), message]);
    },
    explain: (answer, attempt) => {
      const { error } = (answer?.body ?? {}) as { error?: string };
      // The order, or the key. Nothing was saved with this key, so the next try takes another.
      if (error === "refused") return { problem: attempt.about ? "error_about" : "error_unknown", newKey: true };
      if (answer && exit(answer.status)) return null;
      return { problem: error === "too_long" || error === "rate_limited" ? `error_${error}` : "error_unknown" };
    },
  });

  useEffect(() => {
    const about = aboutFromHash(window.location.hash);
    if (window.location.hash) window.history.replaceState(null, "", pathname);
    if (about) fieldRef.current?.focus({ preventScroll: true });
    const onCleared = () => {
      signedOut.current = true;
    };
    window.addEventListener(DRAFTS_CLEARED, onCleared);
    return () => window.removeEventListener(DRAFTS_CLEARED, onCleared);
    // Once per visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const aboutName = draft.about
    && ("orderNumber" in draft.about ? `#${draft.about.orderNumber}` : titles[draft.about.requestCode] ?? t("an_order"));

  return (
    <div className="flex flex-1 flex-col">
      <div
        ref={titleRef}
        className="sticky top-0 z-20 -mx-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-ink/10 bg-bone px-5 py-3 [[data-keyboard]_&]:max-md:static sm:-mx-6 sm:px-6"
      >
        <h1 className={PORTAL_H1}>{tFrame("messages")}</h1>
        <a href={SITE.phoneHref} className={cn(PORTAL_BUTTON, "px-5")}>
          <Phone aria-hidden size={20} />
          {t("call")}
        </a>
      </div>

      {messages.length === 0 && <p className="max-w-prose pt-8 text-lg leading-relaxed">{t("empty")}</p>}
      <ChatLog locale={locale} messages={messages} now={updatedAt} logRef={logRef} />

      <div
        ref={boxRef}
        data-chat-box
        className="sticky bottom-[calc(env(safe-area-inset-bottom)+4rem)] z-30 -mx-5 border-t border-ink/10 bg-bone px-5 py-3 [[data-keyboard]_&]:bottom-(--keyboard) sm:-mx-6 sm:px-6 md:bottom-0 md:pb-5"
      >
        {hasNew && (
          <button
            type="button"
            onClick={() => {
              toEnd();
              logRef.current?.focus({ preventScroll: true });
            }}
            className="absolute bottom-full left-1/2 mb-3 inline-flex min-h-11 -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-ink px-5 text-base font-medium text-bone hover:bg-rouge"
          >
            <ArrowDown aria-hidden size={18} />
            {t("new")}
          </button>
        )}
        <div role="status">{stale && !problem && <p className="mb-2 text-base leading-snug text-ink/75">{t("stale")}</p>}</div>
        <ChatBox
          fieldRef={fieldRef}
          body={draft.body}
          aboutName={aboutName}
          problem={problem}
          sending={sending}
          onBody={(body) => change({ body })}
          onRemoveAbout={() => {
            change({ about: null });
            fieldRef.current?.focus({ preventScroll: true });
          }}
          onSend={() => void send()}
        />
      </div>
      <div ref={floorRef} aria-hidden className="pointer-events-none fixed bottom-0 left-0 size-0" />
    </div>
  );
}
