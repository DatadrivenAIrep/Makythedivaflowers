// The message someone is writing to the shop. Like an order being put together, it lives only
// in this tab: it stays if the session expires, and clearDrafts takes it away when they sign out.
import type { About } from "@/lib/partner-chat";

export const MESSAGE_MAX = 1_000;

export type ChatDraft = {
  body: string;
  about: About | null;
  /** The last send. Its key gives back the message it saved, so it is used again only for the very same one. */
  attempt: { key: string; body: string; about: About | null } | null;
};

export const EMPTY_CHAT_DRAFT: ChatDraft = { body: "", about: null, attempt: null };

const keyOf = (slug: string) => `maky-portal-chat-1:${slug}`;

export function readChatDraft(slug: string): ChatDraft | null {
  try {
    return JSON.parse(window.sessionStorage.getItem(keyOf(slug)) ?? "null") as ChatDraft | null;
  } catch {
    return null;
  }
}

export function saveChatDraft(slug: string, draft: ChatDraft): void {
  try {
    if (draft.body === "" && !draft.about) window.sessionStorage.removeItem(keyOf(slug));
    else window.sessionStorage.setItem(keyOf(slug), JSON.stringify(draft));
  } catch {
    // Storage full or forbidden: the screen still holds it.
  }
}

const same = (a: About | null, b: About | null) => JSON.stringify(a) === JSON.stringify(b);

export function attemptFor({ body, about, attempt }: ChatDraft): NonNullable<ChatDraft["attempt"]> {
  if (attempt && attempt.body.trim() === body.trim() && same(attempt.about, about)) return attempt;
  return { key: crypto.randomUUID(), body, about };
}

/** What is left to send once `attempt` arrived: all that was written after it. */
export function afterSent(draft: ChatDraft, attempt: NonNullable<ChatDraft["attempt"]>): ChatDraft {
  if (draft.attempt?.key !== attempt.key) return draft;
  const rest = draft.body.startsWith(attempt.body) ? draft.body.slice(attempt.body.length) : null;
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
