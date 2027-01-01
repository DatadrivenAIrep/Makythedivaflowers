import { Fragment } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/cn";
import type { ChatMessage } from "@/lib/partner-chat";
import { chatDay, chatTime } from "@/lib/partner-chat-format";
import type { Locale } from "@/types/locale";

type Props = {
  locale: Locale;
  messages: ChatMessage[];
  now: Date;
  logRef: React.Ref<HTMLDivElement>;
};

/** Always there, also empty: a screen reader only hears what is added to a log it already knew. */
export function ChatLog({ locale, messages, now, logRef }: Props) {
  const t = useTranslations("partner_portal.chat");
  const days = messages.map((m) => {
    const day = chatDay(m.at, now, locale);
    return typeof day === "string" ? t(day) : day.name;
  });
  return (
    <div ref={logRef} role="log" aria-label={t("log")} tabIndex={-1} className="flex flex-1 flex-col justify-end gap-4 py-5 outline-none">
      {messages.map((m, i) => {
        const isMine = m.author === "home";
        return (
          <Fragment key={m.id}>
            {days[i] !== days[i - 1] && (
              <p className="pt-2 text-center text-base text-ink/75 first-letter:uppercase">{days[i]}</p>
            )}
            <div data-message={m.id} data-author={m.author} className={cn("flex max-w-[85%] flex-col md:max-w-[65%]", isMine ? "items-end self-end" : "items-start self-start")}>
              <p className="mb-1 text-sm text-ink/75">
                {t(isMine ? "you" : "maky")} · <time dateTime={m.at} className="whitespace-nowrap">{chatTime(m.at, locale)}</time>
              </p>
              <div className={cn("min-w-0 max-w-full rounded-2xl px-4 py-3 text-lg leading-snug [overflow-wrap:anywhere]", isMine ? "bg-mute-200" : "border border-ink/10 bg-white")}>
                {m.about && <p className="mb-1.5 text-base text-ink/75">{t("about", { order: m.about })}</p>}
                <p className="whitespace-pre-wrap">{m.body}</p>
              </div>
            </div>
          </Fragment>
        );
      })}
    </div>
  );
}
