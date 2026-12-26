import { describe, it, expect, vi, afterEach } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import EventSheetView from "@/components/admin/events/EventSheetView";
import type { EventItem, EventSheet } from "@/lib/events";
import type { EventFile } from "@/lib/event-files";

const piece: EventItem = {
  id: "ei_1", sectionId: "es_1", name: "Ramo de novia", quantity: 1, description: "", instructions: "",
  position: 0, recipe: [], charges: [],
};

function sheet(extra: Partial<EventSheet> = {}): EventSheet {
  return {
    id: "ev_1", inquiryId: null, name: "Boda Ana", type: "wedding", eventDate: "2027-01-16", eventTime: null,
    venue: "Crest Hollow", venueAddress: "", guests: null, contactName: "", contactPhone: "", contactEmail: "",
    notes: "", createdAt: "", updatedAt: "",
    people: [{ id: "ep_1", role: "novia", name: "Ana", note: "", position: 0 }],
    sections: [
      { id: "es_1", name: "Ramo", position: 0, items: [piece] },
      { id: "es_2", name: "Reception", position: 1, items: [] },
    ],
    baseReturns: {}, materials: {},
    ...extra,
  };
}

const withPiece = (change: Partial<EventItem>): EventSheet => {
  const base = sheet();
  base.sections[0].items = [{ ...piece, ...change }];
  return base;
};

function view(initial = sheet(), files: EventFile[] = []) {
  render(
    <NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>
      <EventSheetView locale="es" initial={{ sheet: initial, files }} />
    </NextIntlClientProvider>,
  );
}

function stubFetch(event: EventSheet, status = 200) {
  const mock = vi.fn(async () => new Response(JSON.stringify(status === 200 ? { event } : { error: "invalid" }), { status }));
  vi.stubGlobal("fetch", mock);
  return mock;
}

const calls = (mock: ReturnType<typeof vi.fn>) =>
  mock.mock.calls.map(([url, init]) => [url, (init as RequestInit).method, JSON.parse((init as RequestInit).body as string)]);

const field = (name: string) => screen.getByRole("textbox", { name });

async function type(el: HTMLElement, value: string) {
  fireEvent.focus(el);
  fireEvent.change(el, { target: { value } });
  await act(async () => { fireEvent.blur(el); });
}

const press = async (name: string) => {
  await act(async () => { fireEvent.click(screen.getByRole("button", { name })); });
};

const photo = (id: string, itemId: string | null = null): EventFile => ({
  id, eventId: "ev_1", itemId, kind: "photo", token: id, mime: "image/jpeg", bytes: 1,
  originalName: `${id}.jpg`, createdAt: "",
});

afterEach(() => vi.unstubAllGlobals());

describe("EventSheetView", () => {
  it("shows the sheet with a link back to the board", () => {
    view();
    expect(screen.getByRole("link", { name: "← Eventos" })).toHaveAttribute("href", "/es/admin/events");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Boda Ana");
    expect(field("Lugar")).toHaveValue("Crest Hollow");
    expect(screen.getByRole("region", { name: "Ramo" })).toContainElement(field("Nombre de la pieza"));
  });

  it("warns and keeps the previous value when an op fails", async () => {
    stubFetch(sheet(), 400);
    view();
    await type(field("Nombre del bloque Ramo"), "Flores de novia");
    expect(screen.getByRole("alert")).toHaveTextContent("No se pudo guardar");
    expect(field("Nombre del bloque Ramo")).toHaveValue("Ramo");
    expect(screen.getByRole("region", { name: "Ramo" })).toBeInTheDocument();
    await press("Cerrar aviso");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps the typed value through more blurs while the save is in flight", async () => {
    let answer: (r: Response) => void = () => {};
    const fetchMock = vi.fn(() => new Promise<Response>((resolve) => { answer = resolve; }));
    vi.stubGlobal("fetch", fetchMock);
    view();
    const name = field("Nombre del bloque Ramo");
    await type(name, "Flores de novia");
    for (let i = 0; i < 2; i++) {
      fireEvent.focus(name);
      await act(async () => { fireEvent.blur(name); });
      expect(name).toHaveValue("Flores de novia");
    }
    // Requests are queued: a save of the old value would only reach fetch once the first one answers.
    const saved = sheet();
    saved.sections[0].name = "Flores de novia";
    await act(async () => { answer(new Response(JSON.stringify({ event: saved }))); });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("replaces the sheet with the response of a good op", async () => {
    const next = sheet();
    next.people.push({ id: "ep_2", role: "novio", name: "Luis", note: "", position: 1 });
    const fetchMock = stubFetch(next);
    view();
    const form = screen.getByRole("form", { name: "Agregar persona" });
    fireEvent.change(within(form).getByLabelText("Rol"), { target: { value: "novio" } });
    fireEvent.change(within(form).getByLabelText("Nombre"), { target: { value: " Luis " } });
    await press("+ Persona");
    expect(calls(fetchMock)).toEqual([
      ["/api/admin/events/ev_1/ops", "POST", { op: "person.add", role: "novio", name: "Luis", note: "" }],
    ]);
    expect(screen.getByDisplayValue("Luis")).toBeInTheDocument();
    expect(within(form).getByLabelText("Nombre")).toHaveValue("");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("puts a new person's fields back when adding fails", async () => {
    stubFetch(sheet(), 400);
    view();
    const form = screen.getByRole("form", { name: "Agregar persona" });
    fireEvent.change(within(form).getByLabelText("Nombre"), { target: { value: "Luis" } });
    await press("+ Persona");
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(within(form).getByLabelText("Nombre")).toHaveValue("Luis");
  });

  it("patches one header field at a time and reverts a bad number", async () => {
    const fetchMock = stubFetch(sheet({ guests: 120 }));
    view();
    await type(field("Número de invitados"), "muchos");
    expect(field("Número de invitados")).toHaveValue("");
    expect(fetchMock).not.toHaveBeenCalled();
    await type(field("Número de invitados"), "120");
    expect(calls(fetchMock)).toEqual([["/api/admin/events/ev_1", "PATCH", { guests: 120 }]]);
    expect(field("Número de invitados")).toHaveValue("120");
  });

  it("does not send an empty event name", async () => {
    const fetchMock = stubFetch(sheet());
    view();
    await type(field("Nombre del evento"), "  ");
    expect(field("Nombre del evento")).toHaveValue("Boda Ana");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("steps the quantity but never below 1", async () => {
    const fetchMock = stubFetch(withPiece({ quantity: 2 }));
    view();
    await press("Una pieza menos");
    expect(fetchMock).not.toHaveBeenCalled();
    await press("Una pieza más");
    expect(calls(fetchMock)[0][2]).toEqual({ op: "item.update", id: "ei_1", quantity: 2 });
    expect(field("Cantidad de piezas")).toHaveValue("2");
  });

  it("adds a piece and focuses its name", async () => {
    const next = sheet();
    next.sections[1].items = [{ ...piece, id: "ei_2", sectionId: "es_2", name: "Pieza nueva" }];
    const fetchMock = stubFetch(next);
    view();
    const reception = screen.getByRole("region", { name: "Reception" });
    await act(async () => { fireEvent.click(within(reception).getByRole("button", { name: "+ Pieza" })); });
    expect(calls(fetchMock)[0][2]).toEqual({ op: "item.add", sectionId: "es_2", name: "Pieza nueva" });
    expect(within(reception).getByRole("textbox", { name: "Nombre de la pieza" })).toHaveFocus();
  });

  it("confirms before deleting a piece or a block with pieces", async () => {
    const confirm = vi.fn().mockReturnValue(false);
    vi.stubGlobal("confirm", confirm);
    const fetchMock = stubFetch(sheet({ sections: [sheet().sections[0]] }));
    view();
    await press("Borrar la pieza Ramo de novia");
    await press("Borrar el bloque Ramo");
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(fetchMock).not.toHaveBeenCalled();
    await press("Borrar el bloque Reception");
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(calls(fetchMock)[0][2]).toEqual({ op: "section.remove", id: "es_2" });
    expect(screen.queryByRole("region", { name: "Reception" })).toBeNull();
  });

  it("moves blocks with arrows, disabled at the edges", async () => {
    const fetchMock = stubFetch(sheet());
    view();
    expect(screen.getByRole("button", { name: "Subir el bloque Ramo" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Bajar el bloque Reception" })).toBeDisabled();
    await press("Bajar el bloque Ramo");
    expect(calls(fetchMock)[0][2]).toEqual({ op: "section.move", id: "es_1", direction: "down" });
  });

  it("sends charges in cents and shows them in dollars", async () => {
    const fetchMock = stubFetch(withPiece({ charges: [{ id: "ec_1", label: "Renta de base", amountCents: 1500, per: "item" }] }));
    view();
    const form = screen.getByRole("form", { name: "Agregar cobro a Ramo de novia" });
    fireEvent.change(within(form).getByLabelText("Concepto"), { target: { value: "Renta de base" } });
    fireEvent.change(within(form).getByLabelText("Monto"), { target: { value: "15" } });
    await press("+ Cobro");
    expect(calls(fetchMock)[0][2]).toEqual({
      op: "charges.set", itemId: "ei_1", charges: [{ label: "Renta de base", amountCents: 1500, per: "item" }],
    });
    expect(field("Monto de Renta de base")).toHaveValue("$15.00");
    await type(field("Monto de Renta de base"), "12,5");
    expect(calls(fetchMock)[1][2].charges[0].amountCents).toBe(1250);
  });

  it("shows each file with its piece or with the event", () => {
    view(sheet(), [photo("arco"), photo("ramo", "ei_1")]);
    const event = screen.getByRole("region", { name: "Floor plan y archivos del evento" });
    expect(within(event).getByRole("img")).toHaveAccessibleName("arco.jpg");
    expect(within(event).getByRole("button", { name: "Floor plan" })).toBeInTheDocument();
    expect(within(event).getByRole("button", { name: "Fotos y videos" })).toBeInTheDocument();
    const piece = screen.getByRole("article");
    expect(within(piece).getByRole("img")).toHaveAccessibleName("ramo.jpg");
    expect(within(piece).getByRole("button", { name: "Fotos y videos de Ramo de novia" })).toBeInTheDocument();
  });

  it("ignores a file list that arrives after a newer one", async () => {
    vi.stubGlobal("confirm", () => true);
    const lists: ((r: Response) => void)[] = [];
    vi.stubGlobal("fetch", vi.fn((_url: string, init?: RequestInit) =>
      init?.method === "DELETE"
        ? Promise.resolve(new Response(JSON.stringify({ deleted: true })))
        : new Promise<Response>((resolve) => lists.push(resolve)),
    ));
    view(sheet(), [photo("uno"), photo("dos")]);
    await press("Borrar uno.jpg");
    await press("Borrar dos.jpg");
    await act(async () => { lists[1](new Response(JSON.stringify({ files: [] }))); });
    await act(async () => { lists[0](new Response(JSON.stringify({ files: [photo("dos")] }))); });
    expect(screen.queryByRole("img")).toBeNull();
  });
});
