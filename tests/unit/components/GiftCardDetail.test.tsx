import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import GiftCardDetail from "@/components/admin/gift-cards/GiftCardDetail";

const card = {
  id: "gc_1", code: "DIVA-7K2M-9XQ4", initialCents: 15000, balanceCents: 6000, status: "active",
  recipientEmail: "jose@example.com", recipientName: "José", recipientPhone: "5165550123",
  createdAt: "2026-05-10T00:00:00Z", updatedAt: "2026-05-10T00:00:00Z",
};
const redemptions = [
  { id: "r1", giftCardId: "gc_1", orderId: "ord_abc123456", amountCents: 9000, type: "redeem", createdAt: "2026-06-01T15:00:00Z" },
  { id: "r2", giftCardId: "gc_1", amountCents: -1000, type: "refund", createdAt: "2026-06-02T15:00:00Z" },
];

type Answer = object | Error;
let answers: Record<string, Answer[]>;
let calls: string[];
const onVoided = vi.fn();

beforeEach(() => {
  answers = {}; calls = []; onVoided.mockReset();
  vi.spyOn(global, "fetch").mockImplementation(async (url) => {
    const path = String(url).replace("/api/admin/gift-cards/gc_1", "") || "/";
    calls.push(path);
    const next = answers[path]?.shift() ?? (path === "/" ? { card, redemptions } : { ok: true, smsSent: true });
    if (path === "/resend") await new Promise((done) => setTimeout(done, 80)); // a real send takes a moment
    if (next instanceof Error) throw next;
    return new Response(JSON.stringify(next));
  });
});
afterEach(() => vi.restoreAllMocks());

function open() {
  render(
    <NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>
      <GiftCardDetail id="gc_1" onVoided={onVoided} />
    </NextIntlClientProvider>,
  );
}
const button = (name: RegExp) => screen.findByRole("button", { name });
const sent = (path: string) => calls.filter((c) => c === path);

it("resending says what went out and what did not", async () => {
  answers["/resend"] = [{ ok: true, smsSent: false, smsError: "x" }];
  open();
  await userEvent.click(await button(/Reenviar/));
  expect(await screen.findByRole("status")).toHaveTextContent("Email enviado");
  expect(screen.getByRole("alert")).toHaveTextContent("El SMS no salió");
});

it("an email that did not go out is not announced as sent", async () => {
  answers["/resend"] = [{ ok: false, smsSent: true }];
  open();
  await userEvent.click(await button(/Reenviar/));
  expect(await screen.findByRole("alert")).toHaveTextContent("El email no salió");
});

it("two quick presses on resend send once", async () => {
  open();
  const resend = await button(/Reenviar/);
  await userEvent.dblClick(resend);
  await screen.findByRole("status");
  expect(sent("/resend")).toHaveLength(1);
});

it("voiding asks first, and says so when it fails", async () => {
  const ask = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValue(true);
  answers["/void"] = [new Error("offline")];
  open();
  await userEvent.click(await button(/Anular/));
  expect(ask.mock.calls[0][0]).toMatch(/DIVA-7K2M-9XQ4.*\$60\.00/);
  expect(sent("/void")).toHaveLength(0);
  await userEvent.click(await button(/Anular/));
  expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo anular. La tarjeta sigue activa.");
  expect(onVoided).not.toHaveBeenCalled();
  await userEvent.click(await button(/Anular/));
  expect(onVoided).toHaveBeenCalledOnce();
});

it("a card that failed to load can be retried, not a blank panel", async () => {
  answers["/"] = [new Error("offline")];
  open();
  await userEvent.click(await button(/Reintentar/));
  expect(await screen.findByText("jose@example.com")).toBeInTheDocument();
});

it("the history says what each line was", async () => {
  open();
  expect(await screen.findByText("Canje")).toBeInTheDocument();
  expect(screen.getByText("Devolución")).toBeInTheDocument();
  expect(screen.getByText("#123456")).toBeInTheDocument();
});

it("copying says whether it was copied", async () => {
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: vi.fn().mockRejectedValueOnce(new Error()).mockResolvedValue(undefined) } });
  open();
  (await button(/Copiar/)).click();
  expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo copiar");
  (await button(/Copiar/)).click();
  expect(await button(/Copiado/)).toBeInTheDocument();
});
