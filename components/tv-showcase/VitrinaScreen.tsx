"use client";
import { useSyncExternalStore } from "react";
import Showcase from "@/components/tv-showcase/Showcase";
import VerticalShowcase from "@/components/tv-showcase/VerticalShowcase";
import type { TvSlide } from "@/lib/tv-showcase";
import type { VerticalTvSlide } from "@/lib/vitrina-vertical";

const QUERY = "(orientation: portrait)";

// Old TV browsers may lack matchMedia, or only know addListener: they are all
// landscape, so they get the TV slideshow.
function subscribe(onChange: () => void): () => void {
  const mq = window.matchMedia?.(QUERY);
  mq?.addEventListener?.("change", onChange);
  return () => mq?.removeEventListener?.("change", onChange);
}
const isPortrait = (): boolean | null => window.matchMedia?.(QUERY)?.matches ?? false;
const unknownOnServer = (): boolean | null => null;

/** One address for both shop screens: the TV (landscape) and the counter monitor (portrait). */
export default function VitrinaScreen({ tv, vertical }: { tv: TvSlide[]; vertical: VerticalTvSlide[] }) {
  const portrait = useSyncExternalStore(subscribe, isPortrait, unknownOnServer);
  if (portrait === null) return <div className="fixed inset-0 bg-mute-100" />;
  return portrait ? <VerticalShowcase slides={vertical} /> : <Showcase slides={tv} />;
}
