import { useEffect, useRef, useState } from "react";
import { ask, type Answer } from "@/lib/partner-ask";
import {
  EMPTY_CHAT_DRAFT, MESSAGE_MAX, afterSent, attemptFor, hasArrived, type ChatAttempt, type ChatDraft, type ChatText,
} from "@/lib/partner-chat-draft";

const GIVE_UP_MS = 30_000;

type Options<P> = {
  url: string;
  /** Who writes here. */
  author: ChatText["author"];
  messages: ChatText[];
  /** Where what is typed stays. */
  read: () => ChatDraft | null;
  save: (draft: ChatDraft) => void;
  /** What the screen opens with, given what was kept. */
  begin?: (kept: ChatDraft) => ChatDraft;
  onSent: (body: unknown) => void;
  /** Why it did not go out, or null if there is nothing to say. `newKey`: nothing was saved with this one. */
  explain: (answer: Answer | null, attempt: ChatAttempt) => { problem: P; newKey?: boolean } | null;
};

/** A message being written and sent. Nothing typed is lost, and a second tap or a retry sends nothing twice. */
export function useChatSend<P>({ url, author, messages, read, save, begin, onSent, explain }: Options<P>) {
  const [draft, setDraft] = useState(EMPTY_CHAT_DRAFT);
  const [problem, setProblem] = useState<P | null>(null);
  const [sending, setSending] = useState(false);
  const latest = useRef(draft);
  const mounted = useRef(true);
  const inFlight = useRef(false);
  const fieldRef = useRef<HTMLTextAreaElement>(null);

  function hold(next: ChatDraft) {
    latest.current = next;
    setDraft(next);
    save(next);
  }

  useEffect(() => {
    mounted.current = true;
    const kept = read() ?? EMPTY_CHAT_DRAFT;
    hold(begin ? begin(kept) : kept);
    return () => {
      mounted.current = false;
    };
    // Once per visit: later the screen knows more than what was saved.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The answer went to an earlier visit to this screen, or was lost on the way.
  useEffect(() => {
    const { attempt } = latest.current;
    if (!attempt || !hasArrived(attempt, messages, author)) return;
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
    const answer = await ask(url, { clientKey: attempt.key, body, ...(attempt.about && { about: attempt.about }) }, GIVE_UP_MS);
    inFlight.current = false;
    setSending(false);

    if ((answer?.body as { message?: unknown } | null | undefined)?.message) {
      if (!mounted.current) {
        // Gone to another screen, or signed out: then nothing is kept to change.
        const kept = read();
        if (kept) save(afterSent(kept, attempt));
        return;
      }
      // Elsewhere by now, such as on another button, the focus is theirs.
      const field = fieldRef.current;
      const at = document.activeElement;
      const isHere = at === field || (at instanceof HTMLButtonElement && at.type === "submit" && at.form === field?.form);
      hold(afterSent(latest.current, attempt));
      onSent(answer?.body);
      if (isHere) field?.focus({ preventScroll: true });
      return;
    }
    const why = explain(answer, attempt);
    if (!why) return;
    if (why.newKey && mounted.current) hold({ ...latest.current, attempt: null });
    setProblem(() => why.problem);
  }

  return { draft, problem, sending, fieldRef, change, send };
}
