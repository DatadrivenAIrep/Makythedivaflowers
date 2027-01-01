const MUTED_KEY = "diva_dashboard_muted";

/** One for the whole panel: a browser that wants a tap before it lets sound out remembers it per element. */
let audio: HTMLAudioElement | null = null;
let unlocked = false;

const element = () => (audio ??= new Audio("/sounds/new-order.mp3"));

export const isChimeMuted = () => localStorage.getItem(MUTED_KEY) === "1";
export const setChimeMuted = (muted: boolean) => localStorage.setItem(MUTED_KEY, muted ? "1" : "0");

/** Call it from a tap. */
export function unlockChime() {
  if (unlocked) return;
  const a = element();
  a.muted = true;
  a.play().then(() => { a.pause(); unlocked = true; }, () => {}).finally(() => { a.muted = false; });
}

export function playChime() {
  if (isChimeMuted()) return;
  const a = element();
  a.currentTime = 0;
  a.play().catch(() => {});
}
