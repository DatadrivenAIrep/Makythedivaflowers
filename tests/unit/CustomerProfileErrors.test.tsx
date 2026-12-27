import { it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import CustomerProfile from "@/components/admin/customers/CustomerProfile";
import type { CustomerProfileData } from "@/lib/customer-profile";
import { NO_EXEMPTION } from "@/types/tax-exempt";

const customer = { id: "c1", name: "Ana Flores", phone: "5165550001", orderCount: 0, firstSeenAt: "2026-01-01T00:00:00Z", lastSeenAt: "2026-01-01T00:00:00Z", taxExemption: NO_EXEMPTION };
const profile = {
  customer, tags: ["boda"], dates: [], orders: [], recipients: [], dateSuggestions: [], showDatePrefs: false,
  preferences: { favorite_flower: [], favorite_color: [], dislike: [] },
  metrics: { ltvCents: 0, orderCount: 0, paidOrderCount: 0, aovCents: 0, firstOrderAt: null, lastOrderAt: null, daysSinceLastOrder: null, segment: "new", isVip: false },
} as unknown as CustomerProfileData;

let status: number;
beforeEach(() => {
  status = 500;
  vi.stubGlobal("fetch", vi.fn(async (url: string) =>
    Response.json(url.endsWith("/tags") ? { tags: ["boda", "vecina"] } : { customer: { ...customer, notes: "Timbre roto" } }, { status })));
  render(
    <NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>
      <CustomerProfile locale="es" initial={profile} suggestions={profile.preferences} />
    </NextIntlClientProvider>,
  );
});
afterEach(() => vi.unstubAllGlobals());

const card = (name: string) => within(screen.getByRole("region", { name }));
const type = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });

function saveNotes() {
  type(card("Notas").getByRole("textbox"), "Timbre roto");
  fireEvent.click(card("Notas").getByRole("button", { name: "Guardar notas" }));
}
function addTag() {
  type(screen.getByRole("textbox", { name: "Etiquetas" }), "vecina");
  fireEvent.submit(screen.getByRole("textbox", { name: "Etiquetas" }));
}
function saveExemption() {
  fireEvent.click(card("Impuesto").getByRole("checkbox"));
  type(card("Impuesto").getByLabelText("Nº de certificado"), "EX-1");
  fireEvent.click(card("Impuesto").getByRole("button", { name: "Guardar" }));
}

it.each([
  ["notes", saveNotes, "Notas", "Timbre roto"],
  ["a tag", addTag, "Ana Flores", "vecina"],
  ["the exemption", saveExemption, "Impuesto", "EX-1"],
])("when saving %s fails, it says so right there and keeps what was typed", async (_, act, where, typed) => {
  act();
  expect(await card(where).findByRole("alert")).toHaveTextContent("No se pudo guardar. Intenta de nuevo.");
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  expect(card(where).getByDisplayValue(typed)).toBeInTheDocument();
});

it("a later save that works clears the notice", async () => {
  saveNotes();
  await card("Notas").findByRole("alert");
  status = 200;
  saveNotes();
  expect(await card("Notas").findByRole("status")).toHaveTextContent("Guardado");
  expect(screen.queryByRole("alert")).toBeNull();
});

it("a tag that is saved leaves its field empty for the next one", async () => {
  status = 200;
  addTag();
  expect(await screen.findByText("vecina")).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Etiquetas" })).toHaveValue("");
});

it("saving the exemption doesn't free the notes button while the notes are still being saved", async () => {
  let notesDone = () => {};
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
    if (String(init.body).includes("notes")) await new Promise<void>((r) => { notesDone = r; });
    return Response.json({ customer });
  }));
  saveNotes();
  fireEvent.click(card("Impuesto").getByRole("button", { name: "Guardar" }));
  expect(await card("Impuesto").findByText("Guardado")).toBeInTheDocument();
  expect(card("Notas").getByRole("button", { name: "Guardar notas" })).toBeDisabled();
  notesDone();
  expect(await card("Notas").findByText("Guardado")).toBeInTheDocument();
  expect(card("Impuesto").getByText("Guardado")).toBeInTheDocument();
});
