import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";

vi.mock("next-intl", () => ({ useTranslations: () => (k: string) => k, useLocale: () => "es" }));
vi.mock("next/navigation", () => ({ usePathname: () => "/es/admin/dashboard", useRouter: () => ({}), useSearchParams: () => new URLSearchParams() }));
vi.mock("@/components/nav/LocaleSwitcher", () => ({ LocaleSwitcher: () => null }));

/** A browser that lets sound out of an element only once it has played inside a real touch; muted, it always plays. */
let isTouching: boolean;
let made: HTMLAudioElement[];
let allowed: Set<HTMLMediaElement>;
let broken: Set<HTMLMediaElement>;
let heard: number;
let silent: number;
let isDown: boolean;

beforeEach(() => {
  vi.resetModules(); // the sound is one for the whole page
  isTouching = false; isDown = false; heard = 0; silent = 0; made = []; allowed = new Set(); broken = new Set();
  localStorage.clear();
  const RealAudio = window.Audio;
  vi.stubGlobal("Audio", function (src: string) {
    const a = new RealAudio(src);
    Object.defineProperty(a, "error", { get: () => (broken.has(a) ? { code: 4 } : null) }); // jsdom has none
    made.push(a);
    if (isDown) broken.add(a);
    return a;
  });
  vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(function (this: HTMLMediaElement) { if (!isDown) broken.delete(this); });
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockReturnValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(async function (this: HTMLMediaElement) {
    if (broken.has(this)) throw new DOMException("", "NotSupportedError");
    if (isTouching) allowed.add(this);
    if (this.muted) { silent++; return; }
    if (!allowed.has(this)) throw new DOMException("", "NotAllowedError");
    heard++;
  });
  Object.defineProperty(navigator, "userActivation", { configurable: true, get: () => ({ isActive: isTouching }) });
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ items: [], events: [], conversations: [] })));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "userActivation");
});

const settle = () => new Promise((r) => setTimeout(r, 0));
/** For a finger, going down is not yet a permission; lifting is. */
async function tap(el: Element) {
  fireEvent.pointerDown(el, { pointerType: "touch" });
  await settle();
  isTouching = true;
  fireEvent.pointerUp(el, { pointerType: "touch" });
  isTouching = false;
  await settle();
}
const ring = async () => { (await import("@/components/admin/dashboard/chime")).playChime(); await settle(); };
const open = async (screen: "bandeja" | "mensajes") => {
  const { default: View } = screen === "bandeja" ? await import("@/components/admin/dashboard/BandejaView") : await import("@/components/admin/messages/MessagesInbox");
  return render(<View locale="es" />).container.firstElementChild!;
};

it("the Bandeja has the sound ready from the start", async () => {
  await open("bandeja");
  expect(made).toHaveLength(1);
});

it("a sound that could not load is loaded again, for the next tap and for the next order", async () => {
  isDown = true;
  const bandeja = await open("bandeja");
  await tap(bandeja);
  await ring();
  expect(heard).toBe(0);
  isDown = false;
  await tap(bandeja);
  await ring();
  expect(heard).toBe(1);
  broken.add(made[0]);
  await ring();
  expect(heard).toBe(2);
});

it("a tap in the Bandeja is enough for Mensajes", async () => {
  await tap(await open("bandeja"));
  cleanup();
  await open("mensajes");
  await ring();
  expect(heard).toBe(1);
  expect(made).toHaveLength(1);
});

it("a finger that only went down in the Bandeja leaves Mensajes to ask on its own tap", async () => {
  const bandeja = await open("bandeja");
  fireEvent.pointerDown(bandeja, { pointerType: "touch" });
  fireEvent.pointerUp(bandeja, { pointerType: "touch" }); // not taken as a touch either
  await settle();
  cleanup();
  await tap(await open("mensajes"));
  await ring();
  expect(heard).toBe(1);
});

it("once allowed it does not ask again", async () => {
  const bandeja = await open("bandeja");
  await tap(bandeja);
  await tap(bandeja);
  expect(silent).toBe(1);
});
