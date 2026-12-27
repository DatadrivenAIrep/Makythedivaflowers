import { describe, it, expect, vi, afterEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import GiftCardsView from "@/components/admin/gift-cards/GiftCardsView";
import type { GiftCardListItem, GiftCardStats } from "@/lib/gift-card-storage";

function wrap(ui: React.ReactNode) {
  return render(
    <NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>
      {ui}
    </NextIntlClientProvider>,
  );
}

const cards: GiftCardListItem[] = [
  {
    id: "gc_1", code: "DIVA-7K2M-9XQ4", initialCents: 15000, balanceCents: 6000,
    status: "active", recipientEmail: "jose@example.com", recipientName: "José",
    reason: "apology", expiresAt: "2027-05-10T00:00:00Z",
    createdAt: "2026-05-10T00:00:00Z", updatedAt: "2026-05-10T00:00:00Z",
    display: "partial",
  },
];
// Stat amounts deliberately distinct from the card's balance so assertions stay unambiguous.
const stats: GiftCardStats = { activeCount: 1, pendingCents: 60000, issuedCents: 150000, redeemedCents: 90000 };

afterEach(() => vi.restoreAllMocks());

describe("GiftCardsView", () => {
  it("renders the stats and a row with its code, balance and status", () => {
    wrap(<GiftCardsView initialCards={cards} initialStats={stats} locale="es" />);
    expect(screen.getByText("DIVA-7K2M-9XQ4")).toBeDefined();
    expect(screen.getAllByText("José").length).toBeGreaterThan(0);
    expect(screen.getByText("$60.00")).toBeDefined(); // card balance (bold), distinct from the $600.00 pending stat
    expect(screen.getAllByText("Usada parcial").length).toBeGreaterThan(0);
    expect(screen.getByText("Volver al panel")).toBeDefined(); // back link present
  });

  const view = (over: Partial<GiftCardListItem> = {}) =>
    wrap(<GiftCardsView initialCards={[{ ...cards[0], ...over }]} initialStats={stats} locale="es" />);

  /** Fills in and sends the form; `answer` is what the server says, or the error that kept it from answering. */
  async function issue(answer: object | Error, phone = "") {
    vi.spyOn(global, "fetch").mockImplementation(async (_url, init) => {
      if (init?.method !== "POST") return new Response(JSON.stringify({ cards, stats }));
      if (answer instanceof Error) throw answer;
      return new Response(JSON.stringify(answer));
    });
    view();
    fireEvent.click(screen.getByRole("button", { name: "Emitir gift card" }));
    fireEvent.change(await screen.findByLabelText(/Motivo/), { target: { value: "apology" } });
    fireEvent.change(screen.getByLabelText(/Email del destinatario/), { target: { value: "ana@example.com" } });
    if (phone) fireEvent.change(screen.getByLabelText(/Celular del destinatario/), { target: { value: phone } });
    fireEvent.submit(screen.getByLabelText(/Motivo/).closest("form")!);
  }

  it("issued, but the email failed: says so instead of closing as if all went well", async () => {
    await issue({ card: cards[0], emailSent: false, smsSent: false });
    expect(await screen.findByRole("alert")).toHaveTextContent("Gift card emitida (el email falló — usa Reenviar)");
  });

  it("issued and sent: confirms it", async () => {
    await issue({ card: cards[0], emailSent: true, smsSent: false });
    expect(await screen.findByRole("status")).toHaveTextContent("Gift card emitida y enviada");
    expect(screen.queryByRole("alert")).toBeNull(); // no phone, so no SMS to speak of
  });

  it("a text that did not go out is told apart from the email", async () => {
    await issue({ card: { ...cards[0], recipientPhone: "5165550123" }, emailSent: true, smsSent: false }, "5165550123");
    expect(await screen.findByRole("alert")).toHaveTextContent("El SMS no salió");
  });

  it("without a connection the form comes back, and warns before issuing twice", async () => {
    await issue(new Error("offline"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Revisa la lista antes de volver a emitir");
    expect(screen.getByRole("button", { name: "Emitir y enviar por email" })).toBeEnabled();
    expect(screen.getByLabelText(/Email del destinatario/)).toHaveValue("ana@example.com");
  });

  it("a card opens with the keyboard", async () => {
    vi.spyOn(global, "fetch").mockImplementation(async () => new Response(JSON.stringify({ card: cards[0], redemptions: [] })));
    view();
    screen.getByRole("button", { name: /DIVA-7K2M-9XQ4/ }).focus();
    await userEvent.keyboard("{Enter}");
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it.each(["void", "expired"] as const)("a card that is %s does not look like money left to spend", (display) => {
    const { container } = view({ display });
    expect(container.querySelector(".bg-rouge[style]")).toBeNull();
  });
  it("a card earned by a referral shows its reason", () => {
    view({ reason: "referral" });
    expect(screen.getByText("Referido")).toBeInTheDocument();
  });
});
