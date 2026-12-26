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

const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** What GET answers: the sheet given to `view`, until a save replaces it. */
let served: { event: EventSheet; files: EventFile[]; today: string };
const TODAY = "2027-01-10";

/** Opens everything that waits behind a button: the event's details and each piece's empty parts. */
async function unfold() {
  for (const name of ["Ver y editar datos", "+ Descripción", "+ Instrucciones", "+ Cobro especial"]) {
    for (const button of screen.queryAllByRole("button", { name })) await act(async () => { fireEvent.click(button); });
  }
}

async function view(initial = sheet(), files: EventFile[] = [], folded = false) {
  served = { event: initial, files, today: TODAY };
  render(
    <NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>
      <EventSheetView locale="es" today={TODAY} initial={{ sheet: initial, files }} />
    </NextIntlClientProvider>,
  );
  await act(async () => {});
  if (!folded) await unfold();
}

/** Reloads answer with `served`; every save goes to `onSave`. */
function serve(onSave: (body: Record<string, unknown>) => Response | Promise<Response>) {
  const mock = vi.fn(async (_url: string, init?: RequestInit) =>
    init?.method ? onSave(JSON.parse((init.body as string | undefined) ?? "null")) : answer(served));
  vi.stubGlobal("fetch", mock);
  return mock;
}

function stubFetch(event: EventSheet, status = 200) {
  return serve(() => {
    if (status !== 200) return answer({ error: "invalid" }, status);
    served = { ...served, event };
    return answer({ event });
  });
}

/** The saves, without the reloads of the sheet. */
const calls = (mock: ReturnType<typeof serve>) =>
  mock.mock.calls.filter(([, init]) => init?.method)
    .map(([url, init]) => [url, init!.method, JSON.parse((init!.body as string | undefined) ?? "null")]);

const field = (name: string) => screen.getByRole("textbox", { name });

async function type(el: HTMLElement, value: string) {
  fireEvent.focus(el);
  fireEvent.change(el, { target: { value } });
  await act(async () => { fireEvent.blur(el); });
}

const press = async (name: string) => {
  await act(async () => { fireEvent.click(screen.getByRole("button", { name })); });
};

/** Presses something inside a "⋯" menu, which closes afterwards. */
const pressIn = async (of: string, name: string) => {
  await press(`Más opciones: ${of}`);
  await press(name);
};

const photo = (id: string, itemId: string | null = null): EventFile => ({
  id, eventId: "ev_1", itemId, kind: "photo", token: id, mime: "image/jpeg", bytes: 1,
  originalName: `${id}.jpg`, createdAt: "",
});

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); router.push.mockClear(); router.replace.mockClear(); });

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

describe("EventSheetView", () => {
  it("shows the sheet with a link back to the board", async () => {
    await view();
    expect(screen.getByRole("link", { name: "← Eventos" })).toHaveAttribute("href", "/es/admin/events");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Boda Ana");
    expect(field("Lugar")).toHaveValue("Crest Hollow");
    expect(screen.getByRole("region", { name: "Ramo" })).toContainElement(field("Nombre de la pieza"));
  });

  it("keeps the typed value through more blurs while the save is in flight", async () => {
    let reply: (r: Response) => void = () => {};
    const fetchMock = serve(() => new Promise<Response>((resolve) => { reply = resolve; }));
    await view();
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
    await act(async () => { reply(answer({ event: saved })); });
    expect(calls(fetchMock)).toHaveLength(1);
  });

  it("replaces the sheet with the response of a good op", async () => {
    const next = sheet();
    next.people.push({ id: "ep_2", role: "novio", name: "Luis", note: "", position: 1 });
    const fetchMock = stubFetch(next);
    await view();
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
    await view();
    const form = screen.getByRole("form", { name: "Agregar persona" });
    fireEvent.change(within(form).getByLabelText("Nombre"), { target: { value: "Luis" } });
    await press("+ Persona");
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(within(form).getByLabelText("Nombre")).toHaveValue("Luis");
  });

  it("patches one header field at a time and reverts a bad number", async () => {
    const fetchMock = stubFetch(sheet({ guests: 120 }));
    await view();
    await type(field("Número de invitados"), "muchos");
    expect(field("Número de invitados")).toHaveValue("");
    expect(calls(fetchMock)).toEqual([]);
    await type(field("Número de invitados"), "120");
    expect(calls(fetchMock)).toEqual([["/api/admin/events/ev_1", "PATCH", { guests: 120 }]]);
    expect(field("Número de invitados")).toHaveValue("120");
  });

  it("does not send an empty event name", async () => {
    const fetchMock = stubFetch(sheet());
    await view();
    await type(field("Nombre del evento"), "  ");
    expect(field("Nombre del evento")).toHaveValue("Boda Ana");
    expect(calls(fetchMock)).toEqual([]);
  });

  it("steps the quantity but never below 1", async () => {
    const fetchMock = stubFetch(withPiece({ quantity: 2 }));
    await view();
    await press("Una pieza menos");
    expect(calls(fetchMock)).toEqual([]);
    await press("Una pieza más");
    expect(calls(fetchMock)[0][2]).toEqual({ op: "item.update", id: "ei_1", quantity: 2 });
    expect(field("Cantidad de piezas")).toHaveValue("2");
  });

  it("adds a piece and focuses its name", async () => {
    const next = sheet();
    next.sections[1].items = [{ ...piece, id: "ei_2", sectionId: "es_2", name: "Pieza nueva" }];
    const fetchMock = stubFetch(next);
    await view();
    const reception = screen.getByRole("region", { name: "Reception" });
    await act(async () => { fireEvent.click(within(reception).getByRole("button", { name: "+ Pieza" })); });
    expect(calls(fetchMock)[0][2]).toEqual({ op: "item.add", sectionId: "es_2", name: "Pieza nueva" });
    expect(within(reception).getByRole("textbox", { name: "Nombre de la pieza" })).toHaveFocus();
  });

  it("reads as a summary, and keeps empty parts behind a button", async () => {
    await view(sheet({ guests: 120, contactName: "Ana Pérez", contactPhone: "(516) 555-0100", notes: "Entrar por atrás" }), [], true);
    expect(screen.getByText("sábado, 16 de enero de 2027", { exact: false })).toHaveTextContent("faltan 6 días");
    expect(screen.getByText("Lugar", { selector: "dt" }).nextSibling).toHaveTextContent("Crest Hollow");
    expect(screen.getByText("Personas", { selector: "dt" }).nextSibling).toHaveTextContent("Ana (novia)");
    expect(screen.getByRole("link", { name: "(516) 555-0100" })).toHaveAttribute("href", "tel:5165550100");
    expect(screen.getByText("Entrar por atrás", { selector: "p" })).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Lugar" })).toBeNull();
    expect(screen.queryByRole("textbox", { name: "Descripción" })).toBeNull();
    await press("+ Descripción");
    expect(field("Descripción")).toHaveFocus();
    await press("Ver y editar datos");
    expect(field("Lugar")).toBeInTheDocument();
  });

  it("opens the details of a sheet that has none, and shows the parts that have text", async () => {
    await view({ ...withPiece({ instructions: "Sin eucalipto" }), venue: "", people: [] }, [], true);
    expect(field("Lugar")).toBeInTheDocument();
    expect(field("Instrucciones")).toHaveValue("Sin eucalipto");
    expect(screen.queryByRole("button", { name: "+ Instrucciones" })).toBeNull();
  });

  it("keeps a part open after its text is emptied", async () => {
    stubFetch(withPiece({ description: "" }));
    await view(withPiece({ description: "Alto" }), [], true);
    act(() => field("Descripción").focus());
    await type(field("Descripción"), "");
    expect(field("Descripción")).toHaveValue("");
  });

  it("closes the menu with Escape, giving the focus back, and with a tap outside", async () => {
    await view();
    await press("Más opciones: Ramo de novia");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("button", { name: "Borrar la pieza Ramo de novia" })).toBeNull();
    expect(screen.getByRole("button", { name: "Más opciones: Ramo de novia" })).toHaveFocus();
    await press("Más opciones: Ramo de novia");
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("button", { name: "Borrar la pieza Ramo de novia" })).toBeNull();
  });

  it("puts a piece's first photo apart from the rest, each file once", async () => {
    await view(sheet(), [photo("uno", "ei_1"), photo("dos", "ei_1")]);
    const names = within(screen.getByRole("article")).getAllByRole("img").map((i) => i.getAttribute("alt"));
    expect(names).toEqual(["uno.jpg", "dos.jpg"]);
  });

  it("confirms before deleting a piece or a block with pieces", async () => {
    const confirm = vi.fn().mockReturnValue(false);
    vi.stubGlobal("confirm", confirm);
    const fetchMock = stubFetch(sheet({ sections: [sheet().sections[0]] }));
    await view();
    await pressIn("Ramo de novia", "Borrar la pieza Ramo de novia");
    await pressIn("Ramo", "Borrar el bloque Ramo");
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(calls(fetchMock)).toEqual([]);
    await pressIn("Reception", "Borrar el bloque Reception");
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(calls(fetchMock)[0][2]).toEqual({ op: "section.remove", id: "es_2" });
    expect(screen.queryByRole("region", { name: "Reception" })).toBeNull();
  });

  it("moves blocks with arrows, disabled at the edges", async () => {
    const fetchMock = stubFetch(sheet());
    await view();
    await press("Más opciones: Reception");
    expect(screen.getByRole("button", { name: "Bajar el bloque Reception" })).toBeDisabled();
    await press("Más opciones: Reception");
    await press("Más opciones: Ramo");
    expect(screen.getByRole("button", { name: "Subir el bloque Ramo" })).toBeDisabled();
    await press("Bajar el bloque Ramo");
    expect(calls(fetchMock)[0][2]).toEqual({ op: "section.move", id: "es_1", direction: "down" });
  });

  it("sends charges in cents and shows them in dollars", async () => {
    const fetchMock = stubFetch(withPiece({ charges: [{ id: "ec_1", label: "Renta de base", amountCents: 1500, per: "item" }] }));
    await view();
    const form = screen.getByRole("form", { name: "Agregar cobro a Ramo de novia" });
    fireEvent.change(within(form).getByLabelText("Concepto"), { target: { value: "Renta de base" } });
    fireEvent.change(within(form).getByLabelText("Monto"), { target: { value: "15" } });
    await press("+ Cobro");
    expect(calls(fetchMock)[0][2]).toEqual({
      op: "charges.set", itemId: "ei_1", base: [], charges: [{ label: "Renta de base", amountCents: 1500, per: "item" }],
    });
    expect(field("Monto de Renta de base")).toHaveValue("$15.00");
    await type(field("Monto de Renta de base"), "12,5");
    expect(calls(fetchMock)[1][2].charges[0].amountCents).toBe(1250);
  });

  it("shows each file with its piece or with the event", async () => {
    await view(sheet(), [photo("arco"), photo("ramo", "ei_1")]);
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
    await view(sheet(), [photo("uno"), photo("dos")]);
    const lists: ((r: Response) => void)[] = [];
    vi.stubGlobal("fetch", vi.fn((_url: string, init?: RequestInit) =>
      init?.method === "DELETE"
        ? Promise.resolve(new Response(JSON.stringify({ deleted: true })))
        : new Promise<Response>((resolve) => lists.push(resolve)),
    ));
    await press("Borrar uno.jpg");
    await press("Borrar dos.jpg");
    await act(async () => { lists[1](new Response(JSON.stringify({ event: sheet(), files: [], today: TODAY }))); });
    await act(async () => { lists[0](new Response(JSON.stringify({ event: sheet(), files: [photo("dos")] }))); });
    expect(screen.queryByRole("img")).toBeNull();
  });

  describe("a save that fails", () => {
    const DESCRIPTION = "Alto, suelto, cae hacia un lado";

    it("keeps the text, marked, and sends it again on the next blur", async () => {
      let refuse = true;
      const fetchMock = serve(() => (refuse ? answer({ error: "invalid" }, 400) : answer({ event: withPiece({ description: DESCRIPTION }) })));
      await view();
      await type(field("Descripción"), DESCRIPTION);
      expect(screen.getByRole("alert")).toHaveTextContent("No se pudo guardar");
      expect(field("Descripción")).toHaveValue(DESCRIPTION);
      expect(field("Descripción")).toHaveAccessibleDescription("Sin guardar");
      refuse = false;
      fireEvent.focus(field("Descripción"));
      await act(async () => { fireEvent.blur(field("Descripción")); });
      expect(calls(fetchMock).map(([, , body]) => body.description)).toEqual([DESCRIPTION, DESCRIPTION]);
      expect(field("Descripción")).toHaveValue(DESCRIPTION);
      expect(screen.queryByText("Sin guardar")).toBeNull();
      expect(screen.queryByRole("alert")).toBeNull();
    });

    it("offers to try again, and can be told to drop the notice", async () => {
      const fetchMock = stubFetch(sheet(), 400);
      await view();
      await type(field("Nombre del bloque Ramo"), "Flores de novia");
      expect(field("Nombre del bloque Ramo")).toHaveValue("Flores de novia");
      await press("Cerrar aviso");
      expect(screen.queryByRole("alert")).toBeNull();
      await press("Reintentar: Nombre del bloque Ramo");
      expect(calls(fetchMock)).toHaveLength(2);
      expect(field("Nombre del bloque Ramo")).toHaveValue("Flores de novia");
    });

    it("does not lose the text when a new sheet arrives", async () => {
      stubFetch(sheet(), 400);
      await view();
      await type(field("Descripción"), DESCRIPTION);
      served = { event: withPiece({ description: "Otra", quantity: 9 }), files: [], today: TODAY };
      await act(async () => { window.dispatchEvent(new Event("pageshow")); });
      expect(field("Cantidad de piezas")).toHaveValue("9");
      expect(field("Descripción")).toHaveValue(DESCRIPTION);
      expect(screen.getByText("Sin guardar")).toBeInTheDocument();
    });

    it("keeps the new name of a charge, which is shown before it is saved", async () => {
      stubFetch(sheet(), 400);
      await view(withPiece({ charges: [{ id: "ec_1", label: "Renta", amountCents: 1500, per: "item" }] }));
      await type(field("Concepto de Renta"), "Renta de base");
      expect(field("Concepto de Renta")).toHaveValue("Renta de base");
      expect(screen.getByText("Sin guardar")).toBeInTheDocument();
    });

    it("puts a quantity back", async () => {
      stubFetch(sheet(), 400);
      await view();
      await type(field("Cantidad de piezas"), "12");
      expect(field("Cantidad de piezas")).toHaveValue("1");
      expect(screen.queryByText("Sin guardar")).toBeNull();
    });

    it("tries twice more by itself after a network error or a 5xx", async () => {
      vi.useFakeTimers();
      const replies = [() => { throw new Error("offline"); }, () => answer({}, 503), () => answer({ event: withPiece({ quantity: 2 }) })];
      const fetchMock = serve(() => replies.shift()!());
      await view();
      await press("Una pieza más");
      expect(calls(fetchMock)).toHaveLength(1);
      await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
      expect(calls(fetchMock)).toHaveLength(3);
      expect(field("Cantidad de piezas")).toHaveValue("2");
      expect(screen.queryByRole("alert")).toBeNull();
    });

    it("gives up after three tries", async () => {
      vi.useFakeTimers();
      const fetchMock = stubFetch(sheet(), 500);
      await view();
      await type(field("Descripción"), DESCRIPTION);
      await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
      expect(calls(fetchMock)).toHaveLength(3);
      expect(screen.getByRole("alert")).toHaveTextContent("No se pudo guardar");
      expect(field("Descripción")).toHaveValue(DESCRIPTION);
    });

    it("never repeats an addition, but shows it if it was saved after all", async () => {
      vi.useFakeTimers();
      const fetchMock = serve(() => {
        const event = sheet();
        event.sections[0].items = [piece, { ...piece, id: "ei_2", name: "Pieza nueva" }];
        served = { event, files: [], today: TODAY };
        throw new Error("offline");
      });
      await view(sheet({ sections: [sheet().sections[0]] }));
      await press("+ Pieza");
      await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
      expect(calls(fetchMock)).toHaveLength(1);
      expect(screen.getByDisplayValue("Pieza nueva")).toBeInTheDocument();
    });

    it("says that the session expired, with a way back in, and keeps the text", async () => {
      stubFetch(sheet(), 401);
      await view();
      await type(field("Descripción"), DESCRIPTION);
      const alert = screen.getByRole("alert");
      expect(alert).toHaveTextContent("Tu sesión venció");
      expect(within(alert).getByRole("link", { name: "Entrar en otra pestaña" })).toHaveAttribute("href", "/es/admin/login");
      expect(field("Descripción")).toHaveValue(DESCRIPTION);
    });
  });

  it("limits each field to what the server takes", async () => {
    await view(withPiece({ charges: [{ id: "ec_1", label: "Renta", amountCents: 1500, per: "item" }] }));
    for (const name of ["Nombre del evento", "Nombre de Ana", "Nombre del bloque Ramo", "Nombre de la pieza", "Concepto de Renta", "Concepto"]) {
      expect(field(name), name).toHaveAttribute("maxlength", "120");
    }
    for (const name of ["Lugar", "Dirección", "Contacto", "Teléfono", "Correo"]) expect(field(name), name).toHaveAttribute("maxlength", "200");
    for (const name of ["Notas generales", "Nota de Ana", "Descripción", "Instrucciones"]) {
      expect(field(name), name).toHaveAttribute("maxlength", "4000");
    }
  });

  it("adds one block, piece, person or charge however fast the button is tapped", async () => {
    const replies: (() => void)[] = [];
    const fetchMock = serve(() => new Promise((resolve) => { replies.push(() => resolve(answer({ event: sheet() }))); }));
    await view();
    const person = screen.getByRole("form", { name: "Agregar persona" });
    const cost = screen.getByRole("form", { name: "Agregar cobro a Ramo de novia" });
    fireEvent.change(within(person).getByLabelText("Nombre"), { target: { value: "Luis" } });
    fireEvent.change(within(cost).getByLabelText("Concepto"), { target: { value: "Renta" } });
    fireEvent.change(within(cost).getByLabelText("Monto"), { target: { value: "15" } });
    const piece = within(screen.getByRole("region", { name: "Reception" })).getByRole("button", { name: "+ Pieza" });
    const block = screen.getByRole("button", { name: "+ Bloque" });
    // Inside one act nothing renders between the taps: only the guard can stop the second one.
    await act(async () => {
      for (let i = 0; i < 2; i++) {
        fireEvent.click(piece);
        fireEvent.click(block);
        fireEvent.submit(person);
        fireEvent.submit(cost);
      }
    });
    expect(piece).toBeDisabled();
    expect(block).toBeDisabled();
    for (let i = 0; i < 4; i++) await act(async () => { replies[i](); });
    expect(calls(fetchMock).map(([, , body]) => body.op)).toEqual(["item.add", "section.add", "person.add", "charges.set"]);
    expect(piece).toBeEnabled();
    expect(block).toBeEnabled();
  });

  describe("printing", () => {
    const tab = () => {
      const opened = { location: { href: "" }, close: vi.fn() };
      vi.spyOn(window, "open").mockReturnValue(opened as unknown as Window);
      return opened;
    };
    const tapPrint = () => act(async () => { fireEvent.click(screen.getByRole("link", { name: "Imprimir" })); });

    it("sends what is being typed and waits for it before opening the page", async () => {
      let reply: () => void = () => {};
      const fetchMock = serve(() => new Promise((resolve) => { reply = () => resolve(answer({ event: withPiece({ quantity: 12 }) })); }));
      await view();
      const opened = tab();
      const quantity = field("Cantidad de piezas");
      quantity.focus();
      fireEvent.change(quantity, { target: { value: "12" } });
      await tapPrint();
      expect(window.open).toHaveBeenCalledTimes(1);
      expect(calls(fetchMock)[0][2]).toEqual({ op: "item.update", id: "ei_1", quantity: 12 });
      expect(opened.location.href).toBe("");
      await act(async () => { reply(); });
      expect(opened.location.href).toBe("/es/admin/events/ev_1/print");
      expect(opened.close).not.toHaveBeenCalled();
    });

    it("closes the tab and explains when something is not saved", async () => {
      stubFetch(sheet(), 400);
      await view();
      const opened = tab();
      field("Descripción").focus();
      fireEvent.change(field("Descripción"), { target: { value: "Alto" } });
      await tapPrint();
      expect(opened.close).toHaveBeenCalledTimes(1);
      expect(opened.location.href).toBe("");
      expect(screen.getByRole("alert")).toHaveTextContent("No se imprimió");
      // Dismissing the notice does not make the text saved.
      await press("Cerrar aviso");
      await tapPrint();
      expect(opened.close).toHaveBeenCalledTimes(2);
    });

    it("uses this tab when the browser refuses a new one", async () => {
      stubFetch(sheet());
      await view();
      vi.spyOn(window, "open").mockReturnValue(null);
      await tapPrint();
      expect(router.push).toHaveBeenCalledWith("/es/admin/events/ev_1/print");
    });
  });

  describe("leaving", () => {
    const blocked = () => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };

    it("warns while a save is on its way or a text is not saved", async () => {
      let reply: (r: Response) => void = () => {};
      serve(() => new Promise((resolve) => { reply = resolve; }));
      await view();
      expect(blocked()).toBe(false);
      fireEvent.change(field("Descripción"), { target: { value: "Alto" } });
      expect(blocked()).toBe(true);
      await act(async () => { fireEvent.blur(field("Descripción")); });
      expect(blocked()).toBe(true);
      await act(async () => { reply(answer({ error: "invalid" }, 400)); });
      expect(blocked()).toBe(true);
      await press("Reintentar: Descripción");
      await act(async () => { reply(answer({ event: withPiece({ description: "Alto" }) })); });
      expect(blocked()).toBe(false);
    });

    it("warns while a file is going up", async () => {
      let begin: (r: Response) => void = () => {};
      serve(() => new Promise((resolve) => { begin = resolve; }));
      await view();
      const input = document.querySelectorAll("input[type=file]")[0];
      await act(async () => {
        fireEvent.change(input, { target: { files: [new File(["x"], "baile.mp4", { type: "video/mp4" })] } });
      });
      expect(blocked()).toBe(true);
      await act(async () => { begin(answer({ error: "event_full" }, 400)); });
      expect(blocked()).toBe(false);
    });

    it("asks before going back to the board", async () => {
      stubFetch(sheet(), 400);
      await view();
      const confirm = vi.fn(() => false);
      vi.stubGlobal("confirm", confirm);
      const back = screen.getByRole("link", { name: "← Eventos" });
      await type(field("Descripción"), "Alto");
      await act(async () => { expect(fireEvent.click(back)).toBe(false); });
      expect(confirm).toHaveBeenCalledTimes(1);
      expect(router.push).not.toHaveBeenCalled();
      confirm.mockReturnValue(true);
      await act(async () => { fireEvent.click(back); });
      expect(router.push).toHaveBeenCalledWith("/es/admin/events");
    });

    it("saves what is being typed and leaves by a panel tab without asking", async () => {
      const confirm = vi.fn(() => false);
      vi.stubGlobal("confirm", confirm);
      const fetchMock = stubFetch(withPiece({ description: "Alto" }));
      await view();
      const tab = document.body.appendChild(document.createElement("a"));
      tab.href = "/es/admin/pipeline";
      const reached = vi.fn((e: Event) => e.preventDefault());
      tab.addEventListener("click", reached);
      try {
        act(() => field("Descripción").focus());
        fireEvent.change(field("Descripción"), { target: { value: "Alto" } });
        await act(async () => { fireEvent.click(tab); });
        expect(calls(fetchMock)[0][2]).toEqual({ op: "item.update", id: "ei_1", description: "Alto" });
        expect(reached).not.toHaveBeenCalled();
        expect(confirm).not.toHaveBeenCalled();
        expect(router.push).toHaveBeenCalledWith("/es/admin/pipeline");
        // With nothing pending the link works by itself.
        await act(async () => { fireEvent.click(tab); });
        expect(reached).toHaveBeenCalledTimes(1);
      } finally {
        tab.remove();
      }
    });

    it("asks when the last save fails while leaving", async () => {
      const confirm = vi.fn(() => false);
      vi.stubGlobal("confirm", confirm);
      stubFetch(sheet(), 400);
      await view();
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Una pieza más" }));
        fireEvent.click(screen.getByRole("link", { name: "← Eventos" }));
      });
      expect(confirm).toHaveBeenCalledTimes(1);
      expect(router.push).not.toHaveBeenCalled();
    });

    it("saves a detail still being typed when the details close", async () => {
      const fetchMock = stubFetch(sheet({ venue: "Leonard's" }));
      await view();
      act(() => field("Lugar").focus());
      fireEvent.change(field("Lugar"), { target: { value: "Leonard's" } });
      await press("Cerrar datos");
      expect(calls(fetchMock)[0][2]).toEqual({ venue: "Leonard's" });
      expect(screen.getByText("Lugar", { selector: "dt" }).nextSibling).toHaveTextContent("Leonard's");
    });
  });

  describe("deleting the event", () => {
    const typeName = (value: string) => fireEvent.change(field("Nombre del evento que se borra"), { target: { value } });
    const confirmButton = () => screen.getByRole("button", { name: "Borrar para siempre" });

    it("asks for the exact name, sends once and goes to the board", async () => {
      let reply: (r: Response) => void = () => {};
      const fetchMock = serve(() => new Promise((resolve) => { reply = resolve; }));
      await view();
      await press("Borrar evento");
      expect(screen.getByRole("form", { name: "Borrar evento" })).toHaveTextContent("No se puede deshacer");
      expect(confirmButton()).toBeDisabled();
      typeName("boda ana");
      expect(confirmButton()).toBeDisabled();
      typeName(" Boda Ana ");
      await act(async () => {
        fireEvent.click(confirmButton());
        fireEvent.click(confirmButton());
      });
      expect(calls(fetchMock)).toEqual([["/api/admin/events/ev_1", "DELETE", { confirmName: " Boda Ana " }]]);
      expect(router.replace).not.toHaveBeenCalled();
      await act(async () => { reply(answer({ deleted: true })); });
      expect(router.replace).toHaveBeenCalledWith("/es/admin/events");
      expect(confirmButton()).toBeDisabled();
    });

    it("says so when it fails, and can be cancelled", async () => {
      stubFetch(sheet(), 500);
      await view();
      await press("Borrar evento");
      typeName("Boda Ana");
      await press("Borrar para siempre");
      expect(screen.getByRole("alert")).toHaveTextContent("No se pudo borrar el evento");
      expect(router.replace).not.toHaveBeenCalled();
      await press("Cancelar");
      expect(screen.queryByRole("form", { name: "Borrar evento" })).toBeNull();
      expect(screen.getByRole("button", { name: "Borrar evento" })).toBeInTheDocument();
    });
  });
});
