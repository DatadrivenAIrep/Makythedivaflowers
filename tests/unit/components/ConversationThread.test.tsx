import { it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import ConversationThread from "@/components/admin/messages/ConversationThread";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import type { ThreadMessage } from "@/lib/conversation-storage";

vi.mock("next-intl", () => ({ useTranslations: () => (k: string) => k }));

const thread: ThreadMessage[] = [
  { id: "1", direction: "out", kind: "transactional", text: "Entregado", mediaUrl: "/foto.jpg", at: "2026-12-27T12:00:00Z" },
];

let box: HTMLElement;
let height: number;
beforeEach(() => {
  const { container } = render(<ConversationThread thread={thread} loading={false} failed={false} onRetry={() => {}} label="Ana" locale="es" />);
  box = screen.getByRole("region", { name: "Ana" });
  height = 1000;
  Object.defineProperty(box, "clientHeight", { value: 400 });
  Object.defineProperty(box, "scrollHeight", { get: () => height });
  box.scrollTop = 600;
  fireEvent.scroll(box);
  photo = container.querySelector("img")!;
});
let photo: HTMLImageElement;

it("a photo that grows the thread before its scroll is noticed still ends on the last message", () => {
  height = 1300;
  fireEvent.scroll(box);
  fireEvent.load(photo);
  expect(box.scrollTop).toBeGreaterThanOrEqual(900);
});

it("someone reading further up is left where they are", () => {
  box.scrollTop = 200;
  fireEvent.scroll(box);
  height = 1300;
  fireEvent.load(photo);
  expect(box.scrollTop).toBe(200);
});

it("names the payment link a funeral home's family got", () => {
  render(<ConversationThread thread={[{ ...thread[0], mediaUrl: undefined, template: "partner_request", status: "sent" }]}
    loading={false} failed={false} onRetry={() => {}} label="Pablo" locale="es" />);
  expect(screen.getByText(/tpl_partner_request · sent/)).toBeInTheDocument();
  for (const m of [en, es]) expect(m.admin_messages).toHaveProperty("tpl_partner_request");
});
