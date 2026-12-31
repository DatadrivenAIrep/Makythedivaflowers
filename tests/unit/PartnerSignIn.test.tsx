import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import { PartnerSignIn } from "@/components/partners/PartnerSignIn";

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const PHONE = "(516) 555-0199";
const fetchMock = vi.fn();
const answer = (status: number, body: unknown) => ({ ok: status < 400, status, json: async () => body });
const OK = answer(200, { ok: true });
const calls = (path: string) =>
  fetchMock.mock.calls.filter(([url]) => url === `/api/partners/${path}`).map(([, init]) => JSON.parse(init.body));

beforeEach(() => {
  router.replace.mockReset();
  router.refresh.mockReset();
  fetchMock.mockReset().mockResolvedValue(OK);
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

function show(locale: "en" | "es" = "en", next: string | null = null, textsFrom: string | null = "+15165550188") {
  render(
    <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : es}>
      <PartnerSignIn locale={locale} next={next} textsFrom={textsFrom} />
    </NextIntlClientProvider>,
  );
}

const phoneField = () => screen.getByLabelText("Mobile number");
const codeField = () => screen.getByLabelText("Six-digit code");

async function toCode() {
  await userEvent.type(phoneField(), PHONE);
  await userEvent.click(screen.getByRole("button", { name: "Text me a code" }));
  await screen.findByLabelText("Six-digit code");
}

/** The message shown, which must also have the focus. */
async function errorText() {
  const alert = await screen.findByRole("alert");
  await waitFor(() => expect(alert).toHaveFocus());
  return alert.textContent;
}

describe("PartnerSignIn", () => {
  it("pide el código y no dice si el número existe", async () => {
    show();
    await toCode();
    expect(calls("request-code")).toEqual([{ phone: PHONE, locale: "en" }]);
    expect(screen.getByText(`If ${PHONE} has access, a code is on its way.`)).toBeInTheDocument();
    expect(screen.getByText(/Didn't get it\?/)).toHaveTextContent(
      "Didn't get it? If you ever replied STOP to our texts, text START to (516) 555-0188 and then ask for a new code. For anything else, call us at 516 484 3456.",
    );
    expect(screen.getByRole("link", { name: "(516) 555-0188" })).toHaveAttribute("href", "sms:+15165550188");
    expect(screen.getByRole("link", { name: "516 484 3456" })).toHaveAttribute("href", "tel:+15164843456");
    expect(codeField()).toHaveFocus();
    expect(codeField()).toHaveAttribute("inputmode", "numeric");
    expect(codeField()).toHaveAttribute("autocomplete", "one-time-code");
    expect(codeField()).toHaveAccessibleDescription(`If ${PHONE} has access, a code is on its way.`);
  });

  it("si no se sabe de qué número salen los mensajes, dice que responda al último", async () => {
    show("en", null, null);
    await toCode();
    expect(screen.getByText(/Didn't get it\?/)).toHaveTextContent("If you ever replied STOP to our texts, reply START to our last text and then ask for a new code.");
  });

  it("en español también explica cómo volver a recibir mensajes", async () => {
    show("es");
    await userEvent.type(screen.getByLabelText("Número de celular"), PHONE);
    await userEvent.click(screen.getByRole("button", { name: "Envíame un código" }));
    expect(await screen.findByText(/¿No te llegó\?/)).toHaveTextContent(
      "¿No te llegó? Si alguna vez respondiste STOP a nuestros mensajes, envía START al (516) 555-0188 y luego pide otro código. Para cualquier otra cosa, llámanos al 516 484 3456.",
    );
  });

  it("un número incompleto se avisa sin pedir nada", async () => {
    show();
    await userEvent.type(phoneField(), "516 555");
    await userEvent.click(screen.getByRole("button", { name: "Text me a code" }));
    expect(await errorText()).toBe("Enter a 10-digit mobile number.");
    expect(phoneField()).toHaveValue("516 555");
    expect(phoneField()).toHaveAttribute("aria-invalid", "true");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("código rechazado, límite, sin conexión y fallo de la tienda dan mensajes distintos y conservan lo escrito", async () => {
    show();
    await toCode();
    await userEvent.type(codeField(), "123456");
    const seen: (string | null)[] = [];
    for (const outcome of [
      () => Promise.resolve(answer(401, { ok: false, error: "code_rejected" })),
      () => Promise.resolve(answer(429, { ok: false, error: "rate_limited" })),
      () => Promise.reject(new TypeError("Failed to fetch")),
      () => Promise.resolve(answer(500, null)),
    ]) {
      fetchMock.mockImplementationOnce(outcome);
      await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
      seen.push(await errorText());
      expect(codeField()).toHaveValue("123456");
    }
    expect(new Set(seen).size).toBe(4);
    expect(seen).not.toContain("");
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("al pedir el código, límite y sin conexión conservan el teléfono", async () => {
    show();
    await userEvent.type(phoneField(), PHONE);
    const seen: (string | null)[] = [];
    for (const outcome of [
      () => Promise.resolve(answer(429, { ok: false, error: "rate_limited" })),
      () => Promise.reject(new TypeError("Failed to fetch")),
    ]) {
      fetchMock.mockImplementationOnce(outcome);
      await userEvent.click(screen.getByRole("button", { name: "Text me a code" }));
      seen.push(await errorText());
      expect(phoneField()).toHaveValue(PHONE);
    }
    expect(new Set(seen).size).toBe(2);
  });

  it("un doble toque manda una sola petición, en los dos pasos", async () => {
    show();
    await userEvent.type(phoneField(), PHONE);
    await userEvent.dblClick(screen.getByRole("button", { name: "Text me a code" }));
    await screen.findByLabelText("Six-digit code");
    expect(calls("request-code")).toHaveLength(1);

    await userEvent.type(codeField(), "123456");
    let release = (_: unknown) => {};
    fetchMock.mockImplementationOnce(() => new Promise((r) => { release = r; }));
    const form = codeField().closest("form")!;
    form.requestSubmit();
    form.requestSubmit();
    release(OK);
    await waitFor(() => expect(router.replace).toHaveBeenCalledTimes(1));
    expect(calls("verify")).toEqual([{ phone: PHONE, code: "123456" }]);
  });

  it("mientras se envía no se puede cambiar lo que se está revisando", async () => {
    show();
    await userEvent.type(phoneField(), PHONE);
    let release = (_: unknown) => {};
    fetchMock.mockImplementationOnce(() => new Promise((r) => { release = r; }));
    await userEvent.click(screen.getByRole("button", { name: "Text me a code" }));
    await userEvent.type(phoneField(), "7");
    expect(phoneField()).toHaveValue(PHONE);
    release(OK);
    await userEvent.type(await screen.findByLabelText("Six-digit code"), "123456");

    fetchMock.mockImplementationOnce(() => new Promise((r) => { release = r; }));
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await userEvent.type(codeField(), "{Backspace}");
    expect(codeField()).toHaveValue("123456");
    release(answer(401, null));
    await errorText();
    await userEvent.type(codeField(), "{Backspace}");
    expect(codeField()).toHaveValue("12345");
  });

  it("se puede pedir otro código", async () => {
    show();
    await toCode();
    await userEvent.type(codeField(), "111111");
    await userEvent.click(screen.getByRole("button", { name: "Send a new code" }));
    expect(await screen.findByRole("status")).toHaveTextContent(`If ${PHONE} has access, a new code is on its way.`);
    expect(calls("request-code")).toHaveLength(2);
    expect(codeField()).toHaveValue("");
    expect(codeField()).toHaveFocus();
  });

  it("volver a cambiar el número lo conserva", async () => {
    show();
    await toCode();
    await userEvent.click(screen.getByRole("button", { name: "Change number" }));
    expect(phoneField()).toHaveValue(PHONE);
    expect(phoneField()).toHaveFocus();
  });

  it("un código pegado con espacios entra completo", async () => {
    show();
    await toCode();
    await userEvent.click(codeField());
    await userEvent.paste("123 456");
    expect(codeField()).toHaveValue("123456");
  });

  it.each([
    [null, "/en/partners"],
    ["/en/partners/a/orders", "/en/partners?next=%2Fen%2Fpartners%2Fa%2Forders"],
  ])("al entrar, el servidor decide el destino (next %s)", async (next, to) => {
    show("en", next);
    await toCode();
    await userEvent.type(codeField(), "123456");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith(to));
    expect(router.refresh).toHaveBeenCalled();
  });

  it("en español pide el SMS en español", async () => {
    show("es");
    await userEvent.type(screen.getByLabelText("Número de celular"), PHONE);
    await userEvent.click(screen.getByRole("button", { name: "Envíame un código" }));
    expect(await screen.findByText(`Si ${PHONE} tiene acceso, ya va en camino un código.`)).toBeInTheDocument();
    expect(calls("request-code")).toEqual([{ phone: PHONE, locale: "es" }]);
  });
});
