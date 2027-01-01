import type { ChatText } from "@/lib/partner-chat-draft";

/** The part of the page's window that can be seen: a keyboard covers some, and so does zooming in. */
function visibleWindow(): { top: number; bottom: number } {
  const view = window.visualViewport;
  return view ? { top: view.offsetTop, bottom: view.offsetTop + view.height } : { top: 0, bottom: window.innerHeight };
}

/**
 * The newest message of `author` whose end is in view: in the window, between `ceiling` and `floor`.
 * By its last line: a message cut at the bottom has not been read to the end.
 */
export function newestInView(log: HTMLElement, author: ChatText["author"], ceiling: number, floor: number): string | undefined {
  const view = visibleWindow();
  const [from, to] = [Math.max(ceiling, view.top), Math.min(floor, view.bottom)];
  return [...log.querySelectorAll<HTMLElement>("[data-message]")].findLast((el) => {
    if (el.dataset.author !== author) return false;
    const { bottom } = el.getBoundingClientRect();
    return bottom > from && bottom <= to + 1;
  })?.dataset.message;
}

/** What was sent from here and a list read a moment earlier does not have yet. */
export function withSent<M extends { id: string; at: string }>(read: M[], sent: M[]): M[] {
  const last = read.at(-1)?.at ?? "";
  return [...read, ...sent.filter((s) => s.at >= last && !read.some((m) => m.id === s.id))];
}
