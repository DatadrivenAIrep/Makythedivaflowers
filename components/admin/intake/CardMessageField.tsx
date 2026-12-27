"use client";
import { useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Microphone, StopCircle } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Choices from "@/components/admin/ui/Choices";
import { FIELD, LABEL } from "@/components/admin/ui/Field";
import { CARD_MESSAGE_LONG_HINT_AT, CARD_MESSAGE_MAX } from "@/lib/card-message-fit";
import { cn } from "@/lib/cn";
import { appendDictation, useDictation } from "./useDictation";

type DictationLocale = "en" | "es";
const DICTATION_LANG: Record<DictationLocale, string> = { en: "en-US", es: "es-US" };

type Props = {
  value: string;
  onChange: (v: string) => void;
  /** Repeating an order: last time's card message, offered instead of copied. */
  previous?: string;
  /** Language the customer is being written to; dictation starts in it. */
  messageLocale?: DictationLocale;
};

/** The card message: typed or dictated, with its counter. */
export default function CardMessageField({ value, onChange, previous, messageLocale }: Props) {
  const t = useTranslations("admin_intake");
  const locale = useLocale();
  const id = useId();
  const long = value.length > CARD_MESSAGE_LONG_HINT_AT;

  // Dictated phrases land after a pause; append to the freshest text.
  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };
  const [pickedLang, setPickedLang] = useState<DictationLocale | null>(null);
  const dictationLocale: DictationLocale = pickedLang ?? messageLocale ?? (locale === "en" ? "en" : "es");
  const dictation = useDictation({
    lang: DICTATION_LANG[dictationLocale],
    onFinal: (phrase) => {
      const { value: cur, onChange: emit } = latest.current;
      emit(appendDictation(cur, phrase, CARD_MESSAGE_MAX));
    },
  });

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className={LABEL}>{t("card_message_label")}</label>
        <span className="shrink-0 text-[13px] text-mute-600">{t("card_message_counter", { count: value.length, max: CARD_MESSAGE_MAX })}</span>
      </div>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t("card_message_placeholder")}
        rows={long ? 6 : 3}
        maxLength={CARD_MESSAGE_MAX}
        className={cn(FIELD, "block resize-y py-2.5 font-display text-lg italic leading-snug sm:text-lg")}
      />
      {long && <p className="mt-1 text-[13px] text-mute-600">{t("card_message_long_hint")}</p>}
      {dictation.supported && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <AdminButton type="button" aria-pressed={dictation.listening} icon={dictation.listening ? StopCircle : Microphone}
            onClick={dictation.listening ? dictation.stop : dictation.start}
            disabled={!dictation.listening && value.length >= CARD_MESSAGE_MAX}
            className={dictation.listening ? "border-transparent bg-admin-urgent text-admin-urgent-ink hover:bg-admin-urgent" : ""}>
            {t(dictation.listening ? "dictate_stop" : "dictate_start")}
          </AdminButton>
          <Choices as="radio" look="segmented" label={t("dictate_lang_label")} value={dictationLocale} onChange={setPickedLang}
            options={[{ id: "es", label: "ES", disabled: dictation.listening }, { id: "en", label: "EN", disabled: dictation.listening }]} />
        </div>
      )}
      {dictation.listening && (
        <p className="mt-1.5 text-[13px] text-admin-urgent-ink" aria-live="polite">
          {t("dictate_listening")} <span className="text-mute-600">{dictation.interim}</span>
        </p>
      )}
      {dictation.error && !dictation.listening && (
        <p className="mt-1.5 text-[13px] text-admin-urgent-ink" role="alert">
          {t(dictation.error === "denied" ? "dictate_denied" : "dictate_failed")}
        </p>
      )}
      {previous && !value && (
        <div className="mt-2 rounded-xl bg-admin-neutral px-3 pt-2.5">
          <p className="text-[13px] font-medium text-admin-neutral-ink">{t("card_message_previous")}</p>
          <p className="mt-1 whitespace-pre-line font-display text-[17px] italic leading-snug text-ink [overflow-wrap:anywhere]">“{previous}”</p>
          <AdminButton type="button" variant="ghost" className="-ml-4" onClick={() => onChange(previous.slice(0, CARD_MESSAGE_MAX))}>
            {t("card_message_use_previous")}
          </AdminButton>
        </div>
      )}
    </div>
  );
}
