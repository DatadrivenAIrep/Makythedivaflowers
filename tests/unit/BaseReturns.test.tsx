import { describe, it, expect, vi, afterEach } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import EventSheetView from "@/components/admin/events/EventSheetView";
import type { EventSheet } from "@/lib/events";
import { emptySheet, fullSheet } from "./event-totals-fixture";

function view(sheet: EventSheet) {
  render(
    <NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>
      <EventSheetView locale="es" initial={{ sheet, files: [] }} />
    </NextIntlClientProvider>,
  );
}

function stubFetch(event: EventSheet) {
  const mock = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify({ event })));
  vi.stubGlobal("fetch", mock);
  return mock;
}

const section = () => screen.getByRole("region", { name: "Bases rentadas" });
const returned = () => within(section()).getByRole("spinbutton", { name: "Devueltas de Base dorada alta" });
const sent = (mock: ReturnType<typeof stubFetch>) => mock.mock.calls.map(([, init]) => JSON.parse(init.body as string));

async function type(value: string) {
  fireEvent.focus(returned());
  fireEvent.change(returned(), { target: { value } });
  await act(async () => { fireEvent.blur(returned()); });
}

afterEach(() => vi.unstubAllGlobals());

describe("BaseReturns", () => {
  it("lists only rented bases with what went out and what is pending", () => {
    view(fullSheet({ baseReturns: { m_base: 5 } }));
    expect(within(section()).getAllByRole("listitem")).toHaveLength(1);
    expect(section()).toHaveTextContent("salieron: 12");
    expect(section()).toHaveTextContent("pendientes: 7");
    expect(returned()).toHaveValue(5);
    expect(section()).not.toHaveTextContent("Florero");
  });

  it("sends everything back with one button and shows it as done", async () => {
    const fetchMock = stubFetch(fullSheet({ baseReturns: { m_base: 12 } }));
    view(fullSheet());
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
    view(fullSheet());
    await type("40");
    expect(sent(fetchMock)).toEqual([{ op: "returns.set", materialId: "m_base", returnedQty: 12 }]);
    expect(returned()).toHaveValue(12);
  });

  it("clamps a negative number to zero", async () => {
    const fetchMock = stubFetch(fullSheet({ baseReturns: { m_base: 0 } }));
    view(fullSheet({ baseReturns: { m_base: 3 } }));
    await type("-2");
    expect(sent(fetchMock)).toEqual([{ op: "returns.set", materialId: "m_base", returnedQty: 0 }]);
    expect(returned()).toHaveValue(0);
  });

  it("ignores an empty or fractional number", async () => {
    const fetchMock = stubFetch(fullSheet());
    view(fullSheet({ baseReturns: { m_base: 3 } }));
    await type("");
    await type("2.5");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(returned()).toHaveValue(3);
  });

  it("is not there without rented bases", () => {
    view(emptySheet());
    expect(screen.queryByRole("region", { name: "Bases rentadas" })).toBeNull();
  });
});
