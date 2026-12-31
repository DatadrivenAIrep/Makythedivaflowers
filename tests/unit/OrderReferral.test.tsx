import { describe, it, expect, vi, afterEach } from "vitest";
import { act, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import OrderReferral from "@/components/admin/dashboard/OrderReferral";
import type { Order } from "@/types/order";

const ORDER = { id: "o1", source: "phone", contact: { phone: "5165550100" } } as unknown as Order;
const HOMES = [
  { id: "fh_1", name: "Roslyn", partnerStatus: "active" },
  { id: "fh_2", name: "Mineola", partnerStatus: "active" },
  { id: "fh_old", name: "Vieja", partnerStatus: "ended" },
  { id: "fh_x", name: "Sin convenio", partnerStatus: "none" },
];
const referral = { homeId: "fh_1", homeName: "Roslyn", via: "web" as const, buyerLooksLikeHome: false };
const state = { confirmedByShop: true, inStatement: false, suggestedHomeId: null as string | null, directorHomeId: null as string | null };
const PAID = "El teléfono del comprador es el de la funeraria o de su personal. Confirma que este pedido lleva comisión.";
const CLOSED = "Este mes ya está cerrado. El cambio saldrá como corrección.";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
function stub(patch: () => Response | Promise<Response> = () => json({}), homes: () => Response = () => json({ homes: HOMES })) {
  const mock = vi.fn(async (_url: string, init?: RequestInit) => (init?.method === "PATCH" ? patch() : homes()));
  vi.stubGlobal("fetch", mock);
  return mock;
}
const patches = (mock: ReturnType<typeof stub>) => mock.mock.calls.filter(([, i]) => i?.method === "PATCH");
const bodyOf = (call: unknown[]) => JSON.parse((call[1] as RequestInit).body as string);
const onChanged = vi.fn(async () => {});
function wrap(props: Partial<React.ComponentProps<typeof OrderReferral>> = {}) {
  onChanged.mockClear();
  return render(
    <NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>
      <OrderReferral order={ORDER} referral={referral} state={state} onChanged={onChanged} {...props} />
    </NextIntlClientProvider>,
  );
}
const select = () => screen.getByRole("combobox", { name: "Funeraria que lo refirió" });
afterEach(() => vi.unstubAllGlobals());

describe("referido en la orden", () => {
  it("dice quién y por dónde, y ofrece las activas y nadie", async () => {
    stub();
    wrap();
    expect(screen.getByText("Referido por Roslyn · Link web")).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Nadie", "Roslyn", "Mineola"]));
    expect(screen.queryByText(CLOSED)).toBeNull();
    expect(screen.queryByText(PAID)).toBeNull();
    expect(screen.queryByRole("button", { name: /Confirmar/ })).toBeNull();
  });

  it("incluye la que ya tiene aunque no esté activa", async () => {
    stub();
    wrap({ referral: { ...referral, homeId: "fh_old", homeName: "Vieja" } });
    await waitFor(() => expect(screen.getByRole("option", { name: "Vieja" })).toBeInTheDocument());
    expect(select()).toHaveValue("fh_old");
  });

  it("avisa que el mes está cerrado y que el comprador parece la funeraria", async () => {
    stub();
    wrap({ referral: { ...referral, buyerLooksLikeHome: true }, state: { ...state, confirmedByShop: false, inStatement: true } });
    expect(screen.getByText(CLOSED)).toBeInTheDocument();
    expect(screen.getByText(PAID)).toBeInTheDocument();
  });

  it("confirma uno que llegó por el link", async () => {
    const mock = stub();
    wrap({ state: { ...state, confirmedByShop: false } });
    const button = screen.getByRole("button", { name: "Confirmar referido" });
    act(() => { button.click(); button.click(); });
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(patches(mock)).toHaveLength(1);
    expect(patches(mock)[0][0]).toBe("/api/admin/orders/o1/referral");
    expect(bodyOf(patches(mock)[0])).toEqual({ homeId: "fh_1", via: "confirmed" });
  });

  it.each([["Sí, la refirió", { homeId: "fh_2", via: "confirmed" }], ["No", { homeId: null, via: "confirmed" }]])(
    "un sugerido se responde con «%s»", async (name, body) => {
      const mock = stub();
      wrap({ referral: null, state: { ...state, confirmedByShop: false, suggestedHomeId: "fh_2" } });
      fireEvent.click(await screen.findByRole("button", { name }));
      await waitFor(() => expect(patches(mock)).toHaveLength(1));
      expect(bodyOf(patches(mock)[0])).toEqual(body);
    });

  it("cambiar a nadie manda null", async () => {
    const mock = stub();
    wrap();
    await screen.findByRole("option", { name: "Mineola" });
    fireEvent.change(select(), { target: { value: "" } });
    await waitFor(() => expect(patches(mock)).toHaveLength(1));
    expect(bodyOf(patches(mock)[0])).toEqual({ homeId: null, via: "confirmed" });
  });

  it.each([
    [() => json({ error: "out_of_dates" }, 409), /fuera de las fechas/],
    [() => { throw new Error("offline"); }, /No hubo respuesta/],
  ])("si falla, se queda el valor anterior y lo dice", async (patch, message) => {
    stub(patch as () => Response);
    wrap();
    await screen.findByRole("option", { name: "Mineola" });
    fireEvent.change(select(), { target: { value: "fh_2" } });
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(select()).toHaveValue("fh_1");
    expect(select()).toBeEnabled();
  });

  it("si la lista no carga, sigue mostrando el referido y deja reintentar", async () => {
    let fail = true;
    stub(undefined, () => (fail ? json({}, 500) : json({ homes: HOMES })));
    wrap();
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo cargar la lista de funerarias");
    expect(screen.getByText("Referido por Roslyn · Link web")).toBeInTheDocument();
    fail = false;
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    await screen.findByRole("option", { name: "Mineola" });
  });

  it.each([
    ["de evento", { ...ORDER, source: "event" }],
    ["a cuenta", { ...ORDER, houseAccountId: "ha_1" }],
    ["pagada a cuenta", { ...ORDER, paymentMethod: "house-account" }],
  ])("no aparece en una orden %s", (_name, order) => {
    const mock = stub();
    const { container } = wrap({ order: order as Order });
    expect(container).toBeEmptyDOMElement();
    expect(mock).not.toHaveBeenCalled();
  });

  it("sin funerarias asociadas ni referido no ocupa lugar", async () => {
    const mock = stub(undefined, () => json({ homes: [] }));
    const { container } = wrap({ referral: null });
    await waitFor(() => expect(mock).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    ["hay una sugerencia sin responder", { confirmedByShop: false, inStatement: false, suggestedHomeId: "fh_2", directorHomeId: null }],
    ["no se pudo leer el referido", null],
  ])("la lista dice «Sin responder» cuando %s, y se puede elegir «Nadie»", async (_name, unread) => {
    const mock = stub();
    wrap({ referral: null, state: unread });
    await screen.findByRole("option", { name: "Mineola" });
    expect(select()).toHaveDisplayValue("Sin responder");
    fireEvent.change(select(), { target: { value: "" } });
    await waitFor(() => expect(patches(mock)).toHaveLength(1));
    expect(bodyOf(patches(mock)[0])).toEqual({ homeId: null, via: "confirmed" });
  });

  it("un «No» guardado sigue diciendo «Nadie»", async () => {
    stub();
    wrap({ referral: null, state });
    await screen.findByRole("option", { name: "Mineola" });
    expect(select()).toHaveDisplayValue("Nadie");
    expect(screen.queryByRole("option", { name: "Sin responder" })).toBeNull();
  });

  describe("armado por el director", () => {
    const director = { ...referral, via: "director" as const };
    const open = { ...state, confirmedByShop: false, directorHomeId: "fh_1" };
    const pick = async (value: string) => {
      await screen.findByRole("option", { name: "Mineola" });
      fireEvent.change(select(), { target: { value } });
    };

    it("dice qué funeraria lo envió y no pide confirmar nada", async () => {
      stub();
      wrap({ referral: director, state: open });
      expect(screen.getByText("Roslyn armó este pedido en su portal y le envió el link a la familia. Lleva comisión.")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /Confirmar/ })).toBeNull();
      expect(screen.queryByText(/Referido por/)).toBeNull();
      await screen.findByRole("option", { name: "Mineola" });
      expect(select()).toHaveValue("fh_1");
    });

    it("si lo pagó la propia funeraria, la comisión sí espera a Maky", () => {
      stub();
      wrap({ referral: { ...director, buyerLooksLikeHome: true }, state: open });
      expect(screen.getByText(PAID)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Confirmar referido" })).toBeInTheDocument();
      expect(screen.queryByText(/Lleva comisión\.$/)).toBeNull();
    });

    it.each([["cancelada", { status: "canceled" }], ["reembolsada", { paymentStatus: "refunded" }]])(
      "%s no dice que lleva comisión, ni que se pierde al cambiarla", async (_name, over) => {
        stub();
        wrap({ order: { ...ORDER, ...over } as Order, referral: director, state: open });
        expect(screen.getByText("Roslyn armó este pedido en su portal y le envió el link a la familia.")).toBeInTheDocument();
        await pick("");
        expect(screen.getByRole("dialog")).not.toHaveTextContent("comisión");
      });

    it.each([["", null], ["fh_2", "fh_2"]])("cambiarlo a «%s» pregunta antes, y dice que pierde la comisión", async (value, homeId) => {
      const mock = stub();
      wrap({ referral: director, state: { ...open, confirmedByShop: true } });
      await pick(value);
      expect(patches(mock)).toHaveLength(0);
      expect(screen.getByRole("dialog")).toHaveTextContent("Roslyn pierde la comisión de este pedido.");
      const yes = screen.getByRole("button", { name: "Sí, cambiarlo" });
      act(() => { yes.click(); yes.click(); });
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(patches(mock).map(bodyOf)).toEqual([{ homeId, via: "confirmed" }]);
    });

    it("dejarlo no cambia nada", async () => {
      const mock = stub();
      wrap({ referral: director, state: open });
      await pick("");
      fireEvent.click(screen.getByRole("button", { name: "Dejarlo" }));
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(patches(mock)).toHaveLength(0);
      expect(select()).toHaveValue("fh_1");
    });

    it.each([["a nadie", null], ["a otra", { ...referral, homeId: "fh_2", homeName: "Mineola", via: "confirmed" as const }]])(
      "cambiado %s, la que lo armó se puede volver a poner aunque ya no esté activa, sin preguntar", async (_name, now) => {
        const mock = stub(() => json({ error: "out_of_dates" }, 409));
        wrap({ referral: now, state: { ...state, directorHomeId: "fh_old" } });
        await screen.findByRole("option", { name: "Vieja" });
        await pick("fh_old");
        await waitFor(() => expect(patches(mock).map(bodyOf)).toEqual([{ homeId: "fh_old", via: "confirmed" }]));
        expect(await screen.findByRole("alert")).toHaveTextContent("fuera de las fechas del convenio");
      });

    it("vuelta a poner, quitarla pregunta otra vez", async () => {
      const mock = stub();
      wrap({ referral: { ...referral, via: "confirmed" }, state: { ...state, directorHomeId: "fh_1" } });
      await pick("");
      expect(screen.getByRole("dialog")).toBeInTheDocument();
      expect(patches(mock)).toHaveLength(0);
    });
  });

  it("confirmado por la tienda, ya no pide confirmar la comisión", () => {
    stub();
    wrap({ referral: { ...referral, buyerLooksLikeHome: true } });
    expect(screen.queryByText(PAID)).toBeNull();
  });
});
