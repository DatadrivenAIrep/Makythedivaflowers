const MUTED_KEY = "diva_dashboard_muted";

/** One for the whole panel: a browser that wants a tap before it lets sound out remembers it per element. */
let audio: HTMLAudioElement | null = null;
let unlocked = false;

/** One that failed to load stays broken until it is told to load again. */
function element() {
  audio ??= new Audio("/sounds/new-order.mp3");
  if (audio.error) audio.load();
  return audio;
}

/** Starts loading the sound, so the first alert does not wait for it. */
export const prepareChime = () => void element();

export const isChimeMuted = () => localStorage.getItem(MUTED_KEY) === "1";
export const setChimeMuted = (muted: boolean) => localStorage.setItem(MUTED_KEY, muted ? "1" : "0");

/** Call it when a tap ends: a finger going down gives no permission, yet a muted sound plays anyway. */
export function unlockChime() {
  if (unlocked || navigator.userActivation?.isActive === false) return;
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
