"use client";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Image from "next/image";
import { useGoogleWidget } from "@/components/tv-showcase/useGoogleWidget";
import { useKiosk } from "@/components/tv-showcase/useKiosk";
import { VerticalSlideView } from "@/components/tv-showcase/VerticalSlideView";
import type { VerticalTvSlide } from "@/lib/vitrina-vertical";
import s from "./vertical.module.css";

export const VERTICAL_SLIDE_MS = 9000;
/** A film leaves when it ends; this only rescues the loop from one that never plays. */
export const FILM_LIMIT_MS = 45_000;

const WIDTH = 1080;
const HEIGHT = 1920;

/** Scale that fits the 1080×1920 canvas in the window, whole. */
function useFit(): number {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / WIDTH, window.innerHeight / HEIGHT));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  return scale;
}

/**
 * The loop for a portrait screen. As on the TV, only three slides are mounted:
 * the one leaving, the one showing and the next, whose photos load ahead.
 */
export default function VerticalShowcase({
  slides,
  reload = () => window.location.reload(),
}: {
  slides: VerticalTvSlide[];
  reload?: () => void;
}) {
  const [index, setIndex] = useState(0);
  const scale = useFit();
  const n = slides.length;
  const current = slides[index];
  const { widget, holder } = useGoogleWidget();
  useKiosk(reload);

  const step = (by: number) => setIndex((i) => (i + by + n) % n);
  const stepRef = useRef(step);
  useEffect(() => { stepRef.current = step; });

  useEffect(() => {
    if (n < 2) return;
    const id = setTimeout(() => stepRef.current(1), current.kind === "film" ? FILM_LIMIT_MS : VERTICAL_SLIDE_MS);
    return () => clearTimeout(id);
  }, [n, index, current]);

  // For whoever sets it up with a keyboard: arrows move, F goes full screen.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") stepRef.current(1);
      else if (e.key === "ArrowLeft") stepRef.current(-1);
      else if (e.key.toLowerCase() === "f") document.documentElement.requestFullscreen?.().catch(() => {});
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const roles = new Map<number, "prev" | "current" | "next">();
  if (n > 0) {
    roles.set((index + 1) % n, "next");
    roles.set((index - 1 + n) % n, "prev");
    roles.set(index, "current");
  }

  return (
    <div className={s.screen}>
      <div ref={holder} className={s.widget} aria-hidden="true" inert />
      <div className={s.stage} style={{ transform: `scale(${scale}) translate(-50%, -50%)` }}>
        {n === 0 && <Empty />}
        {[...roles].sort((a, b) => a[0] - b[0]).map(([i, role]) => (
          <VerticalSlideView key={slides[i].key} slide={slides[i]} role={role} widget={widget} onFilmEnd={() => step(1)} />
        ))}
      </div>
    </div>
  );
}

function Empty(): ReactNode {
  const box: CSSProperties = { position: "absolute", inset: 0, display: "grid", placeItems: "center" };
  return (
    <div style={box}>
      <Image src="/vitrina/scene/logo-peonies.webp" alt="Maky the Diva Flowers" width={560} height={560} />
    </div>
  );
}
