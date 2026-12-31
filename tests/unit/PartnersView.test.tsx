import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { act, render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import PartnersView from "@/components/admin/funeral-homes/PartnersView";
import { addDaysStr, shopDateStr } from "@/lib/tv-slots";
import type { Overview, PartnerRow } from "@/lib/funeral-partner-overview";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/components/admin/intake/AddressAutocomplete", () => ({
  default: ({ label, value, onChange, maxLength }: { label: string; value: string; onChange: (v: string) => void; maxLength?: number }) => (
    <label>{label}<input maxLength={maxLength} value={value} onChange={(e) => onChange(e.target.value)} /></label>
  ),
}));
vi.mock("@/components/admin/dashboard/OrderDetailDrawer", () => ({
  default: ({ orderId, onClose }: { orderId: string; onClose: () => void }) => (
    <div role="dialog" aria-label="orden">{orderId}<button onClick={onClose}>cerrar orden</button></div>
  ),
}));

const home: PartnerRow = {
  id: "fh_1", name: "Roslyn Funeral Home",
  address: { street1: "75 Mineola Ave", city: "Roslyn Heights", state: "NY", zip: "11577", country: "US" },
  status: "active", slug: "roslyn", startedOn: "2027-01-01", endedOn: null, w9Received: false, notes: null,
  monthSalesCents: 620_000, monthCommissionCents: 136_000, pendingCents: 0, dueCents: 45_050, waitingRequests: 0,
};
const EMPTY: Overview = { partners: [], candidates: [], possible: [], undelivered: [], toClose: [], toPay: [], unpaidSoon: [] };
const possible = {
  orderId: "o_maybe", orderNumber: 41, createdAt: "2027-01-30T15:00:00.000Z",
  recipientName: "Familia Pérez", homeId: "fh_1", homeName: "Roslyn Funeral Home",
};
const FULL: Overview = {
  ...EMPTY,
  partners: [home],
  possible: [possible],
  undelivered: [{ homeId: "fh_1", homeName: home.name, orderId: "o_late", orderNumber: 7, recipientName: null, method: "pickup", dueDate: "2027-01-28" }],
  toClose: [{ homeId: "fh_1", homeName: home.name, month: "2027-01" }],
  toPay: [{ homeId: "fh_1", homeName: home.name, statementId: "st_1", number: "FC-1001", totalCents: 45_050, dueDate: "2020-02-15" }],
};

type Handler = (url: string, init?: RequestInit) => Response | Promise<Response>;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
function stub(handler: Handler) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => handler(url, init));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
const calls = (mock: ReturnType<typeof stub>, method: string) => mock.mock.calls.filter(([, i]) => i?.method === method);
const bodyOf = (call: unknown[]) => JSON.parse((call[1] as RequestInit).body as string);

function wrap(initial: Overview) {
  return render(
    <NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>
      <PartnersView locale="es" initial={initial} />
    </NextIntlClientProvider>,
  );
}
const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => push.mockClear());
afterEach(() => vi.unstubAllGlobals());

describe("lista", () => {
  it("muestra ventas, comisión y por pagar, con enlace a la ficha", () => {
    wrap({ ...EMPTY, partners: [home] });
    const row = screen.getByRole("link", { name: home.name }).closest("tr")!;
    expect(within(row).getAllByText("$6,200.00").length).toBeGreaterThan(0);
    expect(within(row).getAllByText("$1,360.00").length).toBeGreaterThan(0);
    expect(within(row).getByText("$450.50")).toBeInTheDocument();
    expect(within(row).getAllByText("Activa").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: home.name })).toHaveAttribute("href", "/es/admin/funeral-homes/fh_1");
    expect(screen.getByText("Este mes: $6,200.00 en ventas y $1,360.00 de comisión.")).toBeInTheDocument();
  });

  it("vacía invita a crear la primera, sin avisos ni totales", () => {
    wrap(EMPTY);
    expect(screen.getByText(/Todavía no hay funerarias asociadas/)).toBeInTheDocument();
    expect(screen.queryAllByRole("heading", { level: 2 })).toHaveLength(0);
    expect(screen.queryByText(/Este mes/)).toBeNull();
  });
});

describe("pedidos sin pagar", () => {
  const soon = {
    homeId: "fh_1", homeName: home.name, requestId: "r1", soon: "today" as const, dueTime: "14:00",
    recipientName: "Rosa Ejemplo", payerName: "Pablo Ejemplo", totalCents: 27_150,
  };

  it("dice cuántos esperan pago en cada funeraria, y nada donde no hay", () => {
    wrap({ ...EMPTY, partners: [{ ...home, waitingRequests: 2 }, { ...home, id: "fh_2", name: "Otra", waitingRequests: 1 }, { ...home, id: "fh_3", name: "Tercera" }] });
    const row = (name: string) => screen.getByRole("link", { name }).closest("tr")!;
    expect(row(home.name)).toHaveTextContent("2 pedidos esperan pago");
    expect(row("Otra")).toHaveTextContent("1 pedido espera pago");
    expect(row("Tercera")).not.toHaveTextContent(/esperan? pago/);
  });

  it("los de hoy y mañana van primero que cualquier otro aviso", () => {
    wrap({ ...FULL, unpaidSoon: [soon, { ...soon, requestId: "r2", soon: "tomorrow", dueTime: "09:30" }] });
    expect(screen.getAllByRole("heading", { level: 2 })[0]).toHaveTextContent("Sin pagar, para hoy o mañana");
    const [today, tomorrow] = within(screen.getByRole("heading", { name: "Sin pagar, para hoy o mañana" }).closest("div")!.parentElement!).getAllByRole("listitem");
    expect(within(today).getByRole("link", { name: home.name })).toHaveAttribute("href", "/es/admin/funeral-homes/fh_1");
    expect(today).toHaveTextContent(/Hoy, 2:00\sp\.\s?m\./);
    expect(today).toHaveTextContent("En memoria de Rosa Ejemplo · Paga Pablo Ejemplo");
    expect(today).toHaveTextContent("$271.50");
    expect(today.querySelector("[data-tone]")).toHaveAttribute("data-tone", "urgent");
    expect(tomorrow).toHaveTextContent(/Mañana, 9:30\sa\.\s?m\./);
    expect(tomorrow.querySelector("[data-tone]")).toHaveAttribute("data-tone", "attention");
  });
});

describe("avisos", () => {
  it("solo muestra los que tienen algo", () => {
    wrap({ ...EMPTY, partners: [home], toClose: FULL.toClose });
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Meses por cerrar"]);
  });

  it("meses y reportes enlazan a la ficha, y el vencido es urgente", () => {
    wrap(FULL);
    expect(screen.getByRole("link", { name: /enero de 2027/ })).toHaveAttribute("href", "/es/admin/funeral-homes/fh_1");
    expect(screen.getByRole("link", { name: /FC-1001/ })).toHaveAttribute("href", "/es/admin/funeral-homes/fh_1");
    expect(screen.getByText("Vencido").closest("[data-tone]")).toHaveAttribute("data-tone", "urgent");
  });

  it("un pedido sin marcar entregado dice la clase de venta y abre la orden", () => {
    wrap(FULL);
    expect(screen.getByRole("heading", { name: "Pagados sin marcar entregados" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /#7 · Recogida/ }));
    expect(screen.getByRole("dialog", { name: "orden" })).toHaveTextContent("o_late");
  });

  it("el posible referido dice qué orden es y a qué funeraria", () => {
    wrap(FULL);
    expect(screen.getByText(/#41 · .*2027 · Para Familia Pérez/)).toBeInTheDocument();
    expect(screen.getByText(/¿La refirió Roslyn Funeral Home\? Va a 75 Mineola Ave, Roslyn Heights/)).toBeInTheDocument();
  });

  it.each([
    ["Sí", { homeId: "fh_1", via: "confirmed" }],
    ["No", { homeId: null }],
  ])("«%s» manda la respuesta, quita el aviso y refresca las cifras", async (name, body) => {
    const mock = stub((_, init) => init?.method === "PATCH"
      ? json({ referral: null })
      : json({ ...EMPTY, partners: [{ ...home, monthSalesCents: 700_000 }] }));
    wrap(FULL);
    fireEvent.click(screen.getByRole("button", { name }));
    await waitFor(() => expect(screen.queryByRole("button", { name })).toBeNull());
    const [patch] = calls(mock, "PATCH");
    expect(patch[0]).toBe("/api/admin/orders/o_maybe/referral");
    expect(bodyOf(patch)).toEqual(body);
    expect(await screen.findAllByText("$7,000.00")).not.toHaveLength(0);
  });

  it("un doble toque manda una sola petición", async () => {
    const mock = stub((_, init) => init?.method === "PATCH" ? json({ referral: null }) : json(EMPTY));
    wrap(FULL);
    const yes = screen.getByRole("button", { name: "Sí" });
    const no = screen.getByRole("button", { name: "No" });
    // One act: nothing is re-rendered between the taps, so only the lock can stop the second.
    act(() => { yes.click(); yes.click(); no.click(); });
    await waitFor(() => expect(screen.queryByRole("button", { name: "Sí" })).toBeNull());
    expect(calls(mock, "PATCH")).toHaveLength(1);
  });

  it.each([
    [() => json({ error: "out_of_dates" }, 409), /fuera de las fechas del convenio/],
    [() => json({ error: "algo_raro" }, 409), /No se pudo/],
    [() => json({ error: "unauthorized" }, 401), /sesión venció/],
    [() => { throw new Error("offline"); }, /No hubo respuesta/],
  ])("si falla, el aviso sigue y se dice", async (answer, message) => {
    stub(answer as Handler);
    wrap(FULL);
    fireEvent.click(screen.getByRole("button", { name: "Sí" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.queryByText(/algo_raro|out_of_dates/)).toBeNull();
    expect(screen.getByRole("button", { name: "Sí" })).toBeEnabled();
  });
});

describe("alta", () => {
  const SAVED = {
    id: "fh_new", name: "Nueva Funeraria", partnerStatus: "none",
    address: { street1: "1 Main St", city: "Albany", state: "NY", zip: "12207", country: "US" },
  };
  /** A tiny server: it saves what is posted, and answers each activation with the next of `patches`. */
  function server(patches: Array<() => Response>) {
    let homes: unknown[] = [];
    return stub((url, init) => {
      if (init?.method === "POST") {
        const b = JSON.parse(init.body as string);
        homes = [...homes, { ...SAVED, id: `fh_new${homes.length || ""}`, name: b.name, address: b.address }];
        return json({ homes, recent: [] }, 201);
      }
      if (init?.method === "DELETE") { homes = []; return json({ homes, recent: [] }); }
      if (init?.method === "PATCH") return patches.shift()!();
      if (url === "/api/admin/funeral-homes") return json({ homes, recent: [] });
      return json(EMPTY);
    });
  }
  function open(initial: Overview = EMPTY) {
    wrap(initial);
    fireEvent.click(screen.getByRole("button", { name: "Nueva funeraria" }));
  }
  function fill() {
    type("Nombre", "Nueva Funeraria");
    type("Dirección", "1 Main St");
    type("Ciudad", "Albany");
    type("Código postal", "12207");
  }
  const save = () => screen.getByRole("button", { name: "Guardar y activar" });

  it("prellena el link y las condiciones, y explica la cifra", () => {
    open();
    type("Nombre", "Funeraria Peña & Hijos");
    expect(screen.getByLabelText("Nombre del link")).toHaveValue("funeraria-pena-hijos");
    expect(screen.getByText(/\/f\/funeraria-pena-hijos/)).toBeInTheDocument();
    expect(screen.getByLabelText("Porcentaje base")).toHaveValue("20");
    expect(screen.getByLabelText("Porcentaje alto")).toHaveValue("30");
    expect(screen.getByLabelText("Días para pagar")).toHaveValue("15");
    expect(screen.getByText("Sin una cifra, todas las ventas del mes pagan 20%.")).toBeInTheDocument();
    type("Subir de porcentaje a partir de (opcional)", "5000");
    expect(screen.getByText("Cada mes, las ventas hasta $5,000.00 pagan 20% y lo que pase de ahí paga 30%.")).toBeInTheDocument();
    type("Nombre del link", "pena");
    type("Nombre", "Otro nombre");
    expect(screen.getByLabelText("Nombre del link")).toHaveValue("pena");
  });

  it("guarda, activa con link y condiciones, y abre la ficha", async () => {
    const mock = server([() => json({})]);
    open();
    fill();
    type("Teléfono", "516 555 0100");
    const button = save();
    act(() => { button.click(); button.click(); });
    await waitFor(() => expect(push).toHaveBeenCalledWith("/es/admin/funeral-homes/fh_new"));
    expect(calls(mock, "POST")).toHaveLength(1);
    expect(calls(mock, "PATCH")).toHaveLength(1);
    const [patch] = calls(mock, "PATCH");
    expect(patch[0]).toBe("/api/admin/funeral-homes/fh_new");
    expect(bodyOf(patch)).toEqual({
      status: "active", slug: "nueva-funeraria", phone: "516 555 0100", startedOn: shopDateStr(new Date()),
      terms: { basePct: 20, topPct: 30, thresholdCents: null, payDays: 15 },
    });
  });

  it("la fecha de inicio puede ser pasada, no futura", async () => {
    const mock = server([() => json({})]);
    open();
    fill();
    const today = shopDateStr(new Date());
    type("Fecha de inicio", addDaysStr(today, 1));
    expect(screen.getByText("La fecha de inicio no puede ser futura.")).toBeInTheDocument();
    expect(save()).toBeDisabled();
    type("Fecha de inicio", addDaysStr(today, -20));
    fireEvent.click(save());
    await waitFor(() => expect(calls(mock, "PATCH")).toHaveLength(1));
    expect(bodyOf(calls(mock, "PATCH")[0])).toMatchObject({ startedOn: addDaysStr(today, -20) });
  });

  it("fuera de zona lo explica, deja lo escrito y el reintento no la crea dos veces", async () => {
    const outside = () => json({ error: "zip_not_in_zone" }, 409);
    const mock = server([outside, outside]);
    open();
    fill();
    fireEvent.click(save());
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Se guardó, pero no quedó activada.");
    expect(alert).toHaveTextContent("Esta dirección está fuera de la zona de entrega. Agrega el código postal a la zona antes de activarla.");
    expect(screen.getByLabelText("Nombre")).toHaveValue("Nueva Funeraria");
    await waitFor(() => expect(save()).toBeEnabled());
    fireEvent.click(save());
    await waitFor(() => expect(calls(mock, "PATCH")).toHaveLength(2));
    expect(calls(mock, "POST")).toHaveLength(1);
  });

  it("si se corrige la dirección, reemplaza la que acababa de guardar", async () => {
    const mock = server([() => json({ error: "zip_not_in_zone" }, 409), () => json({})]);
    open();
    fill();
    fireEvent.click(save());
    await screen.findByRole("alert");
    type("Código postal", "11577");
    await waitFor(() => expect(save()).toBeEnabled());
    fireEvent.click(save());
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(bodyOf(calls(mock, "DELETE")[0])).toEqual({ id: "fh_new" });
    expect(calls(mock, "POST")).toHaveLength(2);
  });

  it("si la respuesta de guardar se perdió, el reintento usa la que ya quedó", async () => {
    const real = server([() => json({})]);
    const serve = real.getMockImplementation()!;
    let lost = true;
    const mock = stub(async (url, init) => {
      const res = await serve(url, init);
      if (init?.method === "POST" && lost) { lost = false; throw new Error("offline"); }
      return res;
    });
    open();
    fill();
    fireEvent.click(save());
    expect(await screen.findByRole("alert")).toHaveTextContent("No hubo respuesta");
    await waitFor(() => expect(save()).toBeEnabled());
    fireEvent.click(save());
    await waitFor(() => expect(push).toHaveBeenCalledWith("/es/admin/funeral-homes/fh_new"));
    expect(calls(mock, "POST")).toHaveLength(1);
  });

  it("activa una ya guardada sin crear otra", async () => {
    const mock = server([() => json({})]);
    open({ ...EMPTY, candidates: [{ id: "fh_old", name: "Guardada Vieja", city: "Mineola" }] });
    type("Funeraria", "fh_old");
    expect(screen.queryByLabelText("Ciudad")).toBeNull();
    expect(screen.getByLabelText("Nombre del link")).toHaveValue("guardada-vieja");
    fireEvent.click(save());
    await waitFor(() => expect(push).toHaveBeenCalledWith("/es/admin/funeral-homes/fh_old"));
    expect(calls(mock, "POST")).toHaveLength(0);
    expect(bodyOf(calls(mock, "PATCH")[0])).not.toHaveProperty("phone");
  });

  it("sin teléfono escrito no manda ninguno, para no borrar el guardado", async () => {
    const mock = server([() => json({})]);
    open();
    fill();
    type("Teléfono", "  ");
    fireEvent.click(save());
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(bodyOf(calls(mock, "PATCH")[0])).not.toHaveProperty("phone");
  });

  it("si la activación perdida sí quedó, dice que ya es asociada y refresca la lista", async () => {
    const real = server([() => { throw new Error("offline"); }]);
    const serve = real.getMockImplementation()!;
    const mock = stub(async (url, init) => init?.method === "DELETE"
      ? json({ error: "has_partnership" }, 409)
      : serve(url, init));
    open();
    fill();
    fireEvent.click(save());
    expect(await screen.findByRole("alert")).toHaveTextContent("No hubo respuesta");
    type("Código postal", "11577");
    await waitFor(() => expect(save()).toBeEnabled());
    fireEvent.click(save());
    await waitFor(() => expect(screen.getByRole("alert"))
      .toHaveTextContent("Esta funeraria ya quedó como asociada. Búscala en la lista."));
    expect(screen.getByRole("alert")).not.toHaveTextContent("Se guardó");
    expect(mock.mock.calls.some(([url]) => url === "/api/admin/funeral-homes/overview")).toBe(true);
    expect(calls(mock, "POST")).toHaveLength(1);
  });

  it("un fallo sin explicación al activar no dice que no se pudo guardar", async () => {
    server([() => json({}, 500)]);
    open();
    fill();
    fireEvent.click(save());
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Se guardó, pero no quedó activada. Intenta de nuevo.");
    expect(alert).not.toHaveTextContent("No se pudo guardar");
  });

  it("limita el largo y dice qué falta para activar", () => {
    open();
    expect(screen.getByLabelText("Nombre")).toHaveAttribute("maxlength", "80");
    expect(screen.getByLabelText("Teléfono")).toHaveAttribute("maxlength", "20");
    expect(screen.getByLabelText("Dirección")).toHaveAttribute("maxlength", "120");
    expect(screen.getByText("Falta completar: Nombre, Dirección, Ciudad, Código postal, Nombre del link.")).toBeInTheDocument();
    fill();
    expect(screen.queryByText(/Falta completar/)).toBeNull();
    expect(save()).toBeEnabled();
  });

  it.each([
    ["slug_invalid", /solo puede llevar letras/],
    ["slug_taken", /Otra funeraria ya usa ese nombre de link/],
    ["slug_locked", /ya no se puede cambiar/],
    ["terms_invalid", /Revisa los porcentajes/],
    ["phone_invalid", /10 dígitos/],
    ["has_partnership", /ya es asociada o tiene historial/],
    ["partner_not_found", /ya no existe/],
    ["status_invalid", /Alguien más ya cambió/],
    ["invalid_body", /No se pudo guardar/],
    ["cualquier_cosa", /No se pudo guardar/],
  ])("el código %s se explica", async (code, message) => {
    server([() => json({ error: code }, 409)]);
    open({ ...EMPTY, candidates: [{ id: "fh_old", name: "Guardada Vieja", city: "Mineola" }] });
    type("Funeraria", "fh_old");
    fireEvent.click(save());
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(message);
    expect(alert).not.toHaveTextContent(code);
  });

  it("no deja enviar condiciones imposibles y lo dice", () => {
    open();
    fill();
    type("Porcentaje alto", "10");
    expect(screen.getByRole("alert")).toHaveTextContent(/Revisa los porcentajes/);
    expect(save()).toBeDisabled();
    type("Porcentaje alto", "31");
    expect(save()).toBeDisabled();
    type("Porcentaje alto", "30");
    expect(save()).toBeEnabled();
  });
});
