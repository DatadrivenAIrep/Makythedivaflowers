"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowDown, Phone } from "@phosphor-icons/react/dist/ssr";
import { ChatBox, type SendProblem } from "@/components/partners/ChatBox";
import { ChatLog } from "@/components/partners/ChatLog";
import { PORTAL_BUTTON, PORTAL_H1 } from "@/components/partners/styles";
import { useChatView } from "@/components/partners/useChatView";
import { usePortalData } from "@/components/partners/usePortalData";
import { usePortalExit } from "@/components/partners/usePortalExit";
import { usePortalRead } from "@/components/partners/usePortalRead";
import { SITE } from "@/data/site";
import { cn } from "@/lib/cn";
import { ask } from "@/lib/partner-ask";
import type { ChatMessage } from "@/lib/partner-chat";
import {
  EMPTY_CHAT_DRAFT, MESSAGE_MAX, aboutFromHash, afterSent, attemptFor, hasArrived, readChatDraft, saveChatDraft, type ChatDraft,
} from "@/lib/partner-chat-draft";
import { DRAFTS_CLEARED } from "@/lib/partner-order-draft";
import type { Locale } from "@/types/locale";

const EVERY_MS = 15_000;
const GIVE_UP_MS = 30_000;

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

/** What was sent from here and a list read a moment earlier does not have yet. */
function withSent(read: ChatMessage[], sent: ChatMessage[]): ChatMessage[] {
  const last = read.at(-1)?.at ?? "";
  return [...read, ...sent.filter((s) => s.at >= last && !read.some((m) => m.id === s.id))];
}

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

  const [draft, setDraft] = useState(EMPTY_CHAT_DRAFT);
  const [problem, setProblem] = useState<SendProblem | null>(null);
  const [sending, setSending] = useState(false);
  const latest = useRef(draft);
  const mounted = useRef(true);
  const inFlight = useRef(false);
  const signedOut = useRef(false);
  const fieldRef = useRef<HTMLTextAreaElement>(null);

  function hold(next: ChatDraft) {
    latest.current = next;
    setDraft(next);
    if (!signedOut.current) saveChatDraft(slug, owner, next);
  }

  useEffect(() => {
    mounted.current = true;
    const about = aboutFromHash(window.location.hash);
    const before = readChatDraft(slug, owner) ?? EMPTY_CHAT_DRAFT;
    hold(about ? { ...before, about } : before);
    if (window.location.hash) window.history.replaceState(null, "", pathname);
    if (about) fieldRef.current?.focus({ preventScroll: true });
    const onCleared = () => {
      signedOut.current = true;
    };
    window.addEventListener(DRAFTS_CLEARED, onCleared);
    return () => {
      mounted.current = false;
      window.removeEventListener(DRAFTS_CLEARED, onCleared);
    };
    // Once per visit: later the screen knows more than what was saved.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The answer went to an earlier visit to this page, or was lost on the way.
  useEffect(() => {
    const { attempt } = latest.current;
    if (!attempt || !hasArrived(attempt, messages)) return;
    setProblem(null);
    hold(afterSent(latest.current, attempt));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages]);

  function change(next: Partial<ChatDraft>) {
    setProblem(null);
    hold({ ...latest.current, ...next });
  }

  async function send() {
    if (inFlight.current) return;
    const body = latest.current.body.trim();
    if (!body) return fieldRef.current?.focus();
    if (body.length > MESSAGE_MAX) return;
    const attempt = attemptFor(latest.current, messages);
    hold({ ...latest.current, attempt });
    setProblem(null);
    setSending(true);
    inFlight.current = true;
    const answer = await ask(api, { clientKey: attempt.key, body, ...(attempt.about && { about: attempt.about }) }, GIVE_UP_MS);
    inFlight.current = false;
    setSending(false);

    const { message, error } = (answer?.body ?? {}) as { message?: ChatMessage; error?: string };
    if (message) {
      if (!mounted.current) {
        // Gone to another page, or signed out: then nothing is kept to change.
        const kept = readChatDraft(slug, owner);
        if (kept) saveChatDraft(slug, owner, afterSent(kept, attempt));
        return;
      }
      // Elsewhere by now, such as on another button, the focus is theirs.
      const field = fieldRef.current;
      const at = document.activeElement;
      const isHere = at === field || (at instanceof HTMLButtonElement && at.type === "submit" && at.form === field?.form);
      hold(afterSent(latest.current, attempt));
      toEnd();
      setSent((all) => [...all.filter((m) => m.id !== message.id), message]);
      if (isHere) field?.focus({ preventScroll: true });
      return;
    }
    if (error === "refused") {
      // The order, or the key. Nothing was saved with this key, so the next try takes another.
      if (mounted.current) hold({ ...latest.current, attempt: null });
      return setProblem(attempt.about ? "error_about" : "error_unknown");
    }
    if (answer && exit(answer.status)) return;
    setProblem(error === "too_long" || error === "rate_limited" ? `error_${error}` : "error_unknown");
  }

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
