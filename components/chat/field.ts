import { useLayoutEffect, type KeyboardEvent, type RefObject } from "react";

/** From here on, the box says how much is left. */
export const NEAR_LIMIT = 100;

/** The field grows with its text, up to the height its class allows. `isShown`: for one that comes and goes. */
export function useGrowingField(fieldRef: RefObject<HTMLTextAreaElement | null>, body: string, isShown = true): void {
  useLayoutEffect(() => {
    const field = fieldRef.current;
    if (!field) return;
    field.style.height = "auto";
    field.style.height = `${field.scrollHeight + field.offsetHeight - field.clientHeight}px`;
  }, [body, fieldRef, isShown]);
}

/** On a phone, Enter is the only way to start a new line. */
const isComputer = () => window.matchMedia("(hover: hover) and (pointer: fine)").matches;

export function sendOnEnter(e: KeyboardEvent, send: () => void): void {
  if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || !isComputer()) return;
  e.preventDefault();
  send();
}
