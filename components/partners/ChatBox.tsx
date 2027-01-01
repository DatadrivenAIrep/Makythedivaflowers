import { useLayoutEffect } from "react";
import { useTranslations } from "next-intl";
import { X } from "@phosphor-icons/react/dist/ssr";
import { PORTAL_INPUT, PORTAL_PRIMARY } from "@/components/partners/styles";
import { cn } from "@/lib/cn";
import { MESSAGE_MAX } from "@/lib/partner-chat-draft";

export type SendProblem = "error_too_long" | "error_rate_limited" | "error_about" | "error_unknown";

/** From here on, it says how much is left. */
const NEAR_LIMIT = 100;

type Props = {
  fieldRef: React.RefObject<HTMLTextAreaElement | null>;
  body: string;
  /** The order they ask about. */
  aboutName: string | null;
  problem: SendProblem | null;
  sending: boolean;
  onBody: (body: string) => void;
  onRemoveAbout: () => void;
  onSend: () => void;
};

/** On a phone, Enter is the only way to start a new line. */
const isComputer = () => window.matchMedia("(hover: hover) and (pointer: fine)").matches;

export function ChatBox({ fieldRef, body, aboutName, problem, sending, onBody, onRemoveAbout, onSend }: Props) {
  const t = useTranslations("partner_portal.chat");
  const length = body.trim().length;
  const left = MESSAGE_MAX - length;
  const isLong = left < 0;

  // It grows with the text, up to the height the class allows.
  useLayoutEffect(() => {
    const field = fieldRef.current;
    if (!field) return;
    field.style.height = "auto";
    field.style.height = `${field.scrollHeight + field.offsetHeight - field.clientHeight}px`;
  }, [body, fieldRef]);

  const described = [aboutName && "chat-about", problem && "chat-problem", left <= NEAR_LIMIT && "chat-left", "chat-enter"];
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onSend();
      }}
    >
      {aboutName && (
        <div className="mb-2 flex w-fit max-w-full items-center rounded-full bg-mute-100 pl-4 text-base text-mute-700">
          <span id="chat-about" className="min-w-0 truncate">{t("about", { order: aboutName })}</span>
          <button
            type="button"
            aria-label={t("remove_about", { order: aboutName })}
            onClick={onRemoveAbout}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full hover:text-rouge"
          >
            <X aria-hidden size={18} />
          </button>
        </div>
      )}
      {problem && (
        <p id="chat-problem" role="alert" className="mb-2 text-base leading-snug text-error">{t(problem, { order: aboutName ?? "" })}</p>
      )}
      <div className="flex items-end gap-3">
        <textarea
          ref={fieldRef}
          rows={1}
          aria-label={t("label")}
          aria-invalid={isLong}
          aria-describedby={described.filter(Boolean).join(" ")}
          placeholder={t("placeholder")}
          value={body}
          onChange={(e) => onBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || !isComputer()) return;
            e.preventDefault();
            onSend();
          }}
          className={cn(PORTAL_INPUT, "max-h-36 flex-1 resize-none py-2.5 leading-snug placeholder:text-ink/70")}
        />
        <button
          type="submit"
          aria-disabled={sending || length === 0 || isLong}
          // The focus stays in the field, and with it the keyboard of a phone.
          onMouseDown={(e) => e.preventDefault()}
          className={cn(PORTAL_PRIMARY, "shrink-0 px-6 py-2")}
        >
          {t(sending ? "sending" : "send")}
        </button>
      </div>
      {left <= NEAR_LIMIT && (
        <p id="chat-left" className={cn("mt-1.5 text-base leading-snug", isLong ? "font-medium text-error" : "text-ink/75")}>
          {t(isLong ? "over" : "left", { count: Math.abs(left) })}
        </p>
      )}
      <p id="chat-enter" className="mt-1.5 hidden text-sm text-ink/75 [@media(hover:hover)_and_(pointer:fine)]:block">{t("enter")}</p>
    </form>
  );
}
