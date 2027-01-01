"use client";
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, WarningCircle } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Notice from "@/components/admin/ui/Notice";
import { newestInView } from "@/components/chat/log";
import { formatDateTime } from "@/lib/format-datetime";
import { SHOP_TZ } from "@/lib/tv-slots";
import { cn } from "@/lib/cn";
import type { ThreadMessage } from "@/lib/conversation-storage";

// Only these templates have `tpl_*` labels in admin_messages — next-intl throws on an
// unknown key, so anything else falls back to the raw template string.
const KNOWN_TEMPLATES = new Set([
  "order_received",
  "payment_link",
  "payment_confirmed",
  "out_for_delivery",
  "ready_for_pickup",
  "delivered",
  "review_request",
  "gift_card_issued",
  "invoice",
  "payment_reminder",
  "partner_request",
]);

const KNOWN_STATUSES = new Set(["sent", "failed", "skipped"]);

type Translator = ReturnType<typeof useTranslations>;

function templateLabel(t: Translator, template: string | undefined): string | null {
  if (!template) return null;
  return KNOWN_TEMPLATES.has(template) ? t(`tpl_${template}`) : template;
}

function statusLabel(t: Translator, status: string | undefined): string | null {
  if (!status) return null;
  return KNOWN_STATUSES.has(status) ? t(status) : status;
}

/** What became of the SMS of a reply to a funeral home. */
const REPLY_STATUSES = new Set(["sending", "sent", "skipped", "failed", "unknown", "off"]);

function replyLabel(t: Translator, { status, dryRun }: ThreadMessage): string | null {
  if (!status || !REPLY_STATUSES.has(status)) return null;
  return t(dryRun && status === "sent" ? "reply_test" : `reply_${status}`);
}

export type ThreadHandle = { toEnd: () => void };

type Props = {
  thread: ThreadMessage[];
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  label: string;
  locale: string;
  ref?: React.Ref<ThreadHandle>;
  /**
   * For a thread that keeps growing while open: gets the newest message received that is really on the screen.
   * One that arrives while it is open also has to wait for someone to touch the screen.
   */
  onSeen?: (id: string) => void;
  /** Something was received while it was open. Must keep its identity, as `onSeen`. */
  onArrived?: () => void;
  /** What to say when there is nothing in it. */
  empty?: string;
};

/** What someone in front of the screen does, and a screen left alone does not. */
const TOUCHES = ["pointerdown", "touchstart", "touchmove", "wheel", "keydown", "click", "input"] as const;

/** The messages, oldest first, resting on the newest until the reader scrolls up. */
export default function ConversationThread({ thread, loading, failed, onRetry, label, locale, ref, onSeen, onArrived, empty }: Props) {
  const t = useTranslations("admin_messages");
  const boxRef = useRef<HTMLDivElement>(null);
  const atEndRef = useRef(true);
  const lastTopRef = useRef(0);
  /** Where the code, or a change of size, left the scroll: anywhere else, a person moved it. */
  const restTopRef = useRef(0);

  const newest = thread.findLast((m) => m.direction === "in")?.id;
  const newestRef = useRef(newest);
  const lastRef = useRef<string | undefined>(undefined);
  const [hasNew, setHasNew] = useState(false);

  /** What was received so far; null until the thread has been read once. */
  const receivedRef = useRef<Set<string> | null>(null);
  const failedRef = useRef(false);
  /** Something came by itself, and nobody has touched the screen since. */
  const aloneRef = useRef(false);
  /** What was in view meanwhile: the scroll that counts as a touch can take it away before we hear of it. */
  const inViewRef = useRef<string | undefined>(undefined);

  /** Tells what is in view, and gives it back. */
  const tell = useCallback(() => {
    const box = boxRef.current;
    if (!box || !onSeen || document.visibilityState !== "visible") return;
    const { top, bottom } = box.getBoundingClientRect();
    const seen = newestInView(box, "home", top, bottom);
    if (aloneRef.current) inViewRef.current = seen;
    else if (seen) onSeen(seen);
    return seen;
  }, [onSeen]);

  const look = useCallback(() => {
    const seen = tell();
    if (seen && seen === newestRef.current) setHasNew(false);
  }, [tell]);

  // Not `look`: the button for the new messages must not go away under the finger.
  const touched = useCallback(() => {
    if (!aloneRef.current) return;
    aloneRef.current = false;
    if (inViewRef.current) onSeen?.(inViewRef.current);
    inViewRef.current = undefined;
    tell();
  }, [tell, onSeen]);

  useEffect(() => {
    if (!onSeen) return;
    const how = { capture: true, passive: true };
    for (const type of TOUCHES) document.addEventListener(type, touched, how);
    return () => {
      for (const type of TOUCHES) document.removeEventListener(type, touched, how);
    };
  }, [onSeen, touched]);

  const toEnd = useCallback(() => {
    const box = boxRef.current;
    if (box && atEndRef.current) box.scrollTop = box.scrollHeight;
    if (box) restTopRef.current = box.scrollTop;
    look();
  }, [look]);

  const goToEnd = useCallback(() => {
    atEndRef.current = true;
    toEnd();
  }, [toEnd]);
  useImperativeHandle(ref, () => ({ toEnd: goToEnd }), [goToEnd]);

  // Only moving up means someone is reading back: a photo that loads also leaves the end further away.
  function onScroll(e: React.UIEvent<HTMLDivElement>) {
    const { scrollHeight, scrollTop, clientHeight } = e.currentTarget;
    if (scrollHeight - scrollTop - clientHeight < 40) atEndRef.current = true;
    else if (scrollTop < lastTopRef.current) atEndRef.current = false;
    lastTopRef.current = scrollTop;
    if (scrollTop !== restTopRef.current) touched();
    restTopRef.current = scrollTop;
    look();
  }

  // Before the next one, which looks at what is on the screen.
  useLayoutEffect(() => {
    if (loading) {
      receivedRef.current = null;
      failedRef.current = aloneRef.current = false;
      inViewRef.current = undefined;
    } else if (failed) {
      failedRef.current = true;
    } else if (onSeen) {
      const ids = thread.filter((m) => m.direction === "in").map((m) => m.id);
      const received = receivedRef.current;
      const arrived = received !== null && ids.some((id) => !received.has(id));
      // Opening it is a touch, unless it failed and the thread came later by itself.
      if (arrived || (received === null && failedRef.current)) aloneRef.current = true;
      receivedRef.current = new Set([...(received ?? []), ...ids]);
      if (arrived) onArrived?.();
    }
  }, [thread, loading, failed, onSeen, onArrived]);

  useLayoutEffect(() => {
    const isNew = newest !== undefined && newest !== newestRef.current;
    newestRef.current = newest;
    // Opened, or opened again: at the end. After that, whoever is reading back stays there.
    if (loading || !onSeen) atEndRef.current = true;
    else if (isNew && !atEndRef.current) setHasNew(true);
    const last = thread.at(-1)?.id;
    const hasGrown = last !== lastRef.current;
    lastRef.current = last;
    if (hasGrown || !onSeen) toEnd();
    else if (boxRef.current) restTopRef.current = boxRef.current.scrollTop;
  }, [thread, newest, loading, onSeen, toEnd]);

  // After the layout: whoever gets `onSeen` has to know the new messages first.
  useEffect(look, [thread, look]);

  useEffect(() => {
    const view = window.visualViewport;
    document.addEventListener("visibilitychange", look);
    window.addEventListener("scroll", look, { passive: true });
    window.addEventListener("resize", look);
    view?.addEventListener("scroll", look);
    view?.addEventListener("resize", look);
    return () => {
      document.removeEventListener("visibilitychange", look);
      window.removeEventListener("scroll", look);
      window.removeEventListener("resize", look);
      view?.removeEventListener("scroll", look);
      view?.removeEventListener("resize", look);
    };
  }, [look]);

  // The customer's details open above the messages on narrow screens and take room from them.
  useEffect(() => {
    if (!boxRef.current || typeof ResizeObserver === "undefined") return;
    const watcher = new ResizeObserver(toEnd);
    watcher.observe(boxRef.current);
    return () => watcher.disconnect();
  }, [toEnd]);

  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
      <div ref={boxRef} role={onSeen ? "log" : "region"} aria-label={label} aria-busy={loading} tabIndex={0}
        onScroll={onScroll}
        // `relative` keeps the hidden labels inside what scrolls. Without anchoring, only a person moves it.
        className={cn("relative min-h-0 min-w-0 flex-1 space-y-3 overflow-y-auto bg-admin-soft p-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-rouge sm:p-5", onSeen && "[overflow-anchor:none]")}>
        {failed && <Notice action={<AdminButton onClick={onRetry}>{t("retry")}</AdminButton>}>{t("thread_error")}</Notice>}
        {!loading && thread.map((msg) => <Bubble key={msg.id} msg={msg} locale={locale} t={t} onImage={toEnd} />)}
        {!loading && !failed && thread.length === 0 && empty && <p className="py-6 text-center text-[15px] text-mute-600">{empty}</p>}
      </div>
      {hasNew && (
        <AdminButton icon={ArrowDown} onClick={() => { goToEnd(); boxRef.current?.focus({ preventScroll: true }); }}
          className="absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap shadow-admin-card">
          {t("new_messages")}
        </AdminButton>
      )}
    </div>
  );
}

function Bubble({ msg, locale, t, onImage }: { msg: ThreadMessage; locale: string; t: Translator; onImage: () => void }) {
  const outbound = msg.direction === "out";
  const text = msg.text || templateLabel(t, msg.template) || "";
  const failed = msg.kind !== "campaign" && msg.status === "failed";

  let meta: string | null = null;
  if (msg.kind === "campaign") {
    meta = t("campaign");
  } else if (msg.kind === "partner") {
    meta = replyLabel(t, msg);
  } else if (msg.kind === "transactional") {
    meta = [templateLabel(t, msg.template), statusLabel(t, msg.status)].filter(Boolean).join(" · ") || null;
  }

  return (
    <div data-message={msg.id} data-author={outbound ? "shop" : "home"} className={`flex ${outbound ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[85%] rounded-[18px] border px-4 py-2.5 text-[15px] leading-relaxed text-ink sm:max-w-[78%] ${
        outbound ? `rounded-br-[5px] border-transparent ${msg.kind === "campaign" ? "bg-admin-brand" : "bg-admin-neutral"}` : "rounded-bl-[5px] border-ink/10 bg-white"
      }`}>
        <span className="sr-only">{t(outbound ? "dir_out" : "dir_in")}</span>
        {msg.mediaUrl && (
          <a href={msg.mediaUrl} target="_blank" rel="noreferrer" aria-label={t("photo")} className="mb-2 block">
            {/* eslint-disable-next-line @next/next/no-img-element -- private token URL */}
            <img src={msg.mediaUrl} alt="" onLoad={onImage} className="max-h-48 rounded-lg object-cover" />
          </a>
        )}
        {msg.about && <p className="text-[13px] font-medium text-mute-600">{t("about", { order: msg.about })}</p>}
        <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{text}</p>
        <div className={`mt-1 flex flex-wrap items-center gap-x-1.5 text-[13px] ${failed ? "font-medium text-admin-urgent-ink" : "text-mute-600"}`}>
          {failed && <WarningCircle size={15} weight="fill" aria-hidden />}
          {meta && <span>{meta} ·</span>}
          <span>{formatDateTime(msg.at, locale, msg.kind === "partner" ? SHOP_TZ : undefined)}</span>
        </div>
      </div>
    </div>
  );
}
