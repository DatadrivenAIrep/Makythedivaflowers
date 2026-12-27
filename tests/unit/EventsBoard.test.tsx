import { describe, it, expect, vi, afterEach } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import EventsBoard from "@/components/admin/events/EventsBoard";
import type { EventSummary } from "@/lib/event-storage";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

function wrap(ui: React.ReactNode) {
  return render(
    <NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>
      {ui}
    </NextIntlClientProvider>,
  );
}

function ev(id: string, eventDate: string | null, extra: Partial<EventSummary> = {}): EventSummary {
  return { id, name: `Evento ${id}`, type: "wedding", eventDate, venue: "", itemCount: 0, pendingBases: 0, coverToken: null, ...extra };
}

function board(events: EventSummary[]) {
  return wrap(
    <EventsBoard locale="es" initial={{ events, today: "2027-01-10", usage: { bytes: 300_000_000, maxBytes: 15_000_000_000 } }} />,
  );
}

const section = (name: string) => screen.getByRole("region", { name });
const names = (name: string) =>
  within(section(name)).getAllByRole("link").map((l) => l.getAttribute("href")!.split("/").pop());

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); push.mockReset(); });

describe("EventsBoard", () => {
  it("puts yesterday's event with pending bases in bases and archive, not upcoming", () => {
    board([ev("ayer", "2027-01-09", { pendingBases: 3, itemCount: 14, venue: "Crest Hollow" }), ev("hoy", "2027-01-10")]);
    expect(names("Bases por volver")).toEqual(["ayer"]);
    expect(names("Archivo")).toEqual(["ayer"]);
    expect(names("Próximos")).toEqual(["hoy"]);
    const row = within(section("Archivo")).getByRole("link");
    expect(row).toHaveAttribute("href", "/es/admin/events/ayer");
    expect(row).toHaveTextContent("9 ene 2027");
    expect(row).toHaveTextContent("Crest Hollow");
    expect(row).toHaveTextContent("14 piezas");
    expect(row).toHaveTextContent("3 bases por volver");
  });

  it("sorts upcoming ascending with undated last, and archive descending", () => {
    board([
      ev("sin", null), ev("feb", "2027-02-05"), ev("ene", "2027-01-16", { itemCount: 1 }),
      ev("viejo", "2026-10-01"), ev("dic", "2026-12-12"),
    ]);
    expect(names("Próximos")).toEqual(["ene", "feb", "sin"]);
    expect(names("Archivo")).toEqual(["dic", "viejo"]);
    const [ene, , sin] = within(section("Próximos")).getAllByRole("link");
    expect(ene).toHaveTextContent("sáb 16 ene");
    expect(ene).toHaveTextContent("1 pieza");
    expect(sin).toHaveTextContent("Sin fecha");
    expect(ene).toHaveTextContent("faltan 6 días");
    expect(sin).not.toHaveTextContent("faltan");
  });

  it("counts today and tomorrow in words, and shows the event's photo", () => {
    board([ev("hoy", "2027-01-10", { coverToken: "tok1" }), ev("man", "2027-01-11")]);
    const [hoy, man] = within(section("Próximos")).getAllByRole("link");
    expect(hoy).toHaveTextContent("es hoy");
    expect(man).toHaveTextContent("es mañana");
    expect(hoy.querySelector("img")).toHaveAttribute("src", "/api/admin/event-files/tok1");
    expect(man.querySelector("img")).toBeNull();
  });

  it("hides the bases section when nothing is pending, and shows used space", () => {
    board([ev("a", "2026-12-12")]);
    expect(screen.queryByRole("region", { name: "Bases por volver" })).toBeNull();
    expect(screen.getByText("0.3 GB de 15 GB")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Materiales" })).toHaveAttribute("href", "/es/admin/events/materials");
  });

  it("shows an empty state with a new event button", () => {
    board([]);
    expect(screen.getByText("Todavía no hay eventos.")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Nuevo evento" }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("searches after 250 ms of no typing", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ events: [ev("ana", "2027-02-05")], usage: { bytes: 0, maxBytes: 15_000_000_000 } })),
    );
    vi.stubGlobal("fetch", fetchMock);
    board([ev("otro", "2027-01-16")]);
    const box = screen.getByRole("searchbox");
    fireEvent.change(box, { target: { value: "an" } });
    await act(async () => { await vi.advanceTimersByTimeAsync(200); });
    fireEvent.change(box, { target: { value: "ana & luis" } });
    await act(async () => { await vi.advanceTimersByTimeAsync(249); });
    expect(fetchMock).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/admin/events?q=ana%20%26%20luis");
    expect(names("Próximos")).toEqual(["ana"]);
  });

  it("does not claim there are no events after clearing a no-result search", async () => {
    vi.useFakeTimers();
    const usage = { bytes: 0, maxBytes: 15_000_000_000 };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ events: [], usage })))
      .mockRejectedValueOnce(new Error("offline"));
    vi.stubGlobal("fetch", fetchMock);
    board([ev("a", "2027-01-16")]);
    const box = screen.getByRole("searchbox");
    fireEvent.change(box, { target: { value: "zzz" } });
    await act(async () => { await vi.advanceTimersByTimeAsync(250); });
    expect(screen.getByText("Ningún evento coincide con la búsqueda.")).toBeInTheDocument();
    fireEvent.change(box, { target: { value: "" } });
    expect(screen.queryByText("Todavía no hay eventos.")).toBeNull();
    await act(async () => { await vi.advanceTimersByTimeAsync(250); });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(screen.queryByText("Todavía no hay eventos.")).toBeNull();
    expect(screen.getByRole("alert")).toHaveTextContent("No se pudo cargar");
  });

  it("shows a load error, keeps the list, and clears the error on the next good search", async () => {
    vi.useFakeTimers();
    const usage = { bytes: 0, maxBytes: 15_000_000_000 };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response("{}", { status: 500 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ events: [ev("b", "2027-02-05")], usage })));
    vi.stubGlobal("fetch", fetchMock);
    board([ev("a", "2027-01-16")]);
    const box = screen.getByRole("searchbox");
    fireEvent.change(box, { target: { value: "x" } });
    await act(async () => { await vi.advanceTimersByTimeAsync(250); });
    expect(screen.getByRole("alert")).toHaveTextContent("No se pudo cargar. Intenta de nuevo.");
    expect(names("Próximos")).toEqual(["a"]);
    fireEvent.change(box, { target: { value: "xy" } });
    await act(async () => { await vi.advanceTimersByTimeAsync(250); });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(names("Próximos")).toEqual(["b"]);
  });

  it("a search that failed can be tried again", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(new Response(JSON.stringify({ events: [ev("b", "2027-02-05")], usage: { bytes: 0, maxBytes: 1 } }))));
    board([ev("a", "2027-01-16")]);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "x" } });
    await act(async () => { await vi.advanceTimersByTimeAsync(250); });
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    await act(async () => { await vi.advanceTimersByTimeAsync(250); });
    expect(names("Próximos")).toEqual(["b"]);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("creates an event and opens its sheet", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ event: { id: "ev_1" } }), { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    board([ev("a", "2027-01-16")]);
    fireEvent.click(screen.getByRole("button", { name: "Nuevo evento" }));
    const submit = screen.getByRole("button", { name: "Crear evento" });
    expect(submit).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Nombre del evento"), { target: { value: " Boda Ana " } });
    fireEvent.change(screen.getByLabelText("Tipo"), { target: { value: "event" } });
    await act(async () => { fireEvent.click(submit); });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ name: "Boda Ana", type: "event" });
    expect(push).toHaveBeenCalledWith("/es/admin/events/ev_1");
  });

  it("keeps the form open with an error when creating fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 400 })));
    board([ev("a", "2027-01-16")]);
    fireEvent.click(screen.getByRole("button", { name: "Nuevo evento" }));
    fireEvent.change(screen.getByLabelText("Nombre del evento"), { target: { value: "Boda" } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Crear evento" })); });
    expect(screen.getByRole("alert")).toHaveTextContent("No se pudo crear el evento");
    expect(push).not.toHaveBeenCalled();
  });
});
