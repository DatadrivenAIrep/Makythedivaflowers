import { describe, it, expect, vi, afterEach } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import EventSheetView from "@/components/admin/events/EventSheetView";
import type { EventSheet } from "@/lib/events";
import { emptySheet, fullSheet } from "./event-totals-fixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

let served: EventSheet;

async function view(sheet: EventSheet) {
  served = sheet;
  render(
    <NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>
      <EventSheetView locale="es" today="2027-01-10" initial={{ sheet, files: [] }} />
    </NextIntlClientProvider>,
  );
  await act(async () => {}); // the reload every sheet starts with
}

function stubFetch(event: EventSheet) {
  const mock = vi.fn(async (_url: string, init?: RequestInit) =>
    new Response(JSON.stringify({ event: init?.method ? event : served, files: [], today: "2027-01-10" })));
  vi.stubGlobal("fetch", mock);
  return mock;
}

const section = () => screen.getByRole("region", { name: "Bases rentadas" });
const returned = () => within(section()).getByRole("spinbutton", { name: "Devueltas de Base dorada alta" });
const sent = (mock: ReturnType<typeof stubFetch>) => 
  mock.mock.calls.flatMap(([, init]) => (init?.method ? [JSON.parse(init.body as string)] : []));

async function type(value: string) {
  fireEvent.focus(returned());
  fireEvent.change(returned(), { target: { value } });
  await act(async () => { fireEvent.blur(returned()); });
}

afterEach(() => vi.unstubAllGlobals());

describe("BaseReturns", () => {
  it("lists only rented bases with what went out and what is pending", async () => {
    await view(fullSheet({ baseReturns: { m_base: 5 } }));
    expect(within(section()).getAllByRole("listitem")).toHaveLength(1);
    expect(section()).toHaveTextContent("salieron: 12");
    expect(section()).toHaveTextContent("pendientes: 7");
    expect(returned()).toHaveValue(5);
    expect(section()).not.toHaveTextContent("Florero");
  });

  it("sends everything back with one button and shows it as done", async () => {
    const fetchMock = stubFetch(fullSheet({ baseReturns: { m_base: 12 } }));
    await view(fullSheet());
    const all = () => within(section()).getByRole("button", { name: "Todas volvieron: Base dorada alta" });
    await act(async () => { fireEvent.click(all()); });
    expect(sent(fetchMock)).toEqual([{ op: "returns.set", materialId: "m_base", returnedQty: 12 }]);
    expect(returned()).toHaveValue(12);
    expect(section()).toHaveTextContent("Completo");
    expect(section()).not.toHaveTextContent("pendientes");
    expect(all()).toBeDisabled();
  });

  it("saves the typed number, clamped to what went out", async () => {
    const fetchMock = stubFetch(fullSheet({ baseReturns: { m_base: 12 } }));
    await view(fullSheet());
    await type("40");
    expect(sent(fetchMock)).toEqual([{ op: "returns.set", materialId: "m_base", returnedQty: 12 }]);
    expect(returned()).toHaveValue(12);
  });

  it("clamps a negative number to zero", async () => {
    const fetchMock = stubFetch(fullSheet({ baseReturns: { m_base: 0 } }));
    await view(fullSheet({ baseReturns: { m_base: 3 } }));
    await type("-2");
    expect(sent(fetchMock)).toEqual([{ op: "returns.set", materialId: "m_base", returnedQty: 0 }]);
    expect(returned()).toHaveValue(0);
  });

  it("ignores an empty or fractional number", async () => {
    const fetchMock = stubFetch(fullSheet());
    await view(fullSheet({ baseReturns: { m_base: 3 } }));
    await type("");
    await type("2.5");
    expect(sent(fetchMock)).toEqual([]);
    expect(returned()).toHaveValue(3);
  });

  it("is not there without rented bases", async () => {
    await view(emptySheet());
    expect(screen.queryByRole("region", { name: "Bases rentadas" })).toBeNull();
  });
});
