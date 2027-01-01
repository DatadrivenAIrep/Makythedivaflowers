import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import { PortalWaiting } from "@/components/partners/PortalWaiting";
import { emptyDraft, readDraft, saveDraft } from "@/lib/partner-order-draft";
import type { PortalRequest } from "@/lib/partner-request-view";
import { ADDRESS, fakeApi, portalRequest } from "../helpers/portal-api";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/en/partners/alfa" }));

let api: ReturnType<typeof fakeApi>;
let user: ReturnType<typeof userEvent.setup>;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-05T15:10:00.000Z") });
  Object.values(router).forEach((f) => f.mockReset());
  api = fakeApi();
  vi.stubGlobal("fetch", api.fetch);
  window.sessionStorage.clear();
  user = userEvent.setup();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const DORA = "duena-dora";
function show(requests: PortalRequest[], { active = true, locale = "en" as "en" | "es" } = {}) {
  return render(
    <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : es}>
      <PortalWaiting locale={locale} slug="alfa" owner={DORA} active={active} initial={{ requests }} loadedAt={new Date().toISOString()} />
    </NextIntlClientProvider>,
  );
}
const listed = (...requests: PortalRequest[]) => ({ status: 200, body: { requests } });
const send = (over: Partial<PortalRequest["send"]>) => ({ send: { outcome: "sent" as const, resendsLeft: 3, canResendAt: null, ...over } });
const resend = () => screen.getByRole("button", { name: /^Send again/ });
const row = () => screen.getAllByRole("listitem")[0];

describe("Esperando pago", () => {
  it("muestra arreglo, nombre, día y hora, quién paga, total y cómo va el mensaje", () => {
    show([portalRequest({ titles: [{ en: "Beloved Heart", es: "Corazón Amado", qty: 2 }] })]);
    expect(screen.getByRole("heading", { name: "Waiting for payment" })).toBeInTheDocument();
    for (const part of ["2 × Beloved Heart", "Rosa Ejemplo", "January 8", "2:00", "Pablo Ejemplo", "(516) 555-0120", "$365", "Text message sent."]) {
      expect(row()).toHaveTextContent(part);
    }
  });

  it("sin nada que esperar solo ofrece pedir, y en pausa ni eso", () => {
    const { unmount } = show([]);
    expect(screen.getByRole("link", { name: "New order" })).toHaveAttribute("href", "/en/partners/alfa/new");
    expect(screen.queryByRole("heading")).toBeNull();
    unmount();
    show([portalRequest()], { active: false });
    expect(screen.queryByRole("link", { name: "New order" })).toBeNull();
    expect(resend()).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("button", { name: /^Cancel/ })).toBeEnabled();
  });

  it("sin confirmar no dice ni que salió ni que falló; bloqueado manda a copiar el link", () => {
    const { unmount } = show([portalRequest(send({ outcome: "unconfirmed" }))]);
    expect(row()).toHaveTextContent("We could not confirm the text message. It may have arrived.");
    unmount();
    show([portalRequest(send({ outcome: "blocked" }))]);
    expect(row()).toHaveTextContent("This number does not accept our texts.");
    expect(within(row()).getAllByRole("button")[0]).toHaveTextContent("Copy link");
  });

  it("con 0 reenvíos el botón se apaga y dice por qué", async () => {
    show([portalRequest(send({ resendsLeft: 0 }))]);
    expect(resend()).toHaveAttribute("aria-disabled", "true");
    expect(resend()).toHaveAccessibleDescription("It cannot be sent again. Copy the link and share it yourself.");
    await user.click(resend());
    expect(api.calls("resend")).toHaveLength(0);
  });

  it("demasiado pronto dice desde qué hora", async () => {
    show([portalRequest(send({ canResendAt: "2027-01-05T15:12:00.000Z" }))]);
    expect(resend()).toHaveAttribute("aria-disabled", "true");
    expect(resend()).toHaveAccessibleDescription(/^At 10:12\sAM you can send it again\.$/);
  });

  it("reenviar: lo dice por `sent`, y vuelve a leer la lista", async () => {
    const after = portalRequest(send({ resendsLeft: 2, canResendAt: "2027-01-05T15:12:00.000Z" }));
    api.on("resend", { status: 200, body: { request: after, sent: true } });
    api.on("list", listed(after));
    show([portalRequest()]);
    await user.dblClick(resend());
    expect(await screen.findByText("We sent the text message again.")).toBeInTheDocument();
    await waitFor(() => expect(resend()).toHaveTextContent("2 left"));
    expect(api.calls("resend")).toHaveLength(1);
    expect(api.calls("list")).toHaveLength(1);
  });

  it.each([
    ["sent", false, "It was not sent this time."],
    ["unconfirmed", true, "We tried again and could not confirm it. It may have arrived."],
    ["blocked", false, "It was not sent this time."],
  ] as const)("reenviar con %s y sent=%s", async (outcome, sent, text) => {
    const after = portalRequest(send({ outcome }));
    api.on("resend", { status: 200, body: { request: after, sent } });
    api.on("list", listed(after));
    show([portalRequest()]);
    await user.click(resend());
    expect(await screen.findByText(new RegExp(text))).toBeInTheDocument();
    expect(screen.queryByText("We sent the text message again.")).toBeNull();
  });

  it("cancelar pide confirmación, y al hacerlo lo dice y pasa a los cerrados, con Repetir", async () => {
    api.on("cancel", { status: 200, body: { request: portalRequest({ state: "canceled", payUrl: null }) } });
    api.on("list", listed(portalRequest({ state: "canceled", payUrl: null })));
    show([portalRequest()]);
    await user.click(screen.getByRole("button", { name: /^Cancel/ }));
    expect(screen.getByText(/Cancel this order\?/)).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Keep it" }));
    expect(screen.getByRole("button", { name: /^Cancel/ })).toHaveFocus();
    expect(api.calls("cancel")).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: /^Cancel/ }));
    await user.click(screen.getByRole("button", { name: "Yes, cancel it" }));
    expect(await screen.findByText("The order was canceled.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Waiting for payment" })).toHaveFocus();
    await user.click(await screen.findByText("Canceled or expired (1)"));
    await user.click(screen.getByRole("button", { name: /^Repeat/ }));
    expect(router.push).toHaveBeenCalledWith("/en/partners/alfa/new");
    expect(readDraft("alfa", DORA)).toMatchObject({ recipientName: "Rosa Ejemplo", date: "", time: "", consent: false, attempt: null, step: "flowers" });
  });

  it.each([
    ["cancel", 409, "already_paid", /already paid, so it was not canceled/],
    ["cancel", 503, "stripe_unavailable", /was not canceled\. Try again in a few minutes/],
    ["resend", 409, "not_active", /agreement is not active/],
    ["resend", 409, "not_waiting", /no longer waiting for payment/],
    ["resend", 429, "rate_limited", /Wait 15 minutes/],
  ])("%s %s %s dice qué hacer y vuelve a leer", async (kind, status, error, text) => {
    api.on(kind, { status, body: { error } });
    api.on("list", listed(portalRequest()));
    show([portalRequest()]);
    if (kind === "resend") await user.click(resend());
    else {
      await user.click(screen.getByRole("button", { name: /^Cancel/ }));
      await user.click(screen.getByRole("button", { name: "Yes, cancel it" }));
    }
    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(api.calls("list")).toHaveLength(1);
  });

  it("sin señal no afirma nada", async () => {
    show([portalRequest()]);
    await user.click(resend());
    expect(await screen.findByText(/We do not know if the text went out/)).toBeInTheDocument();
  });

  it("pagado mientras tanto: sale de la lista y el aviso queda a la vista", async () => {
    api.on("cancel", { status: 409, body: { error: "already_paid" } });
    api.on("list", listed());
    show([portalRequest()]);
    await user.click(screen.getByRole("button", { name: /^Cancel/ }));
    await user.click(screen.getByRole("button", { name: "Yes, cancel it" }));
    await waitFor(() => expect(screen.queryByText(/Rosa Ejemplo/)).toBeNull());
    expect(screen.getByText(/The family has already paid/)).toBeInTheDocument();
  });

  describe("dos filas a la vez", () => {
    const A = portalRequest();
    const B = portalRequest({ code: "BbCdEfGh", recipientName: "Luis Ejemplo" });
    const rowOf = (name: string) => within(screen.getByText(`In memory of ${name}`).closest("li")!);
    const confirmCancel = async (name: string) => {
      await user.click(rowOf(name).getByRole("button", { name: /^Cancel/ }));
      await user.click(rowOf(name).getByRole("button", { name: "Yes, cancel it" }));
    };
    let arrive: (reply: { status: number; body: unknown }) => void;
    beforeEach(() => {
      api.on("resend", new Promise((r) => { arrive = r; }));
      api.on("cancel", { status: 200, body: { request: { ...B, state: "canceled" } } });
      api.on("list", listed(A));
    });

    it("con un reenvío en camino, cancelar otra fila sí se hace", async () => {
      show([A, B]);
      await user.click(rowOf("Rosa Ejemplo").getByRole("button", { name: /^Send again/ }));
      await confirmCancel("Luis Ejemplo");
      expect(api.calls("cancel").map((c) => c.url)).toEqual(["/api/partners/alfa/requests/BbCdEfGh/cancel"]);
      expect(await screen.findByText("The order was canceled.")).toBeInTheDocument();
      expect(rowOf("Rosa Ejemplo").getByText("One moment…")).toBeInTheDocument();
      await act(async () => arrive({ status: 200, body: { request: A, sent: true } }));
      expect(await screen.findByText("We sent the text message again.")).toBeInTheDocument();
      expect(screen.getByText("The order was canceled.")).toBeInTheDocument();
    });

    it("en la misma fila, lo que no se puede hacer aún se ve apagado y dice que espere", async () => {
      show([A, B]);
      const a = rowOf("Rosa Ejemplo");
      await user.click(a.getByRole("button", { name: /^Cancel/ }));
      await user.click(a.getByRole("button", { name: /^Send again/ }));
      const yes = a.getByRole("button", { name: "Yes, cancel it" });
      for (const button of [yes, a.getByRole("button", { name: /^Send again/ })]) {
        expect(button).toHaveAttribute("aria-disabled", "true");
        expect(button).toHaveAccessibleDescription("Wait for the text message to finish sending.");
      }
      await user.click(yes);
      expect(api.calls("cancel")).toHaveLength(0);
      expect(yes).toBeInTheDocument();
      await act(async () => arrive({ status: 200, body: { request: A, sent: true } }));
      await waitFor(() => expect(yes).toHaveAttribute("aria-disabled", "false"));
      await user.click(yes);
      expect(api.calls("cancel")).toHaveLength(1);
    });
  });

  it("repetir pregunta antes de borrar un pedido sin terminar", async () => {
    saveDraft("alfa", DORA, { ...emptyDraft(ADDRESS, "en"), recipientName: "Ana Ejemplo" });
    show([portalRequest({ state: "canceled", payUrl: null })]);
    await user.click(screen.getByText("Canceled or expired (1)"));
    await user.click(screen.getByRole("button", { name: /^Repeat/ }));
    expect(screen.getByText(/You have an unfinished order/)).toHaveFocus();
    expect(readDraft("alfa", DORA)!.recipientName).toBe("Ana Ejemplo");
    await user.click(screen.getByRole("button", { name: "No, keep mine" }));
    expect(screen.getByRole("button", { name: /^Repeat/ })).toHaveFocus();
    expect(router.push).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: /^Repeat/ }));
    await user.click(screen.getByRole("button", { name: "Yes, repeat this one" }));
    expect(readDraft("alfa", DORA)!.recipientName).toBe("Rosa Ejemplo");
    expect(router.push).toHaveBeenCalledWith("/en/partners/alfa/new");
  });

  it("repetir no pregunta por el pedido a medias de un compañero, ni lo toca", async () => {
    saveDraft("alfa", "duena-beto", { ...emptyDraft(ADDRESS, "en"), recipientName: "Ana Ejemplo" });
    show([portalRequest({ state: "canceled", payUrl: null })]);
    await user.click(screen.getByText("Canceled or expired (1)"));
    await user.click(screen.getByRole("button", { name: /^Repeat/ }));
    expect(router.push).toHaveBeenCalledWith("/en/partners/alfa/new");
    expect(readDraft("alfa", "duena-beto")!.recipientName).toBe("Ana Ejemplo");
    expect(readDraft("alfa", DORA)!.recipientName).toBe("Rosa Ejemplo");
  });

  it("a la una, en singular", () => {
    show([portalRequest(send({ canResendAt: "2027-01-05T18:05:00.000Z" }))], { locale: "es" });
    expect(screen.getByRole("button", { name: /^Reenviar/ })).toHaveAccessibleDescription(/^A la 1:05/);
  });

  it("la hora del reenvío no termina en dos puntos seguidos", () => {
    show([portalRequest(send({ canResendAt: "2027-01-05T15:12:00.000Z" }))], { locale: "es" });
    expect(screen.getByRole("button", { name: /^Reenviar/ })).toHaveAccessibleDescription(/^A las 10:12\sa\.\s?m\. puedes reenviarlo\.$/);
  });

  it("en español", () => {
    show([portalRequest(send({ resendsLeft: 1 }))], { locale: "es" });
    for (const part of ["Corazón Amado", "En memoria de Rosa Ejemplo", "8 de enero", "Paga Pablo Ejemplo", "Reenviar (queda 1)", "Copiar link", "Cancelar"]) {
      expect(row()).toHaveTextContent(part);
    }
  });
});
