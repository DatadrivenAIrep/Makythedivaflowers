// What goes out to every customer has to be the text on screen, and what the page says about it has to be true.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import CampaignsPage from "@/components/admin/campaigns/CampaignsPage";

const stored = { id: "c1", bodyEs: "Hola {nombre}", bodyEn: "", segment: "sms-marketing", status: "draft", recipientCount: 0, sentCount: 0, failedCount: 0, createdAt: "2026-12-20T15:00:00Z", sentAt: null };
const LIST = "/api/admin/campaigns";
let calls: string[];
/** Answers for «METHOD url», used once each, before the normal one. */
let next: Record<string, () => Promise<Response> | Response>;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const offline = () => { throw new Error("offline"); };

beforeEach(() => {
  let campaign = { ...stored };
  calls = []; next = {};
  vi.stubGlobal("scrollTo", () => {});
  vi.stubGlobal("confirm", vi.fn(() => true));
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${url}`;
    calls.push(key);
    const special = next[key];
    if (special) { delete next[key]; return special(); }
    if (init?.method === "PATCH" || key === `POST ${LIST}`) campaign = { ...campaign, ...JSON.parse(String(init!.body)) };
    if (url.endsWith("/send")) return json({ ok: true, sent: 40, failed: 1, skipped: 1 });
    if (url.endsWith("/test")) return json({ ok: true });
    if (url === LIST) return json(init?.method === "POST" ? { campaign, recipientCount: 42 } : { campaigns: [campaign] });
    return json({ campaign, recipientCount: 42, previewEs: `Vista: ${campaign.bodyEs}`, previewEn: "", segmentsEs: 1, segmentsEn: 1 });
  }));
  render(<NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}><CampaignsPage locale="es" /></NextIntlClientProvider>);
});
afterEach(() => vi.unstubAllGlobals());

const user = userEvent.setup();
const sendAll = () => screen.getByRole("button", { name: "Enviar a 42 clientes" });
const testButton = () => screen.getByRole("button", { name: "Enviar prueba a mi celular" });
const update = () => screen.getByRole("button", { name: "Actualizar borrador" });
const spanish = () => screen.getByLabelText("Mensaje (español)");
const count = (key: string) => calls.filter((c) => c === key).length;
const SEND = `POST ${LIST}/c1/send`;
async function openDraft() {
  await user.click(await screen.findByRole("button", { name: /^Abrir/ }));
  await waitFor(() => expect(sendAll()).toBeEnabled());
}

it("a text changed after saving can't be sent or tested until it is saved again", async () => {
  await openDraft();
  await user.type(spanish(), " y mañana");
  expect(sendAll()).toBeDisabled();
  expect(testButton()).toBeDisabled();
  expect(screen.getByText("Cambiaste el mensaje. Actualiza el borrador para enviarlo.")).toBeInTheDocument();
  await user.click(update());
  await waitFor(() => expect(sendAll()).toBeEnabled());
  expect(screen.getByText("Vista: Hola {nombre} y mañana")).toBeInTheDocument();
});

it("what was typed while it saved is not taken as saved", async () => {
  await openDraft();
  let release = () => {};
  next[`GET ${LIST}/c1`] = () => new Promise((r) => { release = () => r(json({ campaign: { ...stored, bodyEs: "Hola {nombre}!" }, recipientCount: 42, previewEs: "x", previewEn: "", segmentsEs: 1, segmentsEn: 1 })); });
  await user.type(spanish(), "!");
  await user.click(update());
  await user.type(spanish(), "?");
  release();
  await waitFor(() => expect(update()).toBeEnabled());
  expect(sendAll()).toBeDisabled();
});

it("a save without an answer leaves it unknown: going back to the old text doesn't make it sendable", async () => {
  await openDraft();
  await user.type(spanish(), "!");
  next[`PATCH ${LIST}/c1`] = offline;
  await user.click(update());
  expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo guardar");
  await user.type(spanish(), "{Backspace}");
  expect(sendAll()).toBeDisabled();
});

it.each([["no answer", offline], ["the server's gateway gave up", () => json({}, 504)]])(
  "the mass send, %s: says it may be going out, and can't be repeated", async (_, answer) => {
    await openDraft();
    next[SEND] = answer;
    const lists = count(`GET ${LIST}`);
    await user.click(sendAll());
    expect(await screen.findByRole("alert")).toHaveTextContent("Puede que los mensajes estén saliendo");
    expect(sendAll()).toBeDisabled();
    expect(count(`GET ${LIST}`)).toBeGreaterThan(lists);
  });

it("a campaign already sent answers 0, 0, 0: says so instead of showing zeros", async () => {
  await openDraft();
  next[SEND] = () => json({ ok: true, sent: 0, failed: 0, skipped: 0 });
  await user.click(sendAll());
  expect(await screen.findByRole("alert")).toHaveTextContent("Esta campaña ya se había enviado");
  expect(screen.queryByText("Omitidos")).toBeNull();
});

it("two presses ask once and send once", async () => {
  await openDraft();
  let release = () => {};
  next[SEND] = () => new Promise((r) => { release = () => r(json({ ok: true, sent: 42, failed: 0, skipped: 0 })); });
  await user.dblClick(sendAll());
  release();
  expect(await screen.findByText("Omitidos")).toBeInTheDocument();
  expect(count(SEND)).toBe(1);
  expect(confirm).toHaveBeenCalledOnce();
});

it("saying no to the confirmation sends nothing", async () => {
  await openDraft();
  vi.mocked(confirm).mockReturnValue(false);
  await user.click(sendAll());
  expect(count(SEND)).toBe(0);
});

it("shows how it went, and takes the focus there", async () => {
  await openDraft();
  await user.click(sendAll());
  expect(await screen.findByTestId("stat-sent")).toHaveTextContent("40");
  expect(screen.getByRole("status")).toHaveFocus();
});

it("saved, but the preview did not come: says it was saved, and asks for the preview again", async () => {
  await openDraft();
  next[`GET ${LIST}/c1`] = offline;
  await user.click(update());
  expect(await screen.findByRole("alert")).toHaveTextContent("Guardado, pero no cargó la vista previa");
  await user.click(screen.getByRole("button", { name: "Reintentar" }));
  await waitFor(() => expect(sendAll()).toBeEnabled());
  expect(count(`PATCH ${LIST}/c1`)).toBe(1);
});

it("a draft someone already sent can't be changed, and says why", async () => {
  await openDraft();
  await user.type(spanish(), "!");
  next[`PATCH ${LIST}/c1`] = () => json({ error: "not_draft" }, 409);
  await user.click(update());
  expect(await screen.findByRole("alert")).toHaveTextContent("ya se envió");
});

it("after a campaign is locked, what is written can still be saved, as a new one", async () => {
  await openDraft();
  await user.type(spanish(), "!");
  next[`PATCH ${LIST}/c1`] = () => json({ error: "not_draft" }, 409);
  await user.click(update());
  expect(await screen.findByRole("alert")).toHaveTextContent("se guarda como una campaña nueva");
  expect(spanish()).toHaveValue("Hola {nombre}!");
  expect(screen.queryByRole("button", { name: /^Enviar a/ })).toBeNull();
  await user.click(screen.getByRole("button", { name: "Guardar borrador" }));
  await waitFor(() => expect(count(`POST ${LIST}`)).toBe(1));
});

it("a campaign still going out shows no counts, because nobody has them yet", async () => {
  await screen.findByRole("button", { name: /^Abrir/ });
  next[`GET ${LIST}`] = () => json({ campaigns: [{ ...stored, status: "sending", recipientCount: 42 }] });
  await openDraft();
  next[`POST ${LIST}/c1/send`] = offline;
  await user.click(sendAll());
  await screen.findByText("Enviando");
  const figure = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling;
  expect(figure("Enviados")).toHaveTextContent("—");
  expect(figure("Fallidos")).toHaveTextContent("—");
});

it("two presses on the test send one text", async () => {
  await openDraft();
  let release = () => {};
  next[`POST ${LIST}/c1/test`] = () => new Promise((r) => { release = () => r(json({ ok: true })); });
  await user.dblClick(testButton());
  release();
  await screen.findByText("Mensaje de prueba enviado.");
  expect(count(`POST ${LIST}/c1/test`)).toBe(1);
});
