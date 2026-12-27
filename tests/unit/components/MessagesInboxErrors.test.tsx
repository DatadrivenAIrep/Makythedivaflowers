import { it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import MessagesInbox from "@/components/admin/messages/MessagesInbox";
import { whatsappHref } from "@/lib/format";

vi.mock("next-intl", () => ({ useTranslations: () => (k: string) => k }));

const at = "2026-12-27T15:00:00.000Z";
const conv = (key: string, name: string, phone: string) =>
  ({ key, name, phone, lastAt: at, lastPreview: "…", lastDirection: "in", count: 1, unread: 0 });
const ana = conv("ana", "Ana", "5165550001");
const luis = conv("luis", "Luis", "5165550002");
const msg = (text: string) => ({ id: text, direction: "in", kind: "inbound", text, at });
const threads: Record<string, unknown> = {
  "/api/admin/messages/ana": { conversation: ana, thread: [msg("Hola, soy Ana")] },
  "/api/admin/messages/luis": { conversation: luis, thread: [msg("Hola, soy Luis")] },
};

let failing: Set<string>;
let held: Map<string, () => void>;
let hold: boolean;
beforeEach(() => {
  failing = new Set(); held = new Map(); hold = false;
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url.startsWith("/api/admin/customers/lookup")) return Response.json({ found: false, recipients: [] });
    if (hold && url in threads) await new Promise<void>((r) => held.set(url, r));
    if (failing.delete(url)) throw new TypeError("offline");
    if (url === "/api/admin/messages") return Response.json({ conversations: [ana, luis] });
    return Response.json(threads[url]);
  }));
});
afterEach(() => { vi.unstubAllGlobals(); window.history.pushState({}, "", "/"); });

const row = (name: string) => screen.findByRole("button", { name: new RegExp(name) });
const release = (key: string) => act(async () => { held.get(`/api/admin/messages/${key}`)!(); await new Promise((r) => setTimeout(r, 10)); });

it("a slow first conversation never lands on the second one", async () => {
  hold = true;
  render(<MessagesInbox locale="es" />);
  fireEvent.click(await row("Ana"));
  fireEvent.click(await row("Luis"));
  await release("luis");
  await release("ana");
  expect(screen.getByText("Hola, soy Luis")).toBeInTheDocument();
  expect(screen.queryByText("Hola, soy Ana")).toBeNull();
  expect(screen.getByRole("link", { name: "reply_whatsapp" })).toHaveAttribute("href", whatsappHref(luis.phone));
});

it("a list that failed to load is not «no messages», and can be retried", async () => {
  failing.add("/api/admin/messages");
  render(<MessagesInbox locale="es" />);
  expect(await screen.findByRole("alert")).toHaveTextContent("load_error");
  expect(screen.queryByText("empty")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "retry" }));
  expect(await screen.findByText("Ana")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).toBeNull();
});

it("a conversation that failed to load keeps its name and can be retried", async () => {
  failing.add("/api/admin/messages/ana");
  render(<MessagesInbox locale="es" />);
  fireEvent.click(await row("Ana"));
  expect(await screen.findByRole("alert")).toHaveTextContent("thread_error");
  expect(screen.getByRole("heading", { name: "Ana" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "retry" }));
  expect(await screen.findByText("Hola, soy Ana")).toBeInTheDocument();
});

it("a linked conversation that fails never shows its internal key", async () => {
  window.history.pushState({}, "", "/es/admin/messages?c=luis");
  failing.add("/api/admin/messages/luis"); failing.add("/api/admin/messages");
  render(<MessagesInbox locale="es" />);
  expect(await screen.findByRole("heading", { name: "conversation" })).toBeInTheDocument();
  expect(screen.queryByText("luis")).toBeNull();
});

it("a search with no match does not say there are no messages", async () => {
  render(<MessagesInbox locale="es" />);
  await row("Ana");
  fireEvent.change(screen.getByRole("searchbox", { name: "search" }), { target: { value: "zzz" } });
  expect(screen.getByText("no_match")).toBeInTheDocument();
  expect(screen.queryByText("empty")).toBeNull();
});

it("if marking as read fails, the list is still loaded", async () => {
  window.history.pushState({}, "", "/?c=ana");
  failing.add("/api/admin/messages"); failing.add("/api/admin/messages/ana/read");
  render(<MessagesInbox locale="es" />);
  expect(await row("Luis")).toBeInTheDocument();
});
