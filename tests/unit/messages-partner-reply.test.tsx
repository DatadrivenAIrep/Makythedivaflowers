import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import MessagesInbox from "@/components/admin/messages/MessagesInbox";
import { SMS_READ_EVENT } from "@/components/admin/dashboard/useUnreadSmsCount";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import type { Conversation, ThreadMessage } from "@/lib/conversation-storage";

const NOW = "2027-01-05T15:10:00.000Z";
const DORA = "partner:fh_1:5165550130";
const BETO = "partner:fh_1:5165550131";
const CARLA = "cus_1";

const conv = (key: string, name: string, over: Partial<Conversation> = {}): Conversation => ({
  key, name, phone: key.slice(-10), lastAt: NOW, lastPreview: `último de ${name}`, lastDirection: "in", count: 1, unread: 0,
  ...(key.startsWith("partner:") && { partner: { homeId: "fh_1", canReply: true } }), ...over,
});
const home = (id: string, over: Partial<ThreadMessage> = {}): ThreadMessage =>
  ({ id, direction: "in", kind: "partner", text: `cuerpo ${id}`, at: "2027-01-05T15:00:00.000Z", ...over });
const shop = (id: string, over: Partial<ThreadMessage> = {}) => home(id, { direction: "out", status: "sent", ...over });

type Reply = { status: number; body: unknown } | "offline";
type Call = { url: string; method: string; body: Record<string, unknown> | null };
let server: Record<string, { conversation: Conversation; thread: ThreadMessage[] }>;
let calls: Call[];
/** What the reply route answers, in order; the last one stays. */
let replies: (Reply | Promise<Reply>)[];
/** Set to answer the whole panel with this, or nothing at all. */
let down: number | "offline" | null;
let smsOff: boolean;
let holdThread: ((key: string) => Promise<void>) | null;
let user: ReturnType<typeof userEvent.setup>;
let visibility: DocumentVisibilityState;
let rings: () => number;
/** Where the end of each message is on the screen: the thread goes from 100 to 700. */
let bottoms: Record<string, number>;

const posts = (end: string) => calls.filter((c) => c.method === "POST" && c.url.endsWith(end));
const sent = () => posts("/reply").map((c) => c.body!);
const reads = (key: string) => calls.filter((c) => c.url === `/api/admin/messages/${encodeURIComponent(key)}/read`);
const gets = (key: string) => calls.filter((c) => c.method === "GET" && c.url === `/api/admin/messages/${encodeURIComponent(key)}`);
const saved = (body: string, over: Record<string, unknown> = {}): Reply =>
  ({ status: 200, body: { message: { id: "mine", author: "shop", body, about: null, at: NOW }, sms: "sent", ...over } });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"], now: new Date(NOW) });
  server = {
    [DORA]: { conversation: conv(DORA, "Dora · Funeraria Uno", { unread: 1 }), thread: [home("h1", { about: "#4821" })] },
    [BETO]: { conversation: conv(BETO, "Beto · Funeraria Uno"), thread: [home("b1")] },
    [CARLA]: { conversation: conv(CARLA, "Carla", { phone: "5165550001", unread: 1 }), thread: [home("c1", { kind: "inbound" })] },
  };
  calls = []; replies = [saved("Hola")]; down = null; smsOff = false; holdThread = null; bottoms = {}; visibility = "visible";
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit = {}) => {
    const call = { url, method: init.method ?? "GET", body: init.body ? JSON.parse(init.body as string) : null };
    calls.push(call);
    if (url.startsWith("/api/admin/customers/lookup")) return Response.json({ found: false, recipients: [] });
    if (down === "offline") throw new TypeError("Failed to fetch");
    if (down) return Response.json({ error: "unauthorized" }, { status: down });
    if (url === "/api/admin/messages") return Response.json({ conversations: Object.values(server).map((s) => s.conversation).filter((c) => c.count > 0) });
    if (url.endsWith("/read")) return Response.json({ marked: 1 });
    if (url.endsWith("/reply")) {
      const answer = await (replies.length > 1 ? replies.shift()! : replies[0]);
      if (answer === "offline") throw new TypeError("Failed to fetch");
      return Response.json(answer.body, { status: answer.status });
    }
    const key = decodeURIComponent(url.split("/").at(-1)!);
    const found = server[key] && structuredClone(server[key]);
    await holdThread?.(key);
    return found ? Response.json({ ...found, ...(key.startsWith("partner:") && { smsOff }) }) : Response.json({ error: "not_found" }, { status: 404 });
  }));
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const rect = (top: number, bottom: number) => ({ top, bottom, height: bottom - top, left: 0, right: 300, width: 300, x: 0, y: top, toJSON: () => "" });
    if (this.dataset.message) { const b = bottoms[this.dataset.message] ?? 500; return rect(b - 40, b); }
    return this.getAttribute("role") === "log" ? rect(100, 700) : rect(0, 60);
  });
  const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockReturnValue(undefined);
  // The silent one is the tap that asks the browser for permission.
  play.mockImplementation(async function (this: HTMLMediaElement) { if (!this.muted) heard++; });
  let heard = 0;
  rings = () => heard;
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/es/admin/messages");
  user = userEvent.setup();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete document.documentElement.dataset.keyboard;
  vi.useRealTimers();
});

const show = (locale: "en" | "es" = "es") =>
  render(<NextIntlClientProvider locale={locale} messages={(locale === "en" ? en : es) as never}><MessagesInbox locale={locale} /></NextIntlClientProvider>);
const row = (name: string) => screen.findByRole("button", { name: new RegExp(name) });
const box = () => screen.findByRole("textbox", { name: "Tu respuesta" });
const noBox = () => expect(screen.queryByRole("textbox", { name: "Tu respuesta" })).toBeNull();
const button = (name = "Enviar") => screen.getByRole("button", { name });
const log = () => screen.getByRole("log");
const open = async (name = "Dora") => { await user.click(await row(name)); };
const poll = () => act(async () => { await vi.advanceTimersByTimeAsync(15_000); });
/** The reader moves up: the end is far below. */
function readAbove() {
  const el = log();
  Object.defineProperty(el, "clientHeight", { configurable: true, value: 600 });
  Object.defineProperty(el, "scrollHeight", { configurable: true, value: 2000 });
  el.scrollTop = 1400; fireEvent.scroll(el);
  el.scrollTop = 300; fireEvent.scroll(el);
  return el;
}

describe("quién se puede contestar", () => {
  it("un cliente no tiene caja; se marca leído al abrirlo, sin cuerpo, y no se actualiza cada 15 segundos", async () => {
    show();
    await open("Carla");
    expect(await screen.findByText("cuerpo c1")).toBeInTheDocument();
    noBox();
    expect(screen.queryByRole("log")).toBeNull();
    expect(reads(CARLA)).toHaveLength(1);
    expect(reads(CARLA)[0].body).toBeNull();
    await poll();
    expect(gets(CARLA)).toHaveLength(1);
  });

  it("el hilo de una funeraria lleva su etiqueta, el pedido del que habla y la caja", async () => {
    show();
    expect(await row("Dora")).toHaveTextContent("Funeraria");
    expect(within(await row("Carla")).queryByText("Funeraria")).toBeNull();
    await open();
    expect(await box()).toBeInTheDocument();
    expect(within(log()).getByText("Sobre #4821")).toBeInTheDocument();
    expect(screen.getByText("Se guarda en el portal y se envía por SMS.")).toBeInTheDocument();
  });

  it("sin acceso lo dice y no hay caja", async () => {
    server[DORA].conversation.partner!.canReply = false;
    show();
    await open();
    expect(await screen.findByText("Esta persona ya no tiene acceso al portal.")).toBeInTheDocument();
    noBox();
  });

  it("alguien sin mensajes se abre desde su ficha, vacío y con la caja", async () => {
    server = { [BETO]: { conversation: conv(BETO, "Beto · Funeraria Uno", { lastAt: "", lastPreview: "", count: 0 }), thread: [] } };
    window.history.replaceState(null, "", `/es/admin/messages?c=${encodeURIComponent(BETO)}`);
    show();
    expect(await box()).toBeInTheDocument();
    expect(screen.getByText("Aún no hay mensajes. Escríbele tú primero.")).toBeInTheDocument();
    expect(reads(BETO)).toEqual([]);
  });

  it("la conversación normal de alguien de una funeraria dice cuál y abre su hilo del portal", async () => {
    server[CARLA].conversation.homes = [{ name: "Funeraria Uno", key: DORA }];
    show();
    await open("Carla");
    await screen.findByText("cuerpo c1");
    await user.click(screen.getByRole("button", { name: /Funeraria Uno.*Ver su chat del portal/ }));
    expect(await box()).toBeInTheDocument();
    expect(screen.getByText("cuerpo h1")).toBeInTheDocument();
  });

  it("el hilo lleva a la ficha de la funeraria", async () => {
    show();
    await open();
    expect(await screen.findByRole("link", { name: "Ver la funeraria" })).toHaveAttribute("href", "/es/admin/funeral-homes/fh_1");
  });
});

describe("teléfono y hora", () => {
  const zone = process.env.TZ;
  beforeEach(() => { process.env.TZ = "America/Los_Angeles"; });
  afterEach(() => { if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone; });

  it("de una funeraria, el teléfono se lee como en el resto del panel y la hora es la de Nueva York", async () => {
    show();
    await open();
    expect(await within(await screen.findByRole("log")).findByText(/10:00/)).toBeInTheDocument();
    expect(screen.getByText("(516) 555-0130")).toBeInTheDocument();
  });

  it("los de un cliente siguen como estaban", async () => {
    show();
    await open("Carla");
    await screen.findByText("cuerpo c1");
    expect(screen.getByText(/, 7:00/)).toBeInTheDocument();
    expect(screen.getByText("5165550001")).toBeInTheDocument();
  });
});

describe("qué pasó con el SMS", () => {
  it.each([
    [{ status: "sent" }, "Enviado por SMS", "Sent by text"],
    [{ status: "skipped" }, "No recibe SMS", "Does not get texts"],
    [{ status: "failed" }, "SMS falló", "Text failed"],
    [{ status: "unknown" }, "Sin confirmar", "Not confirmed"],
    [{ status: "sending" }, "Enviando…", "Sending…"],
    [{ status: "off" }, "SMS apagado", "Texts are off"],
    [{ status: "sent", dryRun: true }, "Modo de prueba: no se envió", "Test mode: not sent"],
  ] as const)("%o", async (over, inSpanish, inEnglish) => {
    server[DORA].thread = [shop("s1", over as Partial<ThreadMessage>)];
    for (const [locale, text] of [["es", inSpanish], ["en", inEnglish]] as const) {
      show(locale);
      await open();
      expect(await within(await screen.findByRole("log")).findByText(new RegExp(`^${text}`))).toBeInTheDocument();
      if ("dryRun" in over) expect(within(log()).queryByText(/Enviado por SMS|Sent by text/)).toBeNull();
      cleanup();
    }
  });
});

describe("enviar", () => {
  it("doble toque: una llamada, un mensaje con lo que pasó, y el foco sigue en la caja", async () => {
    let answer!: (r: Reply) => void;
    replies = [new Promise<Reply>((r) => { answer = r; })];
    show();
    await open();
    await user.type(await box(), "Hola");
    await user.dblClick(button());
    expect(button("Enviando…")).toHaveAttribute("aria-disabled", "true");
    await act(async () => answer(saved("Hola", { sms: "skipped" })));
    expect(sent()).toEqual([{ clientKey: expect.stringMatching(/^[0-9a-f-]{36}$/), body: "Hola" }]);
    expect(await within(log()).findByText("Hola")).toBeInTheDocument();
    expect(within(log()).getByText(/^No recibe SMS/)).toBeInTheDocument();
    expect(await box()).toHaveValue("");
    expect(await box()).toHaveFocus();
  });

  it("en modo de prueba no dice que se envió", async () => {
    replies = [saved("Hola", { dryRun: true })];
    show();
    await open();
    await user.type(await box(), "Hola{Enter}");
    expect(await within(log()).findByText(/^Modo de prueba: no se envió/)).toBeInTheDocument();
  });

  it("sin respuesta, el texto sigue; reintentar usa la misma clave, también con espacios, y cambiado lleva otra", async () => {
    replies = ["offline"];
    show();
    await open();
    await user.type(await box(), "Hola");
    await user.click(button());
    expect(await screen.findByRole("alert")).toHaveTextContent("no llegará dos veces");
    expect(await box()).toHaveValue("Hola");
    await user.type(await box(), "  ");
    await user.click(button());
    await screen.findByRole("alert");
    await user.type(await box(), "a todos");
    replies = [saved("Hola  a todos")];
    await user.click(button());
    await waitFor(async () => expect(await box()).toHaveValue(""));
    const keys = sent().map((b) => b.clientKey);
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[0]);
  });

  it("si la respuesta se perdió pero el hilo ya lo trae, la caja queda vacía y no se repite", async () => {
    replies = ["offline"];
    show();
    await open();
    await user.type(await box(), "Hola");
    await user.click(button());
    await screen.findByRole("alert");
    server[DORA].thread.push(shop("s9", { text: "Hola", at: NOW }));
    await poll();
    expect(await box()).toHaveValue("");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(within(log()).getAllByText("Hola")).toHaveLength(1);
  });

  it("uno recién enviado no desaparece si el hilo se leyó antes, ni sale dos veces después", async () => {
    show();
    await open();
    await user.type(await box(), "Hola");
    await user.click(button());
    await within(log()).findByText("Hola");
    await poll();
    expect(within(log()).getByText("Hola")).toBeInTheDocument();
    server[DORA].thread.push(shop("mine", { text: "Hola", at: NOW, status: "failed" }));
    await poll();
    expect(within(log()).getAllByText("Hola")).toHaveLength(1);
    expect(within(log()).getByText(/^SMS falló/)).toBeInTheDocument();
  });

  it("si le quitaron el acceso, lo dice y lo escrito sigue a la vista", async () => {
    replies = [{ status: 409, body: { error: "no_access" } }];
    show();
    await open();
    await user.type(await box(), "Ya va en camino");
    server[DORA].conversation.partner!.canReply = false;
    await user.click(button());
    expect(await screen.findByText("Esta persona ya no tiene acceso al portal.")).toBeInTheDocument();
    await waitFor(noBox);
    expect(screen.getByText("Ya va en camino")).toBeInTheDocument();
    // With access again, the box comes back as it was.
    server[DORA].conversation.partner!.canReply = true;
    await poll();
    expect(await box()).toHaveValue("Ya va en camino");
  });

  it("con la sesión vencida lo dice, deja entrar en otra pestaña y conserva lo escrito, también al volver", async () => {
    show();
    await open();
    await user.type(await box(), "Ya va");
    down = 401;
    await user.click(button());
    expect(await screen.findByRole("alert")).toHaveTextContent("Tu sesión terminó");
    expect(screen.getByRole("link", { name: "Entrar otra vez" })).toHaveAttribute("href", "/es/admin/login");
    expect(screen.getByRole("link", { name: "Entrar otra vez" })).toHaveAttribute("target", "_blank");
    expect(await box()).toHaveValue("Ya va");
    const [{ clientKey }] = sent();
    cleanup();
    down = null;
    show();
    await open();
    expect(await box()).toHaveValue("Ya va");
    await user.click(button());
    await waitFor(() => expect(sent()).toHaveLength(2));
    expect(sent()[1].clientKey).toBe(clientKey);
  });

  it("vacío no se envía; cerca del límite dice cuánto queda, y pasado no envía", async () => {
    show();
    await open();
    const field = await box();
    await user.type(field, "   ");
    await user.click(button());
    fireEvent.change(field, { target: { value: "a".repeat(300) } });
    expect(screen.queryByText(/primeras 300 letras/)).toBeNull();
    fireEvent.change(field, { target: { value: "a".repeat(301) } });
    expect(screen.getByText(/primeras 300 letras/)).toBeInTheDocument();
    expect(screen.queryByText(/Quedan/)).toBeNull();
    fireEvent.change(field, { target: { value: "a".repeat(950) } });
    expect(screen.getByText("Quedan 50 letras")).toBeInTheDocument();
    fireEvent.change(field, { target: { value: "a".repeat(1001) } });
    expect(screen.getByText(/Te pasas por 1 letra/)).toBeInTheDocument();
    await user.click(button());
    expect(sent()).toEqual([]);
  });
});

describe("cómo están los SMS", () => {
  it("apagados o en prueba, la nota lo dice y no promete un SMS; encendidos otra vez, vuelve", async () => {
    smsOff = true;
    show();
    await open();
    fireEvent.change(await box(), { target: { value: "a".repeat(301) } });
    expect(screen.getByText("Se guarda en el portal. Los SMS están apagados.")).toBeInTheDocument();
    expect(screen.queryByText(/se envía por SMS|primeras 300 letras/)).toBeNull();
    smsOff = false;
    await poll();
    expect(screen.getByText("Se guarda en el portal y se envía por SMS.")).toBeInTheDocument();
  });
});

describe("la caja que vuelve", () => {
  it("con un borrador largo tiene su altura desde el principio", async () => {
    vi.spyOn(HTMLTextAreaElement.prototype, "scrollHeight", "get").mockImplementation(function (this: HTMLTextAreaElement) { return 20 + this.value.length; });
    show();
    await open();
    fireEvent.change(await box(), { target: { value: "a".repeat(80) } });
    expect((await box()).style.height).toBe("100px");
    server[DORA].conversation.partner!.canReply = false;
    await poll();
    noBox();
    server[DORA].conversation.partner!.canReply = true;
    await poll();
    expect((await box()).style.height).toBe("100px");
  });

  it("si se va con el teclado abierto, la pantalla deja de estar en modo teclado", async () => {
    vi.stubGlobal("innerHeight", 400);
    show();
    await open();
    await user.click(await box());
    await waitFor(() => expect(document.documentElement.dataset.keyboard).toBe(""));
    server[DORA].conversation.partner!.canReply = false;
    await poll();
    noBox();
    expect(document.documentElement.dataset.keyboard).toBeUndefined();
  });
});

describe("un mensaje que llega con el hilo abierto", () => {
  it("aparece a los 15 segundos, conserva el borrador y el foco, y se marca leído cuando alguien toca", async () => {
    const pinged = vi.fn();
    window.addEventListener(SMS_READ_EVENT, pinged);
    show();
    await open();
    await user.type(await box(), "Estoy escribi");
    await waitFor(() => expect(reads(DORA).map((c) => c.body)).toEqual([{ upTo: "h1" }]));
    server[DORA].thread.push(home("h2", { at: NOW }));
    await poll();
    expect(within(log()).getByText("cuerpo h2")).toBeInTheDocument();
    expect(await box()).toHaveValue("Estoy escribi");
    expect(await box()).toHaveFocus();
    await poll();
    expect(reads(DORA).map((c) => c.body)).toEqual([{ upTo: "h1" }]);
    expect(pinged).toHaveBeenCalledTimes(1);
    await user.keyboard("endo");
    await waitFor(() => expect(reads(DORA).map((c) => c.body)).toEqual([{ upTo: "h1" }, { upTo: "h2" }]));
    await waitFor(() => expect(pinged).toHaveBeenCalledTimes(2));
    window.removeEventListener(SMS_READ_EVENT, pinged);
  });

  const arrives = async (id = "h2") => { server[DORA].thread.push(home(id, { at: NOW })); await poll(); };
  const readTo = () => reads(DORA).map((c) => c.body!.upTo);
  const opened = async () => { show(); await open(); await box(); await waitFor(() => expect(readTo()).toEqual(["h1"])); };

  it.each<[string, () => unknown]>([
    ["un dedo o el ratón", () => fireEvent.pointerDown(document.body)],
    ["una tecla", () => fireEvent.keyDown(document.body, { key: "a" })],
    ["un toque", () => fireEvent.touchStart(log())],
    ["un dedo que ya estaba", () => fireEvent.touchMove(log())],
    ["la rueda", () => fireEvent.wheel(log())],
    ["el dictado", async () => fireEvent.input(await box(), { target: { value: "Hola" } })],
    ["la barra de desplazamiento", () => { log().scrollTop = 40; fireEvent.scroll(log()); }],
  ])("se marca con %s, y el siguiente vuelve a esperar", async (_, touch) => {
    await opened();
    await arrives();
    expect(readTo()).toEqual(["h1"]);
    await act(async () => { await touch(); });
    await waitFor(() => expect(readTo()).toEqual(["h1", "h2"]));
    await arrives("h3");
    expect(readTo()).toEqual(["h1", "h2"]);
  });

  it("sin nadie delante sigue sin leer: ni tocar antes, ni bajar solo, ni volver la pestaña, ni un cambio de tamaño lo marcan", async () => {
    await opened();
    fireEvent.pointerDown(document.body);
    Object.defineProperty(log(), "scrollHeight", { configurable: true, value: 2000 });
    server[DORA].conversation.unread = 0;
    server[DORA].thread.push(home("h2", { at: NOW }));
    server[DORA].conversation.unread = 1;
    await poll();
    expect(log().scrollTop).toBe(2000);
    fireEvent.scroll(log());
    fireEvent.scroll(window);
    fireEvent(window, new Event("resize"));
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
    await poll();
    expect(readTo()).toEqual(["h1"]);
    expect(within(await row("Dora.*Funeraria")).getByRole("img", { name: "Sin leer" })).toBeInTheDocument();
  });

  it("si la rueda que lo sube se nota cuando ya no está a la vista, se marca: lo tuvo delante", async () => {
    await opened();
    await arrives();
    bottoms.h2 = 760;
    fireEvent.wheel(log());
    await waitFor(() => expect(readTo()).toEqual(["h1", "h2"]));
  });

  it("tocar no marca lo que no está a la vista", async () => {
    await opened();
    bottoms.h2 = 900;
    await arrives();
    fireEvent.pointerDown(document.body);
    expect(readTo()).toEqual(["h1"]);
    bottoms.h2 = 650;
    fireEvent.scroll(window);
    await waitFor(() => expect(readTo()).toEqual(["h1", "h2"]));
  });

  it("contestar cuenta como tocar", async () => {
    await opened();
    await user.type(await box(), "Ya va");
    await arrives();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(readTo()).toEqual(["h1", "h2"]));
    expect(sent()).toHaveLength(1);
  });

  it("si no se pudo abrir y llega solo más tarde, también espera", async () => {
    down = 500;
    window.history.replaceState(null, "", `/es/admin/messages?c=${encodeURIComponent(DORA)}`);
    show();
    await screen.findAllByRole("alert");
    down = null;
    await poll();
    expect(within(log()).getByText("cuerpo h1")).toBeInTheDocument();
    expect(readTo()).toEqual([]);
    expect(rings()).toBe(0);
    fireEvent.pointerDown(document.body);
    await waitFor(() => expect(readTo()).toEqual(["h1"]));
  });

  it("suena una vez por llegada, no al abrir ni por lo que contesta Maky", async () => {
    await opened();
    expect(rings()).toBe(0);
    server[DORA].thread.push(shop("s1", { at: NOW }));
    await poll();
    expect(rings()).toBe(0);
    server[DORA].thread.push(home("h2", { at: NOW }));
    await arrives("h3");
    expect(rings()).toBe(1);
    await poll();
    expect(rings()).toBe(1);
    await open("Beto");
    await screen.findByText("cuerpo b1");
    await open("Dora");
    await screen.findByText("cuerpo h3");
    expect(rings()).toBe(1);
  });

  it("callado en la Bandeja, callado aquí", async () => {
    window.localStorage.setItem("diva_dashboard_muted", "1");
    await opened();
    await arrives();
    expect(rings()).toBe(0);
  });

  it("leyendo arriba no mueve ni marca: avisa, y al tocar el aviso baja y marca", async () => {
    show();
    await open();
    await box();
    await waitFor(() => expect(reads(DORA)).toHaveLength(1));
    const el = readAbove();
    bottoms.h2 = 1500;
    server[DORA].thread.push(home("h2", { at: NOW }));
    await poll();
    expect(el.scrollTop).toBe(300);
    expect(reads(DORA)).toHaveLength(1);
    bottoms.h2 = 650;
    await user.click(button("Mensajes nuevos"));
    expect(el.scrollTop).toBeGreaterThanOrEqual(1400);
    await waitFor(() => expect(reads(DORA).at(-1)!.body).toEqual({ upTo: "h2" }));
    expect(screen.queryByRole("button", { name: "Mensajes nuevos" })).toBeNull();
  });

  it("una actualización sin nada nuevo no mueve la lectura", async () => {
    show();
    await open();
    await box();
    const el = readAbove();
    await poll();
    expect(el.scrollTop).toBe(300);
  });

  it("lo que queda fuera de la ventana no se marca hasta que se ve", async () => {
    bottoms.h1 = 650;
    vi.stubGlobal("innerHeight", 400);
    show();
    await open();
    await box();
    expect(reads(DORA)).toEqual([]);
    bottoms.h1 = 350;
    fireEvent.scroll(window);
    await waitFor(() => expect(reads(DORA).map((c) => c.body)).toEqual([{ upTo: "h1" }]));
  });

  it("ni lo que tapa el teclado, hasta que se cierra", async () => {
    bottoms.h1 = 650;
    const view = Object.assign(new EventTarget(), { height: 400, offsetTop: 0, scale: 1 });
    vi.stubGlobal("visualViewport", view);
    show();
    await open();
    await box();
    expect(reads(DORA)).toEqual([]);
    view.height = 768;
    await act(async () => { view.dispatchEvent(new Event("resize")); });
    await waitFor(() => expect(reads(DORA)).toHaveLength(1));
  });

  it("si al actualizar ya no existe, dice que no tiene acceso y deja a la vista lo escrito", async () => {
    server[BETO] = { conversation: conv(BETO, "Beto · Funeraria Uno"), thread: [] };
    show();
    await open("Beto");
    await user.type(await box(), "Buenos días");
    delete server[BETO];
    await poll();
    expect(screen.getByText("Esta persona ya no tiene acceso al portal.")).toBeInTheDocument();
    noBox();
    expect(screen.getByText("Buenos días")).toBeInTheDocument();
    expect(screen.queryByText(/No podemos ver si hay mensajes nuevos/)).toBeNull();
  });

  it("un hilo con mensajes que de pronto no se puede leer no pierde el acceso por eso", async () => {
    show();
    await open();
    await box();
    delete server[DORA];
    await poll();
    expect(screen.getByText(/No podemos ver si hay mensajes nuevos/)).toBeInTheDocument();
    expect(await box()).toBeInTheDocument();
  });

  it("desde un enlace se marca al cargar y solo con la pestaña a la vista", async () => {
    visibility = "hidden";
    window.history.replaceState(null, "", `/es/admin/messages?c=${encodeURIComponent(DORA)}`);
    show();
    await box();
    expect(reads(DORA)).toEqual([]);
    visibility = "visible";
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
    await waitFor(() => expect(reads(DORA).map((c) => c.body)).toContainEqual({ upTo: "h1" }));
    expect(reads(DORA).every((c) => c.body)).toBe(true);
  });

  it("sin poder actualizar lo dice, con lo que ya había a la vista", async () => {
    show();
    await open();
    await user.type(await box(), "Hola");
    down = "offline";
    await poll();
    expect(screen.getByText("No podemos ver si hay mensajes nuevos. Lo seguimos intentando.")).toBeInTheDocument();
    expect(screen.getByText("cuerpo h1")).toBeInTheDocument();
    down = 401;
    await poll();
    expect(screen.getByRole("link", { name: "Entrar otra vez" })).toBeInTheDocument();
    down = null;
    await poll();
    expect(screen.queryByRole("link", { name: "Entrar otra vez" })).toBeNull();
    expect(await box()).toHaveValue("Hola");
  });
});

describe("cambiar de conversación", () => {
  it("cada una conserva su borrador", async () => {
    show();
    await open("Dora");
    await user.type(await box(), "Para Dora");
    await open("Beto");
    expect(await screen.findByText("cuerpo b1")).toBeInTheDocument();
    expect(await box()).toHaveValue("");
    await user.type(await box(), "Para Beto");
    await open("Carla");
    await screen.findByText("cuerpo c1");
    await open("Dora");
    expect(await box()).toHaveValue("Para Dora");
    await open("Beto");
    expect(await box()).toHaveValue("Para Beto");
  });

  it("lo que contesta una no cae en otra, y al volver su borrador ya no está", async () => {
    let answer!: (r: Reply) => void;
    replies = [new Promise<Reply>((r) => { answer = r; })];
    show();
    await open("Dora");
    await user.type(await box(), "Para Dora");
    await user.click(button());
    await open("Beto");
    await user.type(await box(), "Para Beto");
    server[DORA].thread.push(shop("mine", { text: "Para Dora", at: NOW }));
    await act(async () => answer(saved("Para Dora")));
    expect(within(log()).queryByText("Para Dora")).toBeNull();
    expect(await box()).toHaveValue("Para Beto");
    await open("Dora");
    expect(await within(log()).findByText("Para Dora")).toBeInTheDocument();
    expect(await box()).toHaveValue("");
  });

  it("una actualización que llega tarde no cae en la que se abrió después", async () => {
    show();
    await open("Dora");
    await box();
    let release!: () => void;
    holdThread = (key) => (key === DORA ? new Promise((r) => { release = r; }) : Promise.resolve());
    await poll();
    await open("Beto");
    await screen.findByText("cuerpo b1");
    await act(async () => release());
    expect(screen.queryByText("cuerpo h1")).toBeNull();
    expect(screen.getByRole("heading", { name: "Beto · Funeraria Uno" })).toBeInTheDocument();
  });

  const refused: Reply = { status: 409, body: { error: "no_access" } };
  /** Writes to Dora and leaves before she is refused. */
  async function leaveMidSend(to: string) {
    let answer!: (r: Reply) => void;
    replies = [new Promise<Reply>((r) => { answer = r; })];
    show();
    await open("Dora");
    await user.type(await box(), "Para Dora");
    await user.click(button());
    await open(to);
    return (r: Reply) => act(async () => answer(r));
  }

  it.each([["Beto", BETO, "b1"], ["Carla", CARLA, "c1"]])("un «sin acceso» que llega tarde no pone a Dora en la pantalla de %s", async (name, key, id) => {
    const answer = await leaveMidSend(name);
    await screen.findByText(`cuerpo ${id}`);
    const before = gets(DORA).length;
    await answer(refused);
    expect(screen.getByText(`cuerpo ${id}`)).toBeInTheDocument();
    expect(screen.queryByText("cuerpo h1")).toBeNull();
    expect(screen.getByRole("heading", { name: server[key].conversation.name })).toBeInTheDocument();
    expect(gets(DORA)).toHaveLength(before);
    expect(reads(key).every((c) => !c.body || c.body.upTo === id)).toBe(true);
  });

  it.each([["Beto", BETO, "b1"], ["Carla", CARLA, "c1"]])("ni deja a %s sin cargar", async (name, key, id) => {
    let release!: () => void;
    holdThread = (k) => (k === key ? new Promise((r) => { release = r; }) : Promise.resolve());
    const answer = await leaveMidSend(name);
    await answer(refused);
    await act(async () => release());
    expect(await screen.findByText(`cuerpo ${id}`)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: server[key].conversation.name })).toBeInTheDocument();
  });

  it("al volver a mitad del envío sigue enviando; al contestar, sale de la caja lo enviado y queda lo agregado", async () => {
    const answer = await leaveMidSend("Beto");
    await open("Dora");
    expect(await box()).toHaveValue("Para Dora");
    await user.type(await box(), " y gracias");
    await user.click(button("Enviando…"));
    expect(sent()).toHaveLength(1);
    await answer(saved("Para Dora", { sms: "skipped" }));
    expect(await box()).toHaveValue("y gracias");
    expect(within(log()).getByText("Para Dora")).toBeInTheDocument();
    expect(within(log()).getByText(/^No recibe SMS/)).toBeInTheDocument();
    expect(button()).toHaveAttribute("aria-disabled", "false");
  });

  it("si al volver el envío falla, lo dice ahí", async () => {
    const answer = await leaveMidSend("Beto");
    await open("Dora");
    await box();
    await answer("offline");
    expect(await screen.findByRole("alert")).toHaveTextContent("no llegará dos veces");
    expect(await box()).toHaveValue("Para Dora");
  });
});
