import { describe, it, expect, vi, afterEach } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import NewEventForm from "@/components/admin/events/NewEventForm";

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

afterEach(() => { vi.unstubAllGlobals(); router.push.mockClear(); });

function form() {
  render(
    <NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>
      <NewEventForm locale="es" onClose={() => {}} />
    </NextIntlClientProvider>,
  );
  fireEvent.change(screen.getByLabelText("Nombre del evento"), { target: { value: "Boda Ana" } });
  return screen.getByRole("button", { name: "Crear evento" });
}

/** Inside one act nothing renders between the taps: only the guard can stop the second one. */
const doubleTap = (button: HTMLElement) => act(async () => {
  fireEvent.click(button);
  fireEvent.click(button);
});

describe("NewEventForm", () => {
  it("creates one event however fast the button is tapped", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ event: { id: "ev_1" } }), { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    await doubleTap(form());
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledTimes(1);
  });

  it("can be sent again after a failure", async () => {
    const fetchMock = vi.fn(async () => new Response("{}", { status: 500 }));
    vi.stubGlobal("fetch", fetchMock);
    const button = form();
    await doubleTap(button);
    await doubleTap(button);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("limits the text to what the server takes", () => {
    form();
    expect(screen.getByLabelText("Nombre del evento")).toHaveAttribute("maxlength", "120");
    expect(screen.getByLabelText("Lugar")).toHaveAttribute("maxlength", "200");
  });
});
