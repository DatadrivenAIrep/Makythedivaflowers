import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import { PortalChat } from "@/components/partners/PortalChat";
import { PortalOrderRow } from "@/components/partners/PortalOrderRow";
import { PortalShell } from "@/components/partners/PortalShell";
import { PortalWaiting } from "@/components/partners/PortalWaiting";
import type { ChatMessage } from "@/lib/partner-chat";
import { readChatDraft } from "@/lib/partner-chat-draft";
import { clearDrafts } from "@/lib/partner-order-draft";
import type { PortalOrder } from "@/lib/partner-portal-view";
import { fakeApi, portalRequest } from "../helpers/portal-api";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }));
const PAGE = "/en/partners/alfa/messages";
vi.mock("next/navigation", () => ({
  useRouter: () => router, usePathname: () => "/en/partners/alfa/messages", useSearchParams: () => new URLSearchParams(),
}));

/** Two people of the same funeral home, as the server names them. */
const DORA = "duena-dora";
const BETO = "duena-beto";
const NOW = "2027-01-05T15:10:00.000Z";
const message = (id: string, over: Partial<ChatMessage> = {}): ChatMessage =>
  ({ id, author: "shop", body: `cuerpo ${id}`, about: null, at: "2027-01-05T15:00:00.000Z", ...over });

let api: ReturnType<typeof fakeApi>;
let user: ReturnType<typeof userEvent.setup>;
let visibility: DocumentVisibilityState;
/** Where things are on the screen: the lower edge of each message, and the upper edge of the box. */
let bottoms: Record<string, number>;
const BOX_TOP = 700;
let scrolledTo: ReturnType<typeof vi.fn<(to: ScrollToOptions) => void>>;
let isComputer: boolean;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"], now: new Date(NOW) });
  Object.values(router).forEach((f) => f.mockReset());
  api = fakeApi();
  api.on("read", { status: 200, body: { unreadMessages: 0 } });
  vi.stubGlobal("fetch", api.fetch);
  window.sessionStorage.clear();
  window.history.replaceState(null, "", PAGE);
  user = userEvent.setup();
  visibility = "visible";
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
  bottoms = {};
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const rect = (top: number, bottom: number) => ({ top, bottom, height: bottom - top, left: 0, right: 300, width: 300, x: 0, y: top, toJSON: () => "" });
    if (this.dataset.message) { const b = bottoms[this.dataset.message] ?? 500; return rect(b - 40, b); }
    return this.hasAttribute("data-chat-box") ? rect(BOX_TOP, 780) : rect(0, 60);
  });
  scrolledTo = vi.fn();
  vi.stubGlobal("scrollTo", scrolledTo);
  isComputer = true;
  vi.stubGlobal("matchMedia", () => ({ matches: isComputer }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

type Locale = "en" | "es";
const inLocale = (node: React.ReactNode, locale: Locale = "en") =>
  render(<NextIntlClientProvider locale={locale} messages={locale === "en" ? en : es}>{node}</NextIntlClientProvider>);
const chat = (messages: ChatMessage[], locale: Locale = "en", owner = DORA) => (
  <PortalChat locale={locale} slug="alfa" owner={owner} initial={{ messages }} loadedAt={NOW} titles={{ AbCdEfGh: "Beloved Heart" }} />
);
const show = (messages: ChatMessage[] = [], locale: Locale = "en", owner = DORA) => inLocale(chat(messages, locale, owner), locale);
const box = () => screen.getByRole("textbox");
const sendButton = (name: RegExp | string = "Send") => screen.getByRole("button", { name });
const saved = (over: Partial<ChatMessage> = {}) =>
  ({ status: 201, body: { message: message("mine", { author: "home", body: "Hola", at: NOW, ...over }) } });
const sentBodies = () => api.calls("create").map((c) => c.body!);
const poll = () => act(async () => { await vi.advanceTimersByTimeAsync(15_000); });
const arrives = (...messages: ChatMessage[]) => api.on("list", { status: 200, body: { messages } });
const showTab = (state: DocumentVisibilityState) => act(async () => {
  visibility = state;
  document.dispatchEvent(new Event("visibilitychange"));
});

describe("el hilo", () => {
  it("vacío lo dice, tuteando, y siempre ofrece llamar", () => {
    show([], "es");
    expect(screen.getByText("Escríbenos por cualquier pedido. Te contestamos aquí y por mensaje de texto.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Llamar a Maky" })).toHaveAttribute("href", "tel:+15164843456");
  });

  it("es un registro con nombre, y `<b>` o un enlace se ven como texto", () => {
    show([message("a", { body: "<b>hola</b> https://example.com" })]);
    const log = screen.getByRole("log", { name: "Messages with Maky" });
    expect(log).toHaveTextContent("<b>hola</b> https://example.com");
    expect(log.querySelector("b, a")).toBeNull();
  });

  it("dice quién, a qué hora de Nueva York y sobre qué pedido, y separa los días", () => {
    show([
      message("a", { at: "2027-01-04T04:30:00.000Z" }), // Sunday the 3rd, 11:30 PM in New York
      message("b", { at: "2027-01-05T04:30:00.000Z" }),
      message("c", { author: "home", about: "#4821", at: "2027-01-05T15:05:00.000Z" }),
    ]);
    const log = screen.getByRole("log");
    expect(log).toHaveTextContent(/Sunday, January 3.*Maky.*11:30 PM.*cuerpo a.*Yesterday.*Today.*You.*10:05 AM.*#4821.*cuerpo c/);
    expect(within(log).getAllByText(/^(Sunday|Yesterday|Today)/)).toHaveLength(3);
  });

  it("los días y las horas van en el idioma de la página", () => {
    show([message("a", { at: "2026-12-31T20:05:00.000Z" })], "es");
    expect(screen.getByRole("log")).toHaveTextContent(/jueves, 31 de diciembre de 2026.*3:05 p\.\s?m\./);
  });
});

describe("enviar", () => {
  it("doble toque: una sola llamada; el mensaje sale al contestar la tienda y el foco sigue en la caja", async () => {
    let answer = (_: unknown) => {};
    api.on("create", new Promise((r) => { answer = r as typeof answer; }));
    show();
    await user.type(box(), "Hola");
    await user.dblClick(sendButton());
    expect(api.calls("create")).toHaveLength(1);
    expect(screen.getByRole("log")).not.toHaveTextContent("Hola");
    expect(sendButton("Sending…")).toHaveAttribute("aria-disabled", "true");
    await act(async () => answer(saved()));
    await waitFor(() => expect(screen.getByRole("log")).toHaveTextContent("Hola"));
    expect(box()).toHaveValue("");
    expect(box()).toHaveFocus();
    expect(sentBodies()[0]).toEqual({ clientKey: expect.stringMatching(/^[0-9a-f-]{36}$/), body: "Hola" });
    expect(readChatDraft("alfa", DORA)).toBeNull();
  });

  it("si falla, el texto sigue y reintentar usa la misma clientKey; cambiado, otra", async () => {
    api.on("create", "offline", { status: 500, body: { error: "server_error" } }, "offline", saved({ body: "Hola!" }));
    show();
    await user.type(box(), "Hola");
    await user.click(sendButton());
    expect(await screen.findByRole("alert")).toHaveTextContent(/We could not confirm.*Send.*will not arrive twice/);
    expect(box()).toHaveValue("Hola");
    await user.click(sendButton());
    await waitFor(() => expect(sentBodies()).toHaveLength(2));
    await waitFor(() => expect(sendButton()).toBeInTheDocument());
    await user.click(box());
    await user.type(box(), "!");
    expect(screen.queryByRole("alert")).toBeNull();
    await user.click(sendButton());
    await waitFor(() => expect(sentBodies()).toHaveLength(3));
    const keys = sentBodies().map((b) => b.clientKey);
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[0]);
  });

  it.each([
    [{ status: 400, body: { error: "too_long" } }, /too long/],
    [{ status: 429, body: { error: "rate_limited" } }, /Wait 15 minutes/],
  ])("la tienda dice que no (%j): explica qué hacer y no borra nada", async (answer, text) => {
    api.on("create", answer);
    show();
    await user.type(box(), "Hola");
    await user.click(sendButton());
    expect(await screen.findByRole("alert")).toHaveTextContent(text);
    expect(box()).toHaveValue("Hola");
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("con la sesión vencida va al acceso, y al volver está lo escrito, con su clientKey", async () => {
    api.on("create", { status: 401, body: { error: "signed_out" } }, saved());
    const { unmount } = show();
    await user.type(box(), "Hola");
    await user.click(sendButton());
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith(`/en/partners?next=${encodeURIComponent(PAGE)}`));
    unmount();
    show();
    expect(box()).toHaveValue("Hola");
    await user.click(sendButton());
    await waitFor(() => expect(sentBodies()).toHaveLength(2));
    expect(sentBodies()[1].clientKey).toBe(sentBodies()[0].clientKey);
  });

  it("lo escrito es de quien lo escribió: un compañero en la misma pestaña no lo ve ni usa su clave", async () => {
    window.history.replaceState(null, "", `${PAGE}#order=4821`);
    api.on("create", { status: 401, body: { error: "signed_out" } }, saved());
    const dora = show();
    await user.type(box(), "Hola");
    await user.click(sendButton());
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    dora.unmount();
    const beto = show([], "en", BETO);
    expect(box()).toHaveValue("");
    expect(screen.queryByText("About #4821")).toBeNull();
    await user.type(box(), "Hola");
    await user.click(sendButton());
    await waitFor(() => expect(sentBodies()).toHaveLength(2));
    expect(sentBodies()[1].clientKey).not.toBe(sentBodies()[0].clientKey);
    await waitFor(() => expect(box()).toHaveValue(""));
    beto.unmount();
    show();
    expect(box()).toHaveValue("Hola");
    expect(screen.getByText("About #4821")).toBeInTheDocument();
  });

  it("una clave que la tienda no acepta no lo saca: el siguiente toque lleva otra", async () => {
    api.on("create", { status: 409, body: { error: "refused" } }, saved());
    show();
    await user.type(box(), "Hola");
    await user.click(sendButton());
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
    await user.click(sendButton());
    await waitFor(() => expect(box()).toHaveValue(""));
    expect(sentBodies()[1].clientKey).not.toBe(sentBodies()[0].clientKey);
  });

  it("con espacios al final es el mismo envío de principio a fin: al llegar, la caja queda vacía", async () => {
    api.on("create", "offline", saved());
    show();
    await user.type(box(), "Hola ");
    await user.click(sendButton());
    await screen.findByRole("alert");
    await user.click(box());
    await user.type(box(), "{Backspace}");
    await user.click(sendButton());
    await waitFor(() => expect(screen.getByRole("log")).toHaveTextContent("Hola"));
    expect(sentBodies()[1].clientKey).toBe(sentBodies()[0].clientKey);
    expect(box()).toHaveValue("");
    expect(readChatDraft("alfa", DORA)).toBeNull();
  });

  it("al salir y volver durante el envío, se quita lo enviado cuando el hilo lo muestra, y queda lo agregado", async () => {
    api.on("create", new Promise(() => {}));
    const before = message("x", { author: "home", body: "Hola" });
    arrives(before);
    const { unmount } = show([before]);
    await user.type(box(), "Hola");
    await user.click(sendButton());
    unmount();
    show([before]);
    await user.type(box(), " y gracias");
    // The same words from before this send are another message.
    await poll();
    expect(box()).toHaveValue("Hola y gracias");
    arrives(before, message("mine", { author: "home", body: "Hola", at: NOW }));
    await poll();
    expect(box()).toHaveValue("y gracias");
    expect(readChatDraft("alfa", DORA)).toMatchObject({ body: "y gracias", attempt: null });
  });

  it("si vuelve antes de que conteste la tienda, sigue enviando, y al contestar sale de la caja lo enviado", async () => {
    let answer = (_: { status: number; body: unknown }) => {};
    api.on("create", new Promise((r) => { answer = r; }));
    const { unmount } = show();
    await user.type(box(), "Hola");
    await user.click(sendButton());
    unmount();
    show();
    await user.type(box(), " y gracias");
    await user.click(sendButton("Sending…"));
    expect(sentBodies()).toHaveLength(1);
    await act(async () => answer(saved()));
    expect(box()).toHaveValue("y gracias");
    expect(within(screen.getByRole("log")).getByText("Hola")).toBeInTheDocument();
    expect(readChatDraft("alfa", DORA)).toMatchObject({ body: "y gracias", attempt: null });
    expect(sendButton()).toHaveAttribute("aria-disabled", "false");
  });

  it("si el hilo ya lo muestra, se puede enviar lo agregado sin esperar la respuesta, y su falla no alarma", async () => {
    let answer = (_: "offline") => {};
    api.on("create", new Promise<never>((_, no) => { answer = () => no(new TypeError("Failed to fetch")); }), saved({ id: "two", body: "más" }));
    show();
    await user.type(box(), "Hola");
    await user.click(sendButton());
    arrives(message("mine", { author: "home", body: "Hola", at: NOW }));
    await poll();
    await user.type(box(), "más");
    await act(async () => answer("offline"));
    expect(screen.queryByRole("alert")).toBeNull();
    await user.click(sendButton());
    await waitFor(() => expect(box()).toHaveValue(""));
    expect(sentBodies().map((b) => b.body)).toEqual(["Hola", "más"]);
  });

  it("si la sesión venció mientras iba a otra página, también va al acceso", async () => {
    let answer = (_: { status: number; body: unknown }) => {};
    api.on("create", new Promise((r) => { answer = r; }));
    const { unmount } = show();
    await user.type(box(), "Hola");
    await user.click(sendButton());
    unmount();
    await act(async () => answer({ status: 401, body: { error: "unauthorized" } }));
    expect(router.replace).toHaveBeenCalled();
    expect(readChatDraft("alfa", DORA)?.body).toBe("Hola");
  });

  it("si al volver el hilo ya lo trae, la caja está vacía", async () => {
    api.on("create", new Promise(() => {}));
    const { unmount } = show();
    await user.type(box(), "Hola");
    await user.click(sendButton());
    unmount();
    show([message("mine", { author: "home", body: "Hola", at: NOW })]);
    await waitFor(() => expect(box()).toHaveValue(""));
  });

  it("si mientras sale el foco va a otra parte, se queda ahí; desde el botón, vuelve a la caja", async () => {
    let answer = (_: unknown) => {};
    const wait = () => api.on("create", new Promise((r) => { answer = r as typeof answer; }));
    wait();
    show();
    await user.type(box(), "Hola");
    await user.click(sendButton());
    const call = screen.getByRole("link", { name: "Call Maky" });
    call.focus();
    await act(async () => answer(saved()));
    await waitFor(() => expect(box()).toHaveValue(""));
    expect(call).toHaveFocus();
    wait();
    await user.type(box(), "Otra");
    sendButton().focus();
    await user.click(sendButton());
    await act(async () => answer(saved({ id: "mine-2", body: "Otra" })));
    await waitFor(() => expect(box()).toHaveValue(""));
    expect(box()).toHaveFocus();
  });

  it("después de salir de la cuenta, el chat que sigue en pantalla no guarda nada", async () => {
    const home = { slug: "alfa", name: "Alfa Funeral Home" };
    vi.stubGlobal("fetch", (url: string, init?: RequestInit) =>
      url.endsWith("/sign-out") ? Promise.resolve(new Response("{}")) : api.fetch(url, init));
    inLocale(<PortalShell locale="en" home={home} homes={[home]} unread={{ count: 0, at: NOW }}>{chat([])}</PortalShell>);
    await user.type(box(), "Hola");
    expect(window.sessionStorage).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/en/partners"));
    await user.type(box(), "!");
    expect(box()).toHaveValue("Hola!");
    expect(window.sessionStorage).toHaveLength(0);
  });

  it("al salir del portal el borrador se borra", async () => {
    show();
    await user.type(box(), "Hola");
    expect(readChatDraft("alfa", DORA)?.body).toBe("Hola");
    clearDrafts();
    expect(readChatDraft("alfa", DORA)).toBeNull();
  });

  it("si cambian de página mientras sale, el borrador se vacía al contestar la tienda", async () => {
    let answer = (_: unknown) => {};
    api.on("create", new Promise((r) => { answer = r as typeof answer; }));
    const { unmount } = show();
    await user.type(box(), "Hola");
    await user.click(sendButton());
    unmount();
    await act(async () => answer(saved()));
    await waitFor(() => expect(readChatDraft("alfa", DORA)).toBeNull());
  });

  it("vacío o con solo espacios no se envía", async () => {
    show();
    await user.type(box(), "  ");
    await user.click(sendButton());
    expect(api.calls("create")).toHaveLength(0);
  });

  it("dice cuánto queda solo cerca del límite, y pasado el límite no envía", async () => {
    show();
    fireEvent.change(box(), { target: { value: "a".repeat(899) } });
    expect(screen.queryByText(/characters/)).toBeNull();
    fireEvent.change(box(), { target: { value: "a".repeat(990) } });
    expect(screen.getByText("10 characters left")).toBeInTheDocument();
    fireEvent.change(box(), { target: { value: "a".repeat(1_002) } });
    expect(box()).toHaveAccessibleDescription(/2 characters over the limit/);
    await user.click(sendButton());
    expect(api.calls("create")).toHaveLength(0);
  });

  it("Enter envía en la computadora; con Mayús, y en el teléfono, hace renglón", async () => {
    api.on("create", saved());
    show();
    await user.type(box(), "Hola{Shift>}{Enter}{/Shift}y");
    expect(box()).toHaveValue("Hola\ny");
    expect(api.calls("create")).toHaveLength(0);
    isComputer = false;
    await user.type(box(), "{Enter}");
    expect(box()).toHaveValue("Hola\ny\n");
    expect(api.calls("create")).toHaveLength(0);
    isComputer = true;
    fireEvent.keyDown(box(), { key: "Enter", isComposing: true });
    expect(api.calls("create")).toHaveLength(0);
    await user.type(box(), "{Enter}");
    await waitFor(() => expect(api.calls("create")).toHaveLength(1));
  });
});

describe("un mensaje que llega", () => {
  it("cada 15 segundos, sin borrar lo escrito ni quitar el foco", async () => {
    arrives(message("a"), message("b"));
    show([message("a")]);
    await user.type(box(), "a medias");
    await poll();
    expect(screen.getByRole("log")).toHaveTextContent("cuerpo b");
    expect(box()).toHaveValue("a medias");
    expect(box()).toHaveFocus();
  });

  it("estando abajo, baja la pantalla y se marca leído", async () => {
    arrives(message("a"), message("b"));
    show([message("a")]);
    await waitFor(() => expect(api.calls("read")).toHaveLength(1));
    scrolledTo.mockClear();
    await poll();
    expect(scrolledTo).toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "New messages" })).toBeNull();
    await waitFor(() => expect(api.calls("read").map((c) => c.body)).toEqual([{ upTo: "a" }, { upTo: "b" }]));
  });

  it("estando abajo, una actualización sin nada nuevo no mueve la pantalla", async () => {
    arrives(message("a"));
    show([message("a")]);
    await waitFor(() => expect(api.calls("read")).toHaveLength(1));
    scrolledTo.mockClear();
    await poll();
    expect(api.calls("list")).toHaveLength(1);
    expect(scrolledTo).not.toHaveBeenCalled();
  });

  it("leyendo arriba, avisa y no mueve ni marca; al tocar el aviso, baja y marca", async () => {
    arrives(message("a"), message("z", { author: "home" }), message("b"));
    bottoms = { z: 1_400, b: 1_500 };
    show([message("a"), message("z", { author: "home" })]);
    await waitFor(() => expect(api.calls("read")).toHaveLength(1));
    fireEvent.scroll(window);
    scrolledTo.mockClear();
    await poll();
    const notice = screen.getByRole("button", { name: "New messages" });
    expect(scrolledTo).not.toHaveBeenCalled();
    expect(api.calls("read")).toHaveLength(1);
    bottoms = { a: -900, z: 600, b: 690 };
    await user.click(notice);
    expect(scrolledTo).toHaveBeenCalled();
    await waitFor(() => expect(api.calls("read").at(-1)?.body).toEqual({ upTo: "b" }));
    expect(screen.queryByRole("button", { name: "New messages" })).toBeNull();
    expect(screen.getByRole("log")).toHaveFocus();
  });

  it("lo que tapa el teclado no se marca leído", async () => {
    const view = Object.assign(new EventTarget(), { height: 500, offsetTop: 0, scale: 1 });
    vi.stubGlobal("visualViewport", view);
    bottoms = { a: 690 };
    show([message("a")]);
    fireEvent.scroll(window);
    expect(api.calls("read")).toHaveLength(0);
    view.height = 768;
    await act(async () => { view.dispatchEvent(new Event("resize")); });
    await waitFor(() => expect(api.calls("read").map((c) => c.body)).toEqual([{ upTo: "a" }]));
  });

  it("con la pestaña oculta no se marca leído; al volver, sí", async () => {
    visibility = "hidden";
    arrives(message("a"));
    show([message("a")]);
    await poll();
    fireEvent.scroll(window);
    expect(api.calls("read")).toHaveLength(0);
    await showTab("visible");
    await waitFor(() => expect(api.calls("read").map((c) => c.body)).toEqual([{ upTo: "a" }]));
  });

  it("si marcar leído falla, lo intenta otra vez en la siguiente vuelta, no en cada movimiento", async () => {
    api.on("read", "offline", { status: 200, body: { unreadMessages: 0 } });
    arrives(message("a"));
    show([message("a")]);
    await waitFor(() => expect(api.calls("read")).toHaveLength(1));
    for (let i = 0; i < 5; i++) fireEvent.scroll(window);
    await act(async () => {});
    expect(api.calls("read")).toHaveLength(1);
    await poll();
    await waitFor(() => expect(api.calls("read")).toHaveLength(2));
  });

  it("uno recién enviado no desaparece si la lista se leyó antes", async () => {
    api.on("create", saved());
    arrives(message("a"));
    show([message("a")]);
    await user.type(box(), "Hola");
    await user.click(sendButton());
    await waitFor(() => expect(screen.getByRole("log")).toHaveTextContent("Hola"));
    await poll();
    expect(screen.getAllByText("Hola")).toHaveLength(1);
    arrives(message("a"), message("mine", { author: "home", body: "Hola", at: NOW }));
    await poll();
    expect(screen.getAllByText("Hola")).toHaveLength(1);
  });

  it("sin poder actualizar, lo dice", async () => {
    api.on("list", "offline");
    show([message("a")]);
    await poll();
    expect(screen.getByText(/We cannot check for new messages/)).toBeInTheDocument();
  });
});

describe("preguntar por un pedido", () => {
  const order: PortalOrder = {
    key: "0", number: 4821, placedOn: "2026-12-26", title: { en: "White wreath", es: "Corona blanca" }, method: "delivery",
    recipientName: "J. Rivera", dueDate: "2026-12-27", status: "delivered", photoUrl: null, via: "web",
    baseCents: 45_000, commissionCents: 9_000, estimated: false, month: "2026-12", report: null,
  };
  const ask = () => screen.queryByRole("link", { name: /^Ask about this order/ });
  const row = (over: Partial<PortalOrder> = {}) =>
    inLocale(<ul><PortalOrderRow locale="en" slug="alfa" order={{ ...order, ...over }} onPhoto={() => {}} /></ul>);

  it("sale en cada pedido con número, sin nombres en la dirección", () => {
    const { unmount } = row();
    expect(ask()).toHaveAttribute("href", `${PAGE}#order=4821`);
    unmount();
    row({ number: null });
    expect(ask()).toBeNull();
  });

  it("y en cada uno que espera pago, no en los cancelados", () => {
    const requests = [portalRequest(), portalRequest({ code: "Cancelad", state: "canceled" })];
    inLocale(<PortalWaiting locale="en" slug="alfa" owner={DORA} active initial={{ requests }} loadedAt={NOW} />);
    expect(screen.getAllByRole("link", { name: /^Ask about this order/, hidden: true }).map((a) => a.getAttribute("href")))
      .toEqual([`${PAGE}#request=AbCdEfGh`]);
  });

  it.each([
    ["#order=4821", "About #4821", { orderNumber: 4821 }],
    ["#request=AbCdEfGh", "About Beloved Heart", { requestCode: "AbCdEfGh" }],
  ])("%s abre el chat con la etiqueta puesta y manda ese `about`", async (hash, label, about) => {
    window.history.replaceState(null, "", PAGE + hash);
    api.on("create", saved());
    show();
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(window.location.hash).toBe("");
    expect(box()).toHaveFocus();
    await user.type(box(), "Hola");
    await user.click(sendButton());
    await waitFor(() => expect(sentBodies()).toEqual([expect.objectContaining({ body: "Hola", about })]));
    await waitFor(() => expect(screen.queryByText(label)).toBeNull());
  });

  it("la etiqueta se puede quitar", async () => {
    window.history.replaceState(null, "", `${PAGE}#order=4821`);
    api.on("create", saved());
    show();
    await user.click(screen.getByRole("button", { name: /^Remove/ }));
    await user.type(box(), "Hola");
    await user.click(sendButton());
    await waitFor(() => expect(sentBodies()).toHaveLength(1));
    expect(sentBodies()[0]).not.toHaveProperty("about");
  });

  it("si la tienda no la acepta, no lo saca del portal: se quita y el mensaje sale con otra clave", async () => {
    window.history.replaceState(null, "", `${PAGE}#order=9999`);
    api.on("create", { status: 409, body: { error: "refused" } }, saved());
    show();
    await user.type(box(), "Hola");
    await user.click(sendButton());
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not find that order/);
    expect(router.replace).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: /^Remove/ }));
    expect(screen.queryByRole("alert")).toBeNull();
    await user.click(sendButton());
    await waitFor(() => expect(sentBodies()).toHaveLength(2));
    expect(sentBodies()[1]).toEqual({ clientKey: expect.any(String), body: "Hola" });
    expect(sentBodies()[1].clientKey).not.toBe(sentBodies()[0].clientKey);
  });

  it("sin acceso sale del portal, aunque pregunte por un pedido", async () => {
    window.history.replaceState(null, "", `${PAGE}#order=4821`);
    api.on("create", { status: 404, body: { error: "not_found" } });
    show();
    await user.type(box(), "Hola");
    await user.click(sendButton());
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/en/partners"));
    expect(readChatDraft("alfa", DORA)).toBeNull();
  });

  it("una dirección inventada no pone etiqueta", () => {
    window.history.replaceState(null, "", `${PAGE}#order=<b>`);
    show();
    expect(screen.queryByRole("button", { name: /^Remove/ })).toBeNull();
  });
});

describe("el número del menú", () => {
  const home = { slug: "alfa", name: "Alfa Funeral Home" };
  const frame = (node: React.ReactNode, count: number, locale: Locale = "en") =>
    inLocale(<PortalShell locale={locale} home={home} homes={[home]} unread={{ count, at: NOW }}>{node}</PortalShell>, locale);
  const tab = (name: string) => within(screen.getByRole("navigation")).getByRole("link", { name });

  it("lo dice también el lector de pantalla, y en cero no hay", () => {
    const { unmount } = frame(null, 2, "es");
    expect(tab("Mensajes, 2 sin leer")).toHaveAttribute("href", "/es/partners/alfa/messages");
    unmount();
    frame(null, 0);
    expect(tab("Messages")).toHaveTextContent(/^Messages$/);
  });

  it("baja al leer, con lo que contesta la tienda", async () => {
    api.on("read", { status: 200, body: { unreadMessages: 1 } });
    frame(chat([message("a")]), 3);
    await waitFor(() => expect(tab("Messages, 1 unread")).toBeInTheDocument());
  });
});
