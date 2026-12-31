"use client";
import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { WarningCircle } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Notice from "@/components/admin/ui/Notice";
import { formatDateTime } from "@/lib/format-datetime";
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

type Props = {
  thread: ThreadMessage[];
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  label: string;
  locale: string;
};

/** The messages, oldest first, resting on the newest until the reader scrolls up. */
export default function ConversationThread({ thread, loading, failed, onRetry, label, locale }: Props) {
  const t = useTranslations("admin_messages");
  const boxRef = useRef<HTMLDivElement>(null);
  const atEndRef = useRef(true);
  const lastTopRef = useRef(0);

  function toEnd() {
    const box = boxRef.current;
    if (box && atEndRef.current) box.scrollTop = box.scrollHeight;
  }

  // Only moving up means someone is reading back: a photo that loads also leaves the end further away.
  function onScroll(e: React.UIEvent<HTMLDivElement>) {
    const { scrollHeight, scrollTop, clientHeight } = e.currentTarget;
    if (scrollHeight - scrollTop - clientHeight < 40) atEndRef.current = true;
    else if (scrollTop < lastTopRef.current) atEndRef.current = false;
    lastTopRef.current = scrollTop;
  }

  useEffect(() => {
    atEndRef.current = true;
    toEnd();
  }, [thread]);

  // The customer's details open above the messages on narrow screens and take room from them.
  useEffect(() => {
    if (!boxRef.current || typeof ResizeObserver === "undefined") return;
    const watcher = new ResizeObserver(toEnd);
    watcher.observe(boxRef.current);
    return () => watcher.disconnect();
  }, []);

  return (
    <div ref={boxRef} role="region" aria-label={label} aria-busy={loading} tabIndex={0}
      onScroll={onScroll}
      className="min-h-0 min-w-0 flex-1 space-y-3 overflow-y-auto bg-admin-soft p-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-rouge sm:p-5">
      {failed && <Notice action={<AdminButton onClick={onRetry}>{t("retry")}</AdminButton>}>{t("thread_error")}</Notice>}
      {!loading && thread.map((msg) => <Bubble key={msg.id} msg={msg} locale={locale} t={t} onImage={toEnd} />)}
    </div>
  );
}

function Bubble({ msg, locale, t, onImage }: { msg: ThreadMessage; locale: string; t: Translator; onImage: () => void }) {
  const outbound = msg.direction === "out";
  const text = msg.text || templateLabel(t, msg.template) || "";
  const failed = msg.kind === "transactional" && msg.status === "failed";

  let meta: string | null = null;
  if (msg.kind === "campaign") {
    meta = t("campaign");
  } else if (msg.kind === "transactional") {
    meta = [templateLabel(t, msg.template), statusLabel(t, msg.status)].filter(Boolean).join(" · ") || null;
  }

  return (
    <div className={`flex ${outbound ? "justify-end" : "justify-start"}`}>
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
        <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{text}</p>
        <div className={`mt-1 flex flex-wrap items-center gap-x-1.5 text-[13px] ${failed ? "font-medium text-admin-urgent-ink" : "text-mute-600"}`}>
          {failed && <WarningCircle size={15} weight="fill" aria-hidden />}
          {meta && <span>{meta} ·</span>}
          <span>{formatDateTime(msg.at, locale)}</span>
        </div>
      </div>
    </div>
  );
}
