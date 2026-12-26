import { describe, it, expect, vi, afterEach } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import InquiryDrawer from "@/components/admin/pipeline/InquiryDrawer";
import type { InquiryDetail } from "@/lib/inquiry-storage-db";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
afterEach(() => { vi.unstubAllGlobals(); push.mockReset(); });

function wrap(ui: React.ReactNode) {
  return render(
    <NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>
      {ui}
    </NextIntlClientProvider>,
  );
}

const detail: InquiryDetail = {
  inquiry: {
    id: "iq1", type: "wedding", stage: "contactado", contactName: "Ana Flores",
    contactEmail: "ana@x.com", contactPhone: "5165551234", budgetBand: "10-25k",
    eventDate: "2027-06-01", venue: "Glen Cove", guests: 120, vibe: "garden",
    notes: "llamar el viernes", sourceChannel: "web",
    createdAt: "2026-07-01T00:00:00Z", updatedAt: "2026-07-01T00:00:00Z",
  },
  changes: [{ id: "c1", inquiryId: "iq1", at: "2026-07-01T00:00:00Z", actor: "maky", kind: "created", summary: "Lead creado · web" }],
};

describe("InquiryDrawer", () => {
  it("renders contact, stage selector, notes, history, and mark-lost", () => {
    wrap(<InquiryDrawer detail={detail} locale="es" onClose={() => {}} onChanged={() => {}} />);
    expect(screen.getByText("Ana Flores")).toBeDefined();
    expect(screen.getByDisplayValue("llamar el viernes")).toBeDefined();
    expect(screen.getByText("Glen Cove")).toBeDefined();
    expect(screen.getByText("Marcar perdido")).toBeDefined();
    expect(screen.getByText("Lead creado · web")).toBeDefined();
    const select = screen.getByLabelText("Etapa") as HTMLSelectElement;
    expect(select.value).toBe("contactado");
  });
});

function drawer(type: InquiryDetail["inquiry"]["type"], eventId?: string) {
  return wrap(
    <InquiryDrawer detail={{ ...detail, inquiry: { ...detail.inquiry, type } }} eventId={eventId}
      locale="es" onClose={() => {}} onChanged={() => {}} />,
  );
}

const createButton = () => screen.getByRole("button", { name: "Crear hoja de evento" }) as HTMLButtonElement;

describe("InquiryDrawer event sheet", () => {
  it.each(["wedding", "event"] as const)("offers to create a sheet for a %s without one", (type) => {
    drawer(type);
    expect(createButton()).toBeDefined();
    expect(screen.queryByText("Abrir hoja de evento")).toBeNull();
  });

  it("links to the existing sheet", () => {
    drawer("wedding", "ev9");
    expect(screen.getByRole("link", { name: "Abrir hoja de evento" }).getAttribute("href")).toBe("/es/admin/events/ev9");
    expect(screen.queryByText("Crear hoja de evento")).toBeNull();
  });

  it("shows neither on a contact inquiry", () => {
    drawer("contact");
    expect(screen.queryByText("Crear hoja de evento")).toBeNull();
    expect(screen.queryByText("Abrir hoja de evento")).toBeNull();
  });

  it("creates once on a double tap and opens the new sheet", async () => {
    let answer!: (r: Response) => void;
    const fetchMock = vi.fn(() => new Promise<Response>((resolve) => { answer = resolve; }));
    vi.stubGlobal("fetch", fetchMock);
    drawer("wedding");
    const button = createButton();
    act(() => { button.click(); button.click(); });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("/api/admin/events/from-inquiry", expect.objectContaining({
      method: "POST", body: JSON.stringify({ inquiryId: "iq1" }),
    }));
    expect(button.disabled).toBe(true);
    await act(async () => { answer(new Response(JSON.stringify({ event: { id: "ev1" } }))); });
    expect(push).toHaveBeenCalledWith("/es/admin/events/ev1");
  });

  it("shows an error and lets you retry when creating fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 404 })));
    drawer("wedding");
    await act(async () => { fireEvent.click(createButton()); });
    expect(screen.getByRole("alert").textContent).toBe("No se pudo crear la hoja. Intenta de nuevo.");
    expect(createButton().disabled).toBe(false);
    expect(push).not.toHaveBeenCalled();
  });
});
