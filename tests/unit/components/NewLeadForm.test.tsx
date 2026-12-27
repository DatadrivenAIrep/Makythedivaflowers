import { afterEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import NewLeadForm from "@/components/admin/pipeline/NewLeadForm";

afterEach(() => vi.unstubAllGlobals());
const onCreated = vi.fn();

async function fill(answer: () => Promise<Response>, phone = "(516) 555-0100", name = "Ana Flores") {
  onCreated.mockReset();
  vi.stubGlobal("fetch", vi.fn(answer));
  render(
    <NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>
      <NewLeadForm onClose={() => {}} onCreated={onCreated} />
    </NextIntlClientProvider>,
  );
  if (name) await userEvent.type(screen.getByLabelText("Nombre"), name);
  await userEvent.type(screen.getByLabelText("Email"), "ana@x.com");
  await userEvent.type(screen.getByLabelText("Teléfono"), phone);
}
const form = () => screen.getByLabelText("Nombre").closest("form")!;
const created = async () => new Response(JSON.stringify({ inquiry: { id: "iq1" } }), { status: 201 });

it("Enter twice creates one lead", async () => {
  await fill(created);
  fireEvent.submit(form()); fireEvent.submit(form());
  await vi.waitFor(() => expect(onCreated).toHaveBeenCalledOnce());
  expect(fetch).toHaveBeenCalledOnce();
  expect(JSON.parse(String(vi.mocked(fetch).mock.calls[0][1]?.body))).toEqual({
    type: "wedding", contact: { name: "Ana Flores", email: "ana@x.com", phone: "(516) 555-0100" }, budgetBand: "open",
  });
});

it.each([["Teléfono", "516", "Ana Flores", /10 dígitos/], ["Nombre", "5165550100", "A", /nombre/i]])(
  "what the server would refuse in «%s» is said on its field", async (label, phone, name, why) => {
    await fill(created, phone, name);
    fireEvent.submit(form());
    expect(screen.getByLabelText(label)).toHaveAccessibleDescription(why);
    expect(fetch).not.toHaveBeenCalled();
  });

it("no answer: says to look at the board before repeating", async () => {
  await fill(async () => { throw new Error("offline"); });
  fireEvent.submit(form());
  expect(await screen.findByRole("alert")).toHaveTextContent("Revisa el tablero antes de repetir");
  expect(onCreated).not.toHaveBeenCalled();
});

it("refused by the server: says it was not created", async () => {
  await fill(async () => new Response("{}", { status: 500 }));
  fireEvent.submit(form());
  expect(await screen.findByRole("alert")).toHaveTextContent("No se creó el lead");
});
