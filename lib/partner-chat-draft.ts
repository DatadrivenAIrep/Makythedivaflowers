// The message someone is writing in a chat, on either side. Like an order being put together, it
// lives only in this tab: it stays if the session expires. In the portal, clearDrafts takes it
// away when they sign out.
import type { About, ChatMessage } from "@/lib/partner-chat";

export const MESSAGE_MAX = 1_000;

export type ChatDraft = {
  body: string;
  about: About | null;
  /** The last send. Its key gives back the message it saved, so it is used again only for the very same one. */
  attempt: ChatAttempt | null;
};
/** `body` without the spaces around it, as it is sent. `after`: the last message of the thread at that moment. */
export type ChatAttempt = { key: string; body: string; about: About | null; after: string | null };

export const EMPTY_CHAT_DRAFT: ChatDraft = { body: "", about: null, attempt: null };

/** All that a draft needs to know of a message. */
export type ChatText = Pick<ChatMessage, "id" | "author" | "body">;

/** `owner` comes from the server: colleagues share computers, and a tab outlives a session. */
const keyOf = (slug: string, owner: string) => `maky-portal-chat-1:${slug}:${owner}`;

export const readChatDraft = (slug: string, owner: string) => readAt(keyOf(slug, owner));
export const saveChatDraft = (slug: string, owner: string, draft: ChatDraft) => saveAt(keyOf(slug, owner), draft);

/** What the shop is writing, by conversation. Not a `maky-portal-` key: signing out of the portal leaves it. */
const replyKey = (conversation: string) => `maky-reply-1:${conversation}`;

export const readReplyDraft = (conversation: string) => readAt(replyKey(conversation));
export const saveReplyDraft = (conversation: string, draft: ChatDraft) => saveAt(replyKey(conversation), draft);

function readAt(key: string): ChatDraft | null {
  try {
    return JSON.parse(window.sessionStorage.getItem(key) ?? "null") as ChatDraft | null;
  } catch {
    return null;
  }
}

function saveAt(key: string, draft: ChatDraft): void {
  try {
    if (draft.body === "" && !draft.about) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, JSON.stringify(draft));
  } catch {
    // Storage full or forbidden: the screen still holds it.
  }
}

const same = (a: About | null, b: About | null) => JSON.stringify(a) === JSON.stringify(b);

export function attemptFor({ body, about, attempt }: ChatDraft, messages: { id: string }[]): ChatAttempt {
  const text = body.trim();
  if (attempt && attempt.body === text && same(attempt.about, about)) return attempt;
  return { key: crypto.randomUUID(), body: text, about, after: messages.at(-1)?.id ?? null };
}

/** Whether the thread has it already, when its answer never reached this screen. */
export function hasArrived({ body, after }: ChatAttempt, messages: ChatText[], author: ChatText["author"]): boolean {
  const last = messages.findIndex((m) => m.id === after);
  // Without knowing what is new, an older message with the same words could pass for it.
  if (after !== null && last < 0) return false;
  return messages.slice(last + 1).some((m) => m.author === author && m.body === body);
}

/** What is left to send once `attempt` arrived: all that was written after it. */
export function afterSent(draft: ChatDraft, attempt: ChatAttempt): ChatDraft {
  if (draft.attempt?.key !== attempt.key) return draft;
  const text = draft.body.trimStart();
  const rest = text.startsWith(attempt.body) ? text.slice(attempt.body.length) : null;
  return {
    body: rest !== null && /^(\s|$)/.test(rest) ? rest.trimStart() : draft.body,
    about: same(draft.about, attempt.about) ? null : draft.about,
    attempt: null,
  };
}

/** In the fragment, which never reaches a server's log: the code of a request is the family's link. */
export function aboutHash(about: About): string {
  return "orderNumber" in about ? `#order=${about.orderNumber}` : `#request=${about.requestCode}`;
}

export function aboutFromHash(hash: string): About | null {
  const order = /^#order=([1-9]\d{0,8})$/.exec(hash);
  if (order) return { orderNumber: Number(order[1]) };
  const request = /^#request=([A-Za-z0-9]{1,40})$/.exec(hash);
  return request && { requestCode: request[1] };
}
