"use client";
import { useEffect, useRef, useState, type RefObject } from "react";
import { ELFSIGHT_APPS } from "@/data/elfsight";
import { SHORT_MAX, type ScreenReview } from "@/data/vitrina-reviews";

/** What the live Google reviews widget says today. */
export type GoogleWidget = { rating: number; total: number; recent: ScreenReview[] };

const PLATFORM_SRC = "https://elfsightcdn.com/platform.js";
const CACHE_KEY = "vitrina-google-reviews";
/** The screen reloads 48 times a day and Elfsight bills by views: ask it twice a day. */
const CACHE_MS = 12 * 60 * 60 * 1000;
const LOOK_EVERY_MS = 1000;
const GIVE_UP_MS = 30_000;

/**
 * Reads the rendered widget by its accessible labels ("Rating: 4.8 out of 5",
 * "Review by …"), which outlive its generated class names. Null when anything
 * looks off: the screen then keeps the numbers and reviews in the code.
 */
export function parseWidget(root: ParentNode): GoogleWidget | null {
  const labelled = (el: ParentNode, start: string) =>
    [...el.querySelectorAll<HTMLElement>("[aria-label]")].filter((x) => x.getAttribute("aria-label")!.startsWith(start));

  const total = [...root.querySelectorAll("*")]
    .filter((el) => el.childElementCount === 0)
    .map((el) => /^\(([\d,]+)\)$/.exec(el.textContent!.trim())?.[1])
    .find((x) => x !== undefined);
  const rating = labelled(root, "Rating: ")
    .map((el) => Number(/^Rating: ([\d.]+) out of 5$/.exec(el.getAttribute("aria-label")!)?.[1]))
    .find((x) => x >= 1 && x <= 5);
  if (!total || !rating) return null;

  const recent = labelled(root, "Review by ").flatMap((link) => {
    const author = link.getAttribute("aria-label")!.slice("Review by ".length).trim();
    // The card: the widest box around the author that still holds a single review.
    let card: HTMLElement = link;
    while (card.parentElement && labelled(card.parentElement, "Review by ").length === 1) card = card.parentElement;
    if (!labelled(card, "Rating: 5")[0]) return [];
    const text = [...card.querySelectorAll("*")]
      .filter((el) => el.childElementCount === 0 && !el.closest("a, button"))
      .map((el) => el.textContent!.trim())
      .filter((t) => !/^\d+ \w+ ago$/.test(t) && !t.endsWith("…"))
      .sort((a, b) => b.length - a.length)[0];
    return author && text && text.length >= 20 && text.length <= SHORT_MAX ? [{ author, text }] : [];
  });
  return { rating, total: Number(total.replace(/,/g, "")), recent };
}

/** Elfsight draws inside a shadow root, which selectors on the page do not reach. */
function widgetRoot(node: ParentNode): ParentNode {
  const host = [...node.querySelectorAll("*")].find((el) => el.shadowRoot);
  return host?.shadowRoot ?? node;
}

function readCache(): GoogleWidget | null {
  try {
    const saved = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null") as { at: number; data: GoogleWidget } | null;
    return saved && Date.now() - saved.at < CACHE_MS ? saved.data : null;
  } catch {
    return null;
  }
}

/**
 * Loads the site's own Google reviews widget out of sight and reads it once.
 * Put `holder` on an off-screen element. Returns null until (or unless) it works.
 */
export function useGoogleWidget(): { widget: GoogleWidget | null; holder: RefObject<HTMLDivElement | null> } {
  const holder = useRef<HTMLDivElement>(null);
  const [widget, setWidget] = useState<GoogleWidget | null>(null);

  useEffect(() => {
    const node = holder.current;
    if (!node) return;
    const startedAt = Date.now();
    let timer: ReturnType<typeof setInterval>;
    const look = () => {
      const data = parseWidget(widgetRoot(node));
      if (!data || data.recent.length === 0) {
        if (Date.now() - startedAt > GIVE_UP_MS) { clearInterval(timer); node.replaceChildren(); }
        return;
      }
      clearInterval(timer);
      setWidget(data);
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data })); } catch { /* private mode: ask again next time */ }
      node.replaceChildren();
    };

    const cached = readCache();
    if (cached) {
      const id = setTimeout(() => setWidget(cached), 0);
      return () => clearTimeout(id);
    }

    const mount = document.createElement("div");
    mount.className = `elfsight-app-${ELFSIGHT_APPS.siteReviews}`;
    node.replaceChildren(mount);
    timer = setInterval(look, LOOK_EVERY_MS);
    if (!document.querySelector(`script[src="${PLATFORM_SRC}"]`)) {
      const script = document.createElement("script");
      script.src = PLATFORM_SRC;
      script.async = true;
      document.body.appendChild(script);
    }
    return () => clearInterval(timer);
  }, []);

  return { widget, holder };
}
