import { useEffect, useRef, useState } from "react";

/** A question under its button: the focus goes to it, and back to the button when it closes. */
export function useAsk() {
  const [asking, setAsking] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const questionRef = useRef<HTMLParagraphElement>(null);
  const used = useRef(false);
  useEffect(() => {
    if (used.current) (asking ? questionRef : buttonRef).current?.focus();
  }, [asking]);
  function ask(next: boolean) {
    used.current = true;
    setAsking(next);
  }
  return { asking, ask, buttonRef, questionRef };
}
