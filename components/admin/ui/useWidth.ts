import { useCallback, useRef, useState } from "react";

/**
 * How wide a block really is, so a chart can be drawn at that size: scaling a wide drawing down
 * shrinks its text with it. Until it can be measured, `fallback`.
 */
export function useWidth(fallback: number): [React.RefCallback<HTMLElement>, number] {
  const [width, setWidth] = useState(fallback);
  const stop = useRef<(() => void) | null>(null);
  const ref = useCallback((el: HTMLElement | null) => {
    stop.current?.();
    stop.current = null;
    if (!el) return;
    const measure = () => { if (el.clientWidth > 0) setWidth(el.clientWidth); };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    stop.current = () => observer.disconnect();
  }, []);
  return [ref, width];
}
