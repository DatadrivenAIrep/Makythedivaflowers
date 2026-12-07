"use client";
import { useCallback, useEffect, useRef, useState } from "react";

// The Web Speech API is not in TypeScript's DOM lib; this is the slice used here.
type SpeechResult = { isFinal: boolean; 0: { transcript: string } };
type SpeechResultEvent = { resultIndex: number; results: { length: number; [i: number]: SpeechResult } };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export type DictationError = "denied" | "failed";

/**
 * Speech-to-text with the browser's own recognizer (Chrome, Edge, Safari).
 * Each finished phrase goes to `onFinal`; `interim` is the phrase being heard.
 * `supported` stays false on browsers without it, so the caller can hide the mic.
 */
export function useDictation({ lang, onFinal }: { lang: string; onFinal: (text: string) => void }) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<DictationError | null>(null);
  const rec = useRef<Recognition | null>(null);
  const emit = useRef(onFinal);
  emit.current = onFinal;

  // Decided after mount so the server render and the first client render agree.
  useEffect(() => setSupported(recognitionCtor() !== null), []);

  const stop = useCallback(() => rec.current?.stop(), []);

  const start = useCallback(() => {
    const Ctor = recognitionCtor();
    if (!Ctor || rec.current) return;
    const r = new Ctor();
    r.lang = lang;
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let pending = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const text = e.results[i][0].transcript;
        if (e.results[i].isFinal) emit.current(text);
        else pending += text;
      }
      setInterim(pending.trim());
    };
    r.onerror = (e) => {
      // Silence and a deliberate stop are not failures.
      if (e.error === "no-speech" || e.error === "aborted") return;
      setError(e.error === "not-allowed" || e.error === "service-not-allowed" ? "denied" : "failed");
    };
    r.onend = () => {
      rec.current = null;
      setListening(false);
      setInterim("");
    };
    rec.current = r;
    setError(null);
    try {
      r.start();
      setListening(true);
    } catch {
      rec.current = null;
      setError("failed");
    }
  }, [lang]);

  // Leaving the form must release the microphone.
  useEffect(() => () => rec.current?.abort(), []);

  return { supported, listening, interim, error, start, stop };
}

/** Adds a dictated phrase to what is already written: spaced, sentence-cased, within `max`. */
export function appendDictation(current: string, phrase: string, max: number): string {
  const said = phrase.trim();
  if (!said) return current;
  const startsSentence = current.trim() === "" || /[.!?¡¿\n]\s*$/.test(current);
  const text = startsSentence ? said.charAt(0).toUpperCase() + said.slice(1) : said;
  const glue = current === "" || /\s$/.test(current) ? "" : " ";
  return (current + glue + text).slice(0, max);
}
