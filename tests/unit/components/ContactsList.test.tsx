import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import ContactsList from "@/components/admin/accounts/ContactsList";
import type { Customer } from "@/lib/customer-storage";

let reply: () => Promise<Response>;
beforeEach(() => vi.stubGlobal("fetch", vi.fn(() => reply())));
afterEach(() => vi.unstubAllGlobals());

async function search() {
  render(
    <NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>
      <ContactsList locale="es" accountId="ha_1" contacts={[{ id: "c1", name: "Rosa Díaz", phone: "5165550100" } as Customer]} busy={false} onChanged={vi.fn()} />
    </NextIntlClientProvider>,
  );
  await userEvent.click(screen.getByRole("button", { name: "Agregar contacto" }));
  await userEvent.type(screen.getByRole("searchbox"), "Ana");
  await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
}

it("a failed search is not «no results»", async () => {
  reply = async () => { throw new Error("offline"); };
  await search();
  expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo buscar");
  expect(screen.queryByText("Sin resultados")).toBeNull();
});
it("while it searches it does not say there are no results", async () => {
  reply = () => new Promise(() => {});
  await search();
  expect(screen.queryByText("Sin resultados")).toBeNull();
});
it("says there are none only when it looked", async () => {
  reply = async () => new Response(JSON.stringify({ customers: [] }));
  await search();
  expect(await screen.findByText("Sin resultados")).toBeInTheDocument();
});
it("each «Quitar» names who it takes out", async () => {
  reply = async () => new Response(JSON.stringify({ customers: [] }));
  await search();
  expect(screen.getByRole("button", { name: "Quitar Rosa Díaz" })).toBeInTheDocument();
});
