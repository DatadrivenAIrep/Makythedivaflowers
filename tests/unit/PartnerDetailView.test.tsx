import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { act, render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import PartnerDetailView from "@/components/admin/funeral-homes/PartnerDetailView";
import type { PanelRequest, PartnerDetail } from "@/lib/funeral-partner-overview";
import type { CommissionStatement } from "@/lib/commission-statements";
import type { MonthLine, MonthView, ReferredOrder } from "@/lib/commission-ledger";

vi.mock("@/components/admin/dashboard/OrderDetailDrawer", () => ({
  default: ({ orderId, onChanged }: { orderId: string; onChanged: () => void }) => (
    <div role="dialog" aria-label="orden">{orderId}<button type="button" onClick={onChanged}>releer</button></div>
  ),
}));

vi.mock("@/components/admin/intake/AddressAutocomplete", () => ({
  default: ({ label, value, onChange, maxLength }: { label: string; value: string; onChange: (v: string) => void; maxLength?: number }) => (
    <label>{label}<input maxLength={maxLength} value={value} onChange={(e) => onChange(e.target.value)} /></label>
  ),
}));

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const TERMS = { basePct: 20, topPct: 30, thresholdCents: null, payDays: 15 };
const order = (over: Partial<ReferredOrder> = {}): ReferredOrder => ({
  orderId: "o1", orderNumber: 12, createdAt: "2027-01-10T15:00:00.000Z", via: "web",
  title: { en: "Standing spray", es: "Corona" }, method: "delivery", recipientName: "Familia Pérez",
  dueDate: "2027-01-12", state: "confirmed", baseCents: 100_000, delivered: true,
  confirmedAt: "2027-01-12T15:00:00.000Z", hasBalance: false, paidNotDelivered: false, ...over,
});
const line = (over: Partial<MonthLine> = {}): MonthLine => ({ ...order(), commissionCents: 20_000, late: false, ...over });
const month = (m: string, over: Partial<MonthView> = {}): MonthView => ({
  month: m, terms: TERMS, lines: [], adjustments: [], salesCents: 0, commissionCents: 0, adjustmentsCents: 0, totalCents: 0, ...over,
});
const JAN = month("2027-01", { lines: [line()], salesCents: 100_000, commissionCents: 20_000, totalCents: 20_000 });
const FEB = month("2027-02", { lines: [line({ orderId: "o2", orderNumber: 13 })], salesCents: 100_000, commissionCents: 20_000, totalCents: 20_000 });
const statement = (over: Partial<CommissionStatement> = {}): CommissionStatement => ({
  id: "st_1", number: "FC-1001", homeId: "fh_1", month: "2026-12", terms: TERMS, lines: [], adjustments: [],
  salesCents: 225_000, commissionCents: 45_000, adjustmentsCents: 0, totalCents: 45_000, dueDate: "2027-01-15",
  status: "open", paidOn: null, paidMethod: null, paidReference: null, createdAt: "2027-01-02T15:00:00.000Z", ...over,
});
const detail = (over: Partial<PartnerDetail> = {}): PartnerDetail => ({
  partner: {
    id: "fh_1", name: "Roslyn Funeral Home",
    address: { street1: "75 Mineola Ave", city: "Roslyn Heights", state: "NY", zip: "11577", country: "US" },
    status: "active", slug: "roslyn", startedOn: "2026-12-01", endedOn: null, w9Received: false, notes: null,
  },
  terms: TERMS, nextTerms: null,
  links: {
    url: "https://x.test/f/roslyn", qrUrl: "https://x.test/f/roslyn/qr",
    snippetEn: '<a href="https://x.test/f/roslyn">Send flowers</a>', snippetEs: '<a href="https://x.test/f/roslyn">Enviar flores</a>',
  },
  months: [month("2027-03")], pending: [], statements: [], corrections: [],
  termsApplyFrom: "2027-04", paidThisYearCents: 0, buyerIsHome: [], people: [],
  portalUrl: "https://x.test/en/partners", portalOpen: true, notices: [], noticeTexts: {},
  optedOut: [], smsOff: false, textsFrom: "+15165550188", requests: [], ...over,
});

type Handler = (url: string, init?: RequestInit) => Response | Promise<Response>;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
function stub(handler: Handler) {
  const mock = vi.fn(async (url: string, init?: RequestInit) => handler(url, init));
  vi.stubGlobal("fetch", mock);
  return mock;
}
const writes = (mock: ReturnType<typeof stub>) => mock.mock.calls.filter(([, i]) => i?.method);
const bodyOf = (call: unknown[]) => JSON.parse((call[1] as RequestInit).body as string);
const wrap = (initial: PartnerDetail) => render(
  <NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>
    <PartnerDetailView locale="es" initial={initial} />
  </NextIntlClientProvider>,
);
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const dialog = () => screen.getByRole("dialog");
/** The window on top, when the mocked order panel is open behind it. */
const dialog_ = () => screen.getAllByRole("dialog").find((d) => d.getAttribute("aria-label") !== "orden")!;
const press = (name: string | RegExp) => fireEvent.click(within(dialog()).getByRole("button", { name }));
/** Two taps before anything is re-rendered: only a synchronous lock stops the second. */
const doubleTap = (name: string | RegExp) => {
  const button = within(dialog()).getByRole("button", { name }) as HTMLButtonElement;
  act(() => { button.click(); button.click(); });
};
const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-03-10T15:00:00.000Z") }));
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("cerrar un mes", () => {
  const initial = detail({ months: [JAN, FEB, month("2027-03")] });

  it("pide confirmación con el total y manda el mes y ese total una sola vez", async () => {
    const mock = stub(() => json(detail({ statements: [statement({ month: "2027-01", totalCents: 20_000 })] }), 201));
    wrap(initial);
    click("Cerrar enero de 2027");
    expect(writes(mock)).toHaveLength(0);
    expect(dialog()).toHaveTextContent("Roslyn Funeral Home");
    expect(dialog()).toHaveTextContent("enero de 2027");
    expect(dialog()).toHaveTextContent("$200.00");
    expect(dialog()).toHaveTextContent("15 feb 2027");
    doubleTap("Cerrar enero de 2027");
    expect(await screen.findByText("FC-1001")).toBeInTheDocument();
    expect(writes(mock)).toHaveLength(1);
    expect(writes(mock)[0][0]).toBe("/api/admin/funeral-homes/fh_1/months");
    expect(bodyOf(writes(mock)[0])).toEqual({ month: "2027-01", expectedTotalCents: 20_000 });
    expect(screen.getByText("Se cerró enero de 2027. Total: $200.00.")).toBeInTheDocument();
  });

  it("month_changed recarga, avisa y muestra el total nuevo", async () => {
    stub((_, init) => init?.method
      ? json({ error: "month_changed" }, 409)
      : json(detail({ months: [{ ...JAN, totalCents: 25_000 }, month("2027-03")] })));
    wrap(initial);
    click("Cerrar enero de 2027");
    press("Cerrar enero de 2027");
    expect(await screen.findByRole("alert")).toHaveTextContent("El mes cambió");
    expect(screen.getByRole("alert")).toHaveTextContent("Revisa el nuevo total");
    click("Cerrar enero de 2027");
    expect(dialog()).toHaveTextContent("$250.00");
  });

  it("solo deja cerrar el más viejo y dice cuál falta", () => {
    wrap(initial);
    expect(screen.getByRole("button", { name: "Cerrar febrero de 2027" })).toBeDisabled();
    expect(screen.getByText("Cierra primero enero de 2027.")).toBeInTheDocument();
  });

  it("already_closed recarga y lo explica", async () => {
    const mock = stub((_, init) => init?.method
      ? json({ error: "already_closed" }, 409)
      : json(detail({ statements: [statement({ month: "2027-01" })] })));
    wrap(initial);
    click("Cerrar enero de 2027");
    press("Cerrar enero de 2027");
    expect(await screen.findByRole("alert")).toHaveTextContent("Ese mes ya estaba cerrado");
    expect(await screen.findByText("FC-1001")).toBeInTheDocument();
    expect(screen.queryByText(/already_closed/)).toBeNull();
    expect(mock.mock.calls.some(([u, i]) => u === "/api/admin/funeral-homes/fh_1" && !i?.method)).toBe(true);
  });

  it("un total negativo se explica como saldo que pasa al mes siguiente", () => {
    wrap(detail({
      months: [month("2027-01", {
        adjustments: [{ id: "a1", amountCents: -5_000, reason: "Devolución", kind: "manual", createdAt: "2027-01-05T15:00:00.000Z" }],
        adjustmentsCents: -5_000, totalCents: -5_000,
      }), month("2027-03")],
    }));
    click("Cerrar enero de 2027");
    expect(dialog()).toHaveTextContent("−$50.00");
    expect(dialog()).toHaveTextContent("pasa al mes siguiente");
  });
});

describe("correcciones", () => {
  const correction = {
    statementId: "st_1", number: "FC-1001", month: "2026-12", diffCents: -30_000,
    orders: [{ orderId: "o9", orderNumber: 9, wasCents: 150_000, nowCents: 0 }],
  };
  const initial = detail({ corrections: [correction], statements: [statement()] });

  it("muestra la diferencia y los pedidos, y manda lo que se vio", async () => {
    const mock = stub(() => json(detail()));
    wrap(initial);
    expect(screen.getByText(/−\$300\.00/)).toBeInTheDocument();
    expect(screen.getByText("#9: $1,500.00 → $0.00")).toBeInTheDocument();
    expect(screen.getByText(/como ajuste en el próximo reporte/)).toBeInTheDocument();
    expect(screen.getByText(/no se cobra ni se paga/)).toBeInTheDocument();
    click("Aceptar");
    expect(dialog()).toHaveTextContent("FC-1001");
    expect(dialog()).toHaveTextContent("−$300.00");
    expect(dialog()).toHaveTextContent("diciembre de 2026");
    doubleTap("Aceptar");
    await waitFor(() => expect(screen.queryByRole("button", { name: "Aceptar" })).toBeNull());
    expect(writes(mock)).toHaveLength(1);
    expect(writes(mock)[0][0]).toBe("/api/admin/funeral-homes/fh_1/corrections");
    expect(bodyOf(writes(mock)[0])).toEqual({
      statementId: "st_1", action: "accept", expectedDiffCents: -30_000, orders: [{ orderId: "o9", nowCents: 0 }],
    });
  });

  it("correction_changed recarga y pide mirar otra vez", async () => {
    const newer = { ...correction, diffCents: -10_000 };
    stub((_, init) => init?.method
      ? json({ error: "correction_changed" }, 409)
      : json(detail({ corrections: [newer], statements: [statement()] })));
    wrap(initial);
    click("Descartar");
    press("Descartar");
    expect(await screen.findByRole("alert")).toHaveTextContent("Mira otra vez");
    expect(await screen.findByText(/−\$100\.00/)).toBeInTheDocument();
  });
});

describe("reportes", () => {
  it("paga con fecha de hoy, método y referencia", async () => {
    const mock = stub(() => json(detail({
      statements: [statement({ status: "paid", paidOn: "2027-03-10", paidMethod: "zelle", paidReference: "Z-55" })],
    })));
    wrap(detail({ statements: [statement()] }));
    click("Marcar pagado FC-1001");
    expect(screen.getByLabelText("Fecha del pago")).toHaveValue("2027-03-10");
    expect(dialog()).toHaveTextContent("Roslyn Funeral Home");
    expect(dialog()).toHaveTextContent("FC-1001");
    expect(dialog()).toHaveTextContent("diciembre de 2026");
    fireEvent.click(within(dialog()).getByRole("button", { name: "Zelle" }));
    type("Referencia (opcional)", "Z-55");
    doubleTap("Marcar pagado $450.00");
    expect(await screen.findByText(/Pagado el 10 mar 2027 · Zelle · Z-55/)).toBeInTheDocument();
    expect(writes(mock)).toHaveLength(1);
    expect(writes(mock)[0][0]).toBe("/api/admin/funeral-homes/statements/st_1");
    expect(bodyOf(writes(mock)[0])).toEqual({ action: "pay", paidOn: "2027-03-10", method: "zelle", reference: "Z-55" });
  });

  it("abre el documento en otra pestaña, en inglés o en español", () => {
    wrap(detail({ statements: [statement()] }));
    const en = screen.getByRole("link", { name: /Ver o imprimir FC-1001 en inglés/ });
    expect(en).toHaveAttribute("href", "/api/admin/funeral-homes/statements/st_1/document?locale=en");
    expect(en).toHaveAttribute("target", "_blank");
    expect(screen.getByRole("link", { name: /FC-1001 en español/ }))
      .toHaveAttribute("href", "/api/admin/funeral-homes/statements/st_1/document?locale=es");
  });

  it("anular pide confirmación antes de mandarlo", async () => {
    const mock = stub(() => json(detail()));
    wrap(detail({ statements: [statement()] }));
    click("Anular FC-1001");
    expect(writes(mock)).toHaveLength(0);
    press("Anular FC-1001");
    await waitFor(() => expect(writes(mock)).toHaveLength(1));
    expect(bodyOf(writes(mock)[0])).toEqual({ action: "void" });
  });

  it("pagado: deshacer el pago con confirmación; los anteriores no se anulan", async () => {
    const mock = stub(() => json(detail({ statements: [statement()] })));
    wrap(detail({
      statements: [
        statement({ status: "paid", paidOn: "2027-01-10", paidMethod: "check" }),
        statement({ id: "st_0", number: "FC-1000", month: "2026-11" }),
      ],
    }));
    expect(screen.queryByRole("button", { name: /^Anular/ })).toBeNull();
    expect(screen.getByText(/primero deshaz el pago/)).toBeInTheDocument();
    expect(screen.getByText(/Solo se puede anular el reporte más reciente/)).toBeInTheDocument();
    click("Deshacer pago FC-1001");
    expect(dialog()).toHaveTextContent("diciembre de 2026");
    press("Deshacer pago FC-1001");
    await waitFor(() => expect(writes(mock)).toHaveLength(1));
    expect(bodyOf(writes(mock)[0])).toEqual({ action: "unpay" });
  });

  it("sin respuesta y sin recarga, pide recargar y bloquea todo hasta lograrlo", async () => {
    let offline = true;
    stub(() => {
      if (offline) throw new Error("offline");
      return json(detail({ statements: [statement()] }));
    });
    wrap(detail({ statements: [statement()] }));
    click("Anular FC-1001");
    press("Anular FC-1001");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Vuelve a cargar antes de repetirlo");
    expect(screen.queryByText(/Revisa abajo/)).toBeNull();
    expect(screen.getByText("FC-1001")).toBeInTheDocument();
    const writeButtons = () => [
      "Anular FC-1001", "Marcar pagado FC-1001", "Agregar ajuste", "Cambiar condiciones", "Pausar", "Terminar convenio",
    ].map((name) => screen.getByRole("button", { name }));
    for (const button of writeButtons()) expect(button).toBeDisabled();
    offline = false;
    fireEvent.click(within(alert).getByRole("button", { name: "Reintentar" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Anular FC-1001" })).toBeEnabled());
    for (const button of writeButtons()) expect(button).toBeEnabled();
    expect(screen.getByRole("alert")).toHaveTextContent("Revisa abajo");
  });
});

describe("dónde sale el resultado", () => {
  const card = (name: RegExp) => within(screen.getByRole("region", { name }));

  it("lo que pasa al cerrar un mes anterior sale en su tarjeta", async () => {
    stub((_, init) => init?.method
      ? json({ error: "month_changed" }, 409)
      : json(detail({ months: [JAN, month("2027-03")] })));
    wrap(detail({ months: [JAN, month("2027-03")] }));
    click("Cerrar enero de 2027");
    press("Cerrar enero de 2027");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(card(/enero de 2027/).getByRole("alert")).toHaveTextContent("El mes cambió");
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });

  it("quitar un ajuste de un mes anterior responde en ese mes", async () => {
    const old = month("2027-01", {
      adjustments: [{ id: "a1", amountCents: 5_000, reason: "Bono", kind: "manual", createdAt: "2027-01-05T15:00:00.000Z" }],
      adjustmentsCents: 5_000, totalCents: 5_000,
    });
    stub((_, init) => init?.method ? json({ error: "adjustment_locked" }, 409) : json(detail({ months: [old, month("2027-03")] })));
    wrap(detail({ months: [old, month("2027-03")] }));
    click("Quitar Bono");
    press("Quitar ajuste");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(card(/enero de 2027/).getByRole("alert")).toBeInTheDocument();
    expect(card(/marzo de 2027/).queryByRole("alert")).toBeNull();
  });

  it("un mes cerrado ya no tiene tarjeta: el resultado sale arriba, no en el mes en curso", async () => {
    stub(() => json(detail({ statements: [statement({ month: "2027-01", totalCents: 20_000 })] }), 201));
    wrap(detail({ months: [JAN, month("2027-03")] }));
    click("Cerrar enero de 2027");
    press("Cerrar enero de 2027");
    expect(await screen.findByText("Se cerró enero de 2027. Total: $200.00.")).toBeInTheDocument();
    expect(card(/marzo de 2027/).queryByText(/Se cerró/)).toBeNull();
  });

  it("si cambió el mes y la tarjeta pulsada ya no está, el aviso y «Reintentar» siguen a la vista", async () => {
    stub(() => { throw new Error("offline"); });
    wrap(detail());
    click("Agregar ajuste");
    vi.setSystemTime(new Date("2027-04-01T15:00:00.000Z"));
    type("Monto", "10");
    type("Motivo", "Bono");
    press("Sumar $10.00");
    await waitFor(() => expect(dialog()).toHaveTextContent("Vuelve a cargar antes de repetirlo"));
    press("Cancelar");
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Vuelve a cargar antes de repetirlo");
    expect(within(alert).getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
  });
});

describe("con datos viejos, las ventanas no mandan nada", () => {
  it("la confirmación se bloquea, y al volver a cargar se cierra", async () => {
    const open = "Anular FC-1001", submit = open;
    let offline = true;
    const mock = stub(() => {
      if (offline) throw new Error("offline");
      return json(detail({ months: [JAN, month("2027-03")], statements: [statement()] }));
    });
    wrap(detail({ months: [JAN, month("2027-03")], statements: [statement()] }));
    click(/#12/);
    click(open);
    fireEvent.click(screen.getByRole("button", { name: "releer", hidden: true }));
    await waitFor(() => expect(within(dialog_()).getByRole("button", { name: submit })).toBeDisabled());
    fireEvent.click(within(dialog_()).getByRole("button", { name: submit }));
    expect(writes(mock)).toHaveLength(0);
    offline = false;
    fireEvent.click(within(dialog_()).getByRole("button", { name: "Reintentar" }));
    // What the window says was built from the old figures: it closes instead of enabling.
    await waitFor(() => expect(screen.getAllByRole("dialog")).toHaveLength(1));
    expect(screen.getByRole("dialog")).toHaveAttribute("aria-label", "orden");
    expect(writes(mock)).toHaveLength(0);
  });

  it("si «Reintentar» tampoco carga, la ventana sigue abierta", async () => {
    const mock = stub(() => { throw new Error("offline"); });
    wrap(detail({ months: [JAN, month("2027-03")], statements: [statement()] }));
    click(/#12/);
    click("Anular FC-1001");
    fireEvent.click(screen.getByRole("button", { name: "releer", hidden: true }));
    fireEvent.click(await within(dialog_()).findByRole("button", { name: "Reintentar" }));
    await waitFor(() => expect(mock.mock.calls.length).toBe(2));
    expect(within(dialog_()).getByRole("button", { name: "Anular FC-1001" })).toBeDisabled();
  });
});

describe("reintentar un pago", () => {
  function fill() {
    click("Marcar pagado FC-1001");
    type("Fecha del pago", "2027-03-05");
    fireEvent.click(within(dialog()).getByRole("button", { name: "Zelle" }));
    type("Referencia (opcional)", "Z-55");
  }
  const send = () => within(dialog()).getByRole("button", { name: "Marcar pagado $450.00" });
  const kept = () => {
    expect(screen.getByLabelText("Fecha del pago")).toHaveValue("2027-03-05");
    expect(within(dialog()).getByRole("button", { name: "Zelle" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("Referencia (opcional)")).toHaveValue("Z-55");
  };

  it("sin respuesta ni recarga queda bloqueado; al recargar el mismo reporte sigue lo escrito y se puede enviar", async () => {
    let offline = true;
    const mock = stub((_, init) => {
      if (offline) throw new Error("offline");
      return json(detail({ statements: [init?.method ? statement({ status: "paid", paidOn: "2027-03-05", paidMethod: "zelle", paidReference: "Z-55" }) : statement()] }));
    });
    wrap(detail({ statements: [statement()] }));
    fill();
    fireEvent.click(send());
    fireEvent.click(await within(dialog()).findByRole("button", { name: "Reintentar" }));
    await waitFor(() => expect(mock.mock.calls.length).toBe(3));
    kept();
    expect(send()).toBeDisabled();
    offline = false;
    fireEvent.click(within(dialog()).getByRole("button", { name: "Reintentar" }));
    await waitFor(() => expect(send()).toBeEnabled());
    kept();
    expect(within(dialog()).getByRole("alert")).toHaveTextContent("sigue por pagar");
    fireEvent.click(send());
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(bodyOf(writes(mock)[1])).toEqual({ action: "pay", paidOn: "2027-03-05", method: "zelle", reference: "Z-55" });
  });

  it("si el servidor lo rechaza y el reporte sigue igual, el motivo sale en la ventana y lo escrito queda", async () => {
    stub((_, init) => init?.method ? json({ error: "paid_invalid" }, 409) : json(detail({ statements: [statement()] })));
    wrap(detail({ statements: [statement()] }));
    fill();
    fireEvent.click(send());
    expect(await within(dialog()).findByRole("alert")).toHaveTextContent("Revisa la fecha y la referencia del pago.");
    kept();
    expect(send()).toBeEnabled();
  });

  it.each([
    ["ya está pagado", [statement({ status: "paid", paidOn: "2027-03-05", paidMethod: "zelle" })]],
    ["tiene otro total", [statement({ totalCents: 50_000 })]],
    ["ya no está", []],
  ])("si al recargar %s, se cierra y dice por qué", async (_, statements) => {
    stub((_url, init) => { if (init?.method) throw new Error("offline"); return json(detail({ statements })); });
    wrap(detail({ statements: [statement()] }));
    fill();
    fireEvent.click(send());
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByRole("alert")).toHaveTextContent("El reporte FC-1001 cambió");
  });
});

describe("fecha del pago", () => {
  it.each([
    ["2027-03-11", /no puede ser futura/],
    ["2026-11-30", /anterior al mes que se paga/],
  ])("no deja marcar pagado con %s y dice por qué", (day, message) => {
    const mock = stub(() => json(detail()));
    wrap(detail({ statements: [statement()] }));
    click("Marcar pagado FC-1001");
    type("Fecha del pago", day);
    expect(dialog()).toHaveTextContent(message);
    expect(within(dialog()).getByRole("button", { name: "Marcar pagado $450.00" })).toBeDisabled();
    fireEvent.submit(screen.getByLabelText("Fecha del pago").closest("form")!);
    expect(writes(mock)).toHaveLength(0);
  });

  it.each(["2026-12-01", "2027-03-10"])("acepta %s", (day) => {
    stub(() => json(detail()));
    wrap(detail({ statements: [statement()] }));
    click("Marcar pagado FC-1001");
    type("Fecha del pago", day);
    expect(within(dialog()).getByRole("button", { name: "Marcar pagado $450.00" })).toBeEnabled();
  });
});

describe("el comprador es la funeraria", () => {
  const WARN = /El teléfono del comprador es el de la funeraria o de su personal/;
  it("lo avisa en la línea del mes, antes de cerrarlo, y en los pendientes", () => {
    wrap(detail({
      months: [month("2027-01", { lines: [line(), line({ orderId: "o2", orderNumber: 13 })] }), month("2027-03")],
      pending: [order({ orderId: "o3", orderNumber: 14, state: "pending" })],
      buyerIsHome: ["o2", "o3"],
    }));
    const row = (name: RegExp) => screen.getByRole("button", { name }).closest("li")!;
    expect(row(/#12/)).not.toHaveTextContent(WARN);
    expect(row(/#13/)).toHaveTextContent(WARN);
    expect(row(/#14/)).toHaveTextContent(WARN);
  });
});

describe("mes en curso", () => {
  it("el pendiente lleva «~» y explica por qué puede cambiar", () => {
    wrap(detail({ pending: [order({ state: "pending", delivered: false, confirmedAt: null, recipientName: null })] }));
    expect(screen.getByText("~$200.00")).toBeInTheDocument();
    expect(screen.getByText(/pagados y entregados/)).toBeInTheDocument();
    expect(screen.getByText(/Entrega/, { selector: "button" })).toBeInTheDocument();
  });

  it("un ajuste para restar manda el monto negativo una sola vez", async () => {
    const mock = stub(() => json(detail()));
    wrap(detail());
    click("Agregar ajuste");
    fireEvent.click(within(dialog()).getByRole("button", { name: "Restar" }));
    type("Monto", "12,50");
    type("Motivo", "ab");
    expect(within(dialog()).getByRole("button", { name: /Restar \$12\.50/ })).toBeDisabled();
    type("Motivo", "Flores dañadas");
    expect(dialog()).toHaveTextContent("Roslyn Funeral Home");
    expect(dialog()).toHaveTextContent("marzo de 2027");
    doubleTap(/Restar \$12\.50/);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(writes(mock)).toHaveLength(1);
    expect(bodyOf(writes(mock)[0])).toEqual({ id: expect.stringMatching(UUID), amountCents: -1250, reason: "Flores dañadas" });
  });

  it("sin respuesta el formulario se queda, bloqueado hasta recargar, y repite con el mismo id", async () => {
    let offline = true;
    const mock = stub(() => {
      if (offline) throw new Error("offline");
      return json(detail());
    });
    wrap(detail());
    const fill = () => {
      click("Agregar ajuste");
      type("Monto", "10");
      type("Motivo", "Bono");
    };
    fill();
    press("Sumar $10.00");
    await waitFor(() => expect(dialog()).toHaveTextContent("Vuelve a cargar antes de repetirlo"));
    expect(within(dialog()).getByRole("button", { name: "Sumar $10.00" })).toBeDisabled();
    expect(screen.getByLabelText("Motivo")).toHaveValue("Bono");
    offline = false;
    press("Reintentar");
    await waitFor(() => expect(within(dialog()).getByRole("button", { name: "Sumar $10.00" })).toBeEnabled());
    expect(dialog()).toHaveTextContent("no se sumará dos veces");
    press("Sumar $10.00");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fill();
    press("Sumar $10.00");
    await waitFor(() => expect(writes(mock)).toHaveLength(3));
    const ids = writes(mock).map((w) => bodyOf(w).id);
    expect(ids[1]).toBe(ids[0]);
    expect(ids[2]).not.toBe(ids[0]);
  });

  it("quita un ajuste abierto, con confirmación; los del sistema no", async () => {
    const mock = stub(() => json(detail()));
    wrap(detail({
      months: [month("2027-03", {
        adjustments: [
          { id: "a1", amountCents: 5_000, reason: "Bono", kind: "manual", createdAt: "2027-03-05T15:00:00.000Z" },
          { id: "a2", amountCents: -1_000, reason: "Saldo de FC-1001", kind: "carry", createdAt: "2027-03-05T15:00:00.000Z" },
        ],
      })],
    }));
    expect(screen.getAllByRole("button", { name: /^Quitar/ })).toHaveLength(1);
    click("Quitar Bono");
    press("Quitar ajuste");
    await waitFor(() => expect(writes(mock)).toHaveLength(1));
    expect(writes(mock)[0]).toEqual(["/api/admin/funeral-homes/fh_1/adjustments/a1", expect.objectContaining({ method: "DELETE" })]);
  });
});

describe("datos de la funeraria", () => {
  const base = detail();
  const withPhone = detail({ partner: { ...base.partner, phone: "5165550300", address: { ...base.partner.address, street2: "Suite 2" } } });
  const card = () => within(screen.getByRole("region", { name: "Datos de la funeraria" }));

  it("muestra lo guardado, y corregir el teléfono manda solo el teléfono, una vez", async () => {
    const fixed = detail({ partner: { ...withPhone.partner, phone: "5165550311" } });
    const mock = stub(() => json(fixed));
    wrap(withPhone);
    expect(card().getByText("(516) 555-0300")).toBeInTheDocument();
    click("Cambiar datos");
    expect(screen.getByRole("button", { name: "Guardar datos" })).toBeDisabled();
    type("Teléfono", "516 555 0311");
    const save = screen.getByRole("button", { name: "Guardar datos" }) as HTMLButtonElement;
    act(() => { save.click(); save.click(); });
    expect(await card().findByText("Datos guardados.")).toBeInTheDocument();
    expect(writes(mock)).toHaveLength(1);
    expect(writes(mock)[0][0]).toBe("/api/admin/funeral-homes/fh_1");
    expect(bodyOf(writes(mock)[0])).toEqual({ phone: "516 555 0311" });
    expect(card().getByText("(516) 555-0311")).toBeInTheDocument();
    expect(screen.queryByLabelText("Teléfono")).toBeNull();
  });

  it("nombre y dirección van completos, con la suite que ya tenía", async () => {
    const mock = stub(() => json(withPhone));
    wrap(withPhone);
    click("Cambiar datos");
    type("Nombre", " Roslyn Chapel ");
    type("Dirección", "80 Mineola Ave");
    click("Guardar datos");
    await waitFor(() => expect(writes(mock)).toHaveLength(1));
    expect(bodyOf(writes(mock)[0])).toEqual({
      name: "Roslyn Chapel",
      address: { street1: "80 Mineola Ave", street2: "Suite 2", city: "Roslyn Heights", state: "NY", zip: "11577", country: "US" },
    });
  });

  it("marca el W-9 y guarda la nota interna", async () => {
    const mock = stub(() => json(detail({ partner: { ...withPhone.partner, w9Received: true, notes: "Llamar al director" } })));
    wrap(withPhone);
    expect(card().getByText("No recibido")).toBeInTheDocument();
    click("Cambiar datos");
    fireEvent.click(screen.getByRole("switch", { name: "W-9 recibido" }));
    type("Nota interna", "Llamar al director");
    click("Guardar datos");
    expect(await card().findByText("Datos guardados.")).toBeInTheDocument();
    expect(card().getByText("Llamar al director")).toBeInTheDocument();
    expect(bodyOf(writes(mock)[0])).toEqual({ w9Received: true, notes: "Llamar al director" });
    expect(card().getByText("Recibido")).toBeInTheDocument();
  });

  it("vaciar la nota la borra", async () => {
    const mock = stub(() => json(withPhone));
    wrap(detail({ partner: { ...withPhone.partner, notes: "vieja" } }));
    click("Cambiar datos");
    type("Nota interna", " ");
    click("Guardar datos");
    await waitFor(() => expect(bodyOf(writes(mock)[0])).toEqual({ notes: null }));
  });

  it("si no se pudo, lo explica ahí mismo y deja lo escrito", async () => {
    stub((_, init) => init?.method ? json({ error: "address_not_in_zone" }, 409) : json(withPhone));
    wrap(withPhone);
    click("Cambiar datos");
    type("Código postal", "12207");
    click("Guardar datos");
    expect(await card().findByRole("alert")).toHaveTextContent("fuera de la zona de entrega");
    expect(screen.getByLabelText("Código postal")).toHaveValue("12207");
  });

  it("dice qué falta y no deja guardar", () => {
    wrap(withPhone);
    click("Cambiar datos");
    type("Ciudad", "");
    expect(screen.getByText("Falta completar: Ciudad.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Guardar datos" })).toBeDisabled();
  });
});

describe("convenio, condiciones y link", () => {
  it("las condiciones dicen desde cuándo rigen, antes y después de guardar", async () => {
    const mock = stub(() => json(detail({ termsApplyFrom: "2027-05", nextTerms: { month: "2027-05", terms: { ...TERMS, basePct: 25 } } })));
    wrap(detail());
    click("Cambiar condiciones");
    expect(screen.getByText("Se aplicarían desde abril de 2027.")).toBeInTheDocument();
    type("Porcentaje base", "25");
    type("Subir de porcentaje a partir de (opcional)", "5,000");
    click("Guardar condiciones");
    expect(dialog()).toHaveTextContent("Roslyn Funeral Home");
    expect(dialog()).toHaveTextContent("abril de 2027");
    expect(dialog()).toHaveTextContent("las ventas hasta $5,000.00 pagan 25% y lo que pase de ahí paga 30%");
    expect(dialog()).toHaveTextContent("Se paga dentro de 15 días");
    press("Guardar condiciones");
    expect(await screen.findByText("Guardado. Rigen desde mayo de 2027.")).toBeInTheDocument();
    expect(bodyOf(writes(mock)[0])).toEqual({ terms: { basePct: 25, topPct: 30, thresholdCents: 500_000, payDays: 15 } });
    expect(screen.getByText(/Desde mayo de 2027:/)).toBeInTheDocument();
  });

  it("terminar el convenio explica y pide confirmación", async () => {
    const mock = stub(() => json(detail()));
    wrap(detail());
    click("Terminar convenio");
    expect(writes(mock)).toHaveLength(0);
    expect(dialog()).toHaveTextContent("Los pedidos ya referidos siguen contando");
    press("Terminar convenio");
    await waitFor(() => expect(writes(mock)).toHaveLength(1));
    expect(bodyOf(writes(mock)[0])).toEqual({ status: "ended" });
  });

  it("sin convenio deja escribir el link y lo manda al activar", async () => {
    const mock = stub(() => json(detail()));
    const base = detail();
    wrap(detail({ partner: { ...base.partner, status: "none", slug: null, startedOn: null }, links: null, months: [] }));
    expect(screen.queryByRole("button", { name: "Copiar link" })).toBeNull();
    type("Nombre del link", "roslyn-fh");
    click("Activar");
    press("Activar");
    await waitFor(() => expect(writes(mock)).toHaveLength(1));
    expect(bodyOf(writes(mock)[0])).toEqual({ status: "active", slug: "roslyn-fh", startedOn: "2027-03-10" });
  });

  it("al activar deja elegir una fecha de inicio pasada, no futura", async () => {
    const mock = stub(() => json(detail()));
    const base = detail();
    wrap(detail({ partner: { ...base.partner, status: "none", slug: null, startedOn: null }, links: null, months: [] }));
    type("Fecha de inicio", "2027-03-11");
    expect(screen.getByText("La fecha de inicio no puede ser futura.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Activar" })).toBeDisabled();
    type("Fecha de inicio", "2027-02-01");
    click("Activar");
    expect(dialog()).toHaveTextContent("1 feb 2027");
    press("Activar");
    await waitFor(() => expect(writes(mock)).toHaveLength(1));
    expect(bodyOf(writes(mock)[0])).toMatchObject({ startedOn: "2027-02-01" });
  });

  it("ya activada, la fecha de inicio solo se lee, también cuando terminó", () => {
    const base = detail();
    wrap(detail({ partner: { ...base.partner, status: "ended", endedOn: "2027-03-01" } }));
    expect(screen.queryByLabelText("Fecha de inicio")).toBeNull();
    expect(screen.getByText(/Desde el 1 dic 2026/)).toHaveTextContent("Terminado el 1 mar 2027");
  });

  it("ya activada no deja cambiar el link", () => {
    wrap(detail());
    expect(screen.queryByLabelText("Nombre del link")).toBeNull();
  });

  it("copiar link y botón lo anuncia", async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    wrap(detail());
    click("Copiar link");
    expect(await screen.findByText("Link copiado.")).toBeInTheDocument();
    expect(writeText).toHaveBeenLastCalledWith("https://x.test/f/roslyn");
    click("Copiar código del botón");
    expect(await screen.findByText("Código del botón copiado.")).toBeInTheDocument();
    expect(writeText).toHaveBeenLastCalledWith(detail().links!.snippetEn);
    expect(screen.getByRole("link", { name: "Descargar QR (PNG)" })).toHaveAttribute("href", "/api/admin/funeral-homes/fh_1/qr?format=png");
    expect(screen.getByRole("link", { name: "Descargar QR (SVG)" })).toHaveAttribute("href", "/api/admin/funeral-homes/fh_1/qr?format=svg");
  });

  it("sin portapapeles selecciona el texto y lo dice", async () => {
    vi.stubGlobal("navigator", {});
    wrap(detail());
    click("Copiar link");
    expect(await screen.findByText(/Quedó seleccionado/)).toBeInTheDocument();
    const field = screen.getByLabelText("Link") as HTMLTextAreaElement;
    expect(field.selectionEnd! - field.selectionStart!).toBe("https://x.test/f/roslyn".length);
  });

  it("si no se pudo copiar, lo dice en rojo junto al botón pulsado", async () => {
    vi.stubGlobal("navigator", {});
    wrap(detail());
    for (const name of ["Copiar link", "Copiar código del botón"]) {
      click(name);
      const said = await screen.findByText(/Quedó seleccionado/);
      expect(said).toHaveClass("text-admin-urgent-ink");
      expect(said.parentElement).toContainElement(screen.getByRole("button", { name }));
    }
  });

  it("la vista previa del botón no se puede tocar", () => {
    wrap(detail());
    expect(screen.getByTestId("button-preview")).toHaveAttribute("inert");
  });
});

describe("personas del portal y aviso", () => {
  const ana = { id: "p1", name: "Ana", phone: "5165550101", locale: "en" as const, createdAt: "x" };
  const bea = { ...ana, id: "p2", name: "Bea", phone: "5165550102", locale: "es" as const };
  const people = () => within(screen.getByRole("region", { name: "Personas con acceso al portal" }));
  const reports = () => within(screen.getByRole("region", { name: "Reportes" }));
  const ready = (over: Partial<PartnerDetail> = {}) => detail({
    people: [ana, bea], statements: [statement()],
    noticeTexts: { st_1: { en: "English text $450.00", es: "Texto en español $450.00" } }, ...over,
  });
  const fill = () => {
    fireEvent.change(people().getByLabelText("Nombre de la persona"), { target: { value: "Ana" } });
    fireEvent.change(people().getByLabelText("Celular"), { target: { value: "5165550101" } });
  };
  const doubleClick = (name: string) => {
    const button = people().getByRole("button", { name }) as HTMLButtonElement;
    act(() => { button.click(); button.click(); });
  };
  const RESULT = { sent: 0, skipped: 0, failed: 0, unknown: 0, recent: 0, recentUnconfirmed: 0, gone: 0, dryRun: false };
  const AT = "2027-03-10T15:00:00.000Z";
  const told = (...people: [string, "sent" | "unconfirmed" | "failed" | "skipped"][]) =>
    [{ statementId: "st_1", people: people.map(([name, outcome]) => ({ name, outcome, at: AT, hasAccess: true })) }];
  async function notify(notified: object, fresh: Partial<PartnerDetail> = {}) {
    const mock = stub(() => json({ ...ready(fresh), notified }));
    wrap(ready());
    click("Avisar FC-1001");
    doubleTap("Enviar aviso");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    return mock;
  }

  it("agregar manda una sola petición y vacía el formulario", async () => {
    const mock = stub(() => json(detail({ people: [ana] })));
    wrap(detail());
    fill();
    doubleClick("Agregar persona");
    expect(await people().findByText("Ana ya puede entrar al portal.")).toBeInTheDocument();
    expect(writes(mock)).toHaveLength(1);
    expect(writes(mock)[0]).toEqual(["/api/admin/funeral-homes/fh_1/people", expect.objectContaining({ method: "POST" })]);
    expect(bodyOf(writes(mock)[0])).toEqual({ name: "Ana", phone: "5165550101", locale: "en" });
    expect(people().getByLabelText("Celular")).toHaveValue("");
  });

  it.each([
    ["person_exists", 409, "Ese celular ya tiene acceso a esta funeraria."],
    ["phone_invalid", 409, "Escribe un celular de Estados Unidos de 10 dígitos."],
    ["no_agreement", 409, "Primero activa el convenio."],
  ])("%s se explica junto al formulario y deja lo escrito", async (error, status, text) => {
    stub((_, init) => init?.method ? json({ error }, status) : json(detail()));
    wrap(detail());
    fill();
    fireEvent.click(people().getByRole("button", { name: "Agregar persona" }));
    expect(await people().findByRole("alert")).toHaveTextContent(text);
    expect(people().getByLabelText("Celular")).toHaveValue("5165550101");
  });

  it("quitar confirma que sale de inmediato y manda una sola petición", async () => {
    const mock = stub(() => json(ready({ people: [bea] })));
    wrap(ready());
    click("Quitar Ana");
    expect(writes(mock)).toHaveLength(0);
    expect(dialog()).toHaveTextContent("Ana sale de inmediato");
    doubleTap("Quitar acceso");
    expect(await people().findByText("Ana ya no tiene acceso.")).toBeInTheDocument();
    expect(writes(mock)).toEqual([["/api/admin/funeral-homes/fh_1/people/p1", expect.objectContaining({ method: "DELETE" })]]);
  });

  it("si otra pestaña ya la quitó, recarga y lo explica", async () => {
    stub((_, init) => init?.method ? json({ error: "person_not_found" }, 404) : json(ready({ people: [bea] })));
    wrap(ready());
    click("Quitar Ana");
    press("Quitar acceso");
    expect(await people().findByRole("alert")).toHaveTextContent("Esa persona ya no estaba en la lista. La pantalla se actualizó.");
    expect(people().queryByText("Ana")).toBeNull();
  });

  it("avisar enseña nombres y el texto exacto, y manda a quién se vio, una vez", async () => {
    const mock = stub(() => json({ ...ready({ notices: told(["Ana", "sent"], ["Bea", "sent"]) }), notified: { ...RESULT, sent: 2 } }));
    wrap(ready());
    click("Avisar FC-1001");
    expect(writes(mock)).toHaveLength(0);
    expect(dialog()).toHaveTextContent(/Ana.*English text \$450\.00.*Bea.*Texto en español \$450\.00/);
    doubleTap("Enviar aviso");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(reports().getByRole("status")).toHaveTextContent("Aviso de FC-1001: 2 enviados.");
    expect(writes(mock)).toHaveLength(1);
    expect(writes(mock)[0][0]).toBe("/api/admin/funeral-homes/statements/st_1/notify");
    expect(bodyOf(writes(mock)[0])).toEqual({ personIds: ["p1", "p2"] });
    expect(reports().getByText(/Avisado a 2 personas · 10 mar 2027, 10:00/)).toBeInTheDocument();
  });

  it("solo muestra el texto de los idiomas que hay", () => {
    wrap(ready({ people: [bea] }));
    click("Avisar FC-1001");
    expect(dialog()).not.toHaveTextContent("English text");
  });

  it("un fallo no se esconde", async () => {
    await notify({ ...RESULT, sent: 1, failed: 1 });
    expect(reports().getByRole("alert")).toHaveTextContent("Aviso de FC-1001: 1 enviado, 1 falló. Puedes avisar otra vez: quien ya lo recibió no recibe otro si no han pasado 10 minutos.");
  });

  it("lo que no se pudo confirmar se dice, con cuánto esperar", async () => {
    await notify({ ...RESULT, sent: 1, failed: 1, unknown: 1 });
    expect(reports().getByRole("alert")).toHaveTextContent(
      /Aviso de FC-1001: 1 enviado, 1 falló\. 1 sin confirmar: puede que haya salido\. Espera 10 minutos antes de repetir\.$/,
    );
  });

  it("tocar otra vez algo sin confirmar no parece un éxito", async () => {
    await notify({ ...RESULT, recent: 2, recentUnconfirmed: 1 });
    expect(reports().queryByRole("status")).toBeNull();
    expect(reports().getByRole("alert")).toHaveTextContent(
      "Aviso de FC-1001: 1 ya tenía un aviso de los últimos 10 minutos. 1 sin confirmar: puede que haya salido.",
    );
  });

  it("al recargar siguen a la vista, por nombre, quien quedó sin confirmar y quien falló", () => {
    wrap(ready({ notices: told(["Ana", "sent"], ["Bea", "unconfirmed"], ["Luz", "failed"], ["Eva", "skipped"]) }));
    expect(reports().getByText("Avisado: Ana · 10 mar 2027, 10:00")).toBeInTheDocument();
    expect(reports().getByText("Sin confirmar: Bea · Falló el envío: Luz · Pidió no recibir mensajes: Eva")).toBeInTheDocument();
  });

  it("si nadie quedó avisado, no dice que sí", () => {
    wrap(ready({ notices: told(["Bea", "unconfirmed"]) }));
    expect(reports().getByText("Sin confirmar: Bea")).toBeInTheDocument();
    expect(reports().queryByText(/^Avisado/)).toBeNull();
  });

  it("a quien se le quitó el acceso ya no se le marca en rojo lo que no le llegó", () => {
    const [report] = told(["Ana", "sent"], ["Bea", "failed"], ["Luz", "failed"]);
    report.people[1].hasAccess = false;
    wrap(ready({ notices: [report] }));
    expect(reports().getByText("Avisado: Ana · 10 mar 2027, 10:00")).toBeInTheDocument();
    expect(reports().getByText("Falló el envío: Luz")).toHaveClass("text-admin-urgent-ink");
    expect(reports().getByText("Ya no tiene acceso: Bea")).not.toHaveClass("text-admin-urgent-ink");
  });

  it("dice si alguien ya no tenía acceso al enviar", async () => {
    await notify({ ...RESULT, sent: 1, gone: 1 });
    expect(reports().getByRole("status")).toHaveTextContent("Aviso de FC-1001: 1 enviado, 1 ya no tiene acceso.");
  });

  it("si nada se confirmó, solo dice eso", async () => {
    await notify({ ...RESULT, unknown: 2 });
    expect(reports().getByRole("alert")).toHaveTextContent(/^2 sin confirmar: puede que haya salido\. Espera/);
  });

  it("dice quién se saltó y a quién ya se le había avisado", async () => {
    await notify({ ...RESULT, skipped: 1, recent: 1 });
    expect(reports().getByRole("status")).toHaveTextContent("Aviso de FC-1001: 1 pidió no recibir mensajes, 1 ya tenía un aviso de los últimos 10 minutos.");
  });

  it("si nadie lo recibió, no parece un éxito", async () => {
    await notify({ ...RESULT, skipped: 2 });
    expect(reports().getByRole("alert")).toHaveTextContent(
      "Aviso de FC-1001: 2 pidieron no recibir mensajes. Quien respondió STOP tampoco recibe los códigos para entrar hasta que envíe START al (516) 555-0188.",
    );
  });

  it("el modo prueba no se cuenta como enviado", async () => {
    await notify({ ...RESULT, sent: 2, dryRun: true });
    expect(reports().getByRole("alert")).toHaveTextContent("Modo prueba: no salió ningún mensaje. Lo habrían recibido 2 personas.");
    expect(reports().queryByText(/enviado/)).toBeNull();
  });

  it.each([
    ["sms_disabled", 503, "Los mensajes de texto están apagados en Ajustes. No se avisó a nadie."],
    ["no_people", 409, "Ya no hay nadie con acceso a quien avisar."],
    ["statement_void", 409, "Ese reporte está anulado. No se avisó a nadie."],
    ["portal_closed", 409, "El portal ya cerró para esta funeraria. No se avisó a nadie."],
  ])("%s se explica en los reportes", async (error, status, text) => {
    stub((_, init) => init?.method ? json({ error }, status) : json(ready()));
    wrap(ready());
    click("Avisar FC-1001");
    press("Enviar aviso");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(reports().getByRole("alert")).toHaveTextContent(text);
  });

  it("sin personas, sin portal o en uno anulado no se ofrece avisar", () => {
    const { unmount } = wrap(ready({ people: [] }));
    expect(screen.queryByRole("button", { name: /Avisar/ })).toBeNull();
    unmount();
    wrap(ready({ noticeTexts: {}, portalOpen: false }));
    expect(screen.queryByRole("button", { name: /Avisar/ })).toBeNull();
  });
});

describe("esperando pago", () => {
  const LINK = "https://x.test/p/AbCdEfGh";
  const waiting = (over: Partial<PanelRequest> = {}): PanelRequest => ({
    id: "r1", code: "AbCdEfGh", soon: null, titles: [{ en: "Standing heart", es: "Corazón de pie", qty: 2 }], totalCents: 27_150,
    recipientName: "Rosa Ejemplo", dueDate: "2027-03-12", dueTime: "14:00", payerName: "Pablo Ejemplo", payerPhone: "5165550120",
    state: "waiting", send: { outcome: "sent", resendsLeft: 3, canResendAt: null }, payUrl: LINK,
    sentAt: "2027-03-10T14:00:00.000Z", sentBy: "Dora Ejemplo", ...over,
  });
  const send = (over: Partial<PanelRequest["send"]>) => waiting({ send: { outcome: "sent", resendsLeft: 3, canResendAt: null, ...over } });
  const paused = { ...detail().partner, status: "paused" as const };
  const card = () => within(screen.getByRole("region", { name: "Esperando pago" }));
  const button = (name: RegExp) => card().getByRole("button", { name });
  const RESEND = /^Reenviar/;
  const answerWith = (request: PanelRequest, extra: object = {}) => ({ ...detail({ requests: [request] }), request, ...extra });

  it("muestra lo mismo que ve el director", () => {
    wrap(detail({ requests: [waiting({ soon: "tomorrow" })] }));
    const row = card().getByRole("listitem");
    for (const text of ["2 × Corazón de pie", "$271.50", "En memoria de Rosa Ejemplo", "viernes, 12 de marzo", "Paga Pablo Ejemplo · (516) 555-0120", "Lo envió Dora Ejemplo", "Mensaje de texto enviado.", "Mañana"]) {
      expect(row).toHaveTextContent(text);
    }
    expect(button(RESEND)).toHaveTextContent("Reenviar (quedan 3)");
  });

  it("sin solicitudes no ocupa lugar; canceladas y vencidas quedan aparte y sin botones", () => {
    const { unmount } = wrap(detail());
    expect(screen.queryByRole("region", { name: "Esperando pago" })).toBeNull();
    unmount();
    wrap(detail({ requests: [waiting({ state: "canceled", payUrl: null }), waiting({ id: "r2", state: "expired", payUrl: null })] }));
    expect(card().getByText("Ningún pedido espera pago.")).toBeInTheDocument();
    expect(card().getByText("Cancelados o vencidos (2)")).toBeInTheDocument();
    expect(card().getByText("Vencido: pasó la hora de entrega sin pago")).toBeInTheDocument();
    expect(card().queryByRole("button")).toBeNull();
  });

  it("un doble toque reenvía una vez y dice que salió", async () => {
    const after = send({ resendsLeft: 2, canResendAt: "2027-03-10T15:02:00.000Z" });
    const mock = stub(() => json(answerWith(after, { sent: true })));
    wrap(detail({ requests: [waiting()] }));
    const resend = button(RESEND);
    act(() => { resend.click(); resend.click(); });
    expect(await card().findByRole("status")).toHaveTextContent("Enviamos el link otra vez a Pablo Ejemplo.");
    expect(writes(mock).map(([url]) => url)).toEqual(["/api/admin/funeral-homes/fh_1/requests/r1/resend"]);
    expect(button(RESEND)).toBeDisabled();
    expect(card().getByText(/^Desde las 10:02.* puedes reenviarlo\.$/)).toBeInTheDocument();
  });

  it.each([
    ["no salió nada esta vez", send({}), false, detail().smsOff, "Esta vez no se envió"],
    ["sin confirmar", send({ outcome: "unconfirmed" }), true, false, "Es posible que haya llegado"],
    ["modo prueba", send({}), true, true, "Modo prueba: no salió ningún mensaje."],
  ])("%s: no dice que se envió", async (_name, after, sent, smsOff, text) => {
    stub(() => json({ ...answerWith(after, { sent }), smsOff }));
    wrap(detail({ requests: [waiting()], smsOff }));
    fireEvent.click(button(RESEND));
    expect(await card().findByRole("alert")).toHaveTextContent(text);
    expect(card().queryByText(/Enviamos/)).toBeNull();
  });

  it("un bloqueo o un fallo también se dice", async () => {
    stub(() => json(answerWith(send({ outcome: "blocked" }), { sent: false })));
    wrap(detail({ requests: [waiting()] }));
    fireEvent.click(button(RESEND));
    expect(await card().findByRole("alert")).toHaveTextContent("Esta vez no se envió");
    expect(card().getByRole("listitem")).toHaveTextContent("Este número no recibe nuestros mensajes");
  });

  it("dice por qué no se puede reenviar: sin reenvíos, demasiado pronto o convenio en pausa", () => {
    const show = (request: PanelRequest, over: Partial<PartnerDetail> = {}) => wrap(detail({ requests: [request], ...over }));
    let view = show(send({ resendsLeft: 0 }));
    expect(button(RESEND)).toBeDisabled();
    expect(card().getByText(/Ya no quedan reenvíos/)).toBeInTheDocument();
    view.unmount();
    view = show(send({ canResendAt: "2027-03-10T14:59:00.000Z" }));
    expect(button(RESEND)).toBeEnabled();
    view.unmount();
    show(waiting(), { partner: paused });
    expect(button(RESEND)).toBeDisabled();
    expect(card().getByText(/convenio no está activo/)).toBeInTheDocument();
    expect(button(/^Copiar link/)).toBeEnabled();
    expect(button(/^Cancelar pedido/)).toBeEnabled();
  });

  it("copia el link, y sin portapapeles lo deja seleccionado", async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    wrap(detail({ requests: [waiting()] }));
    fireEvent.click(button(/^Copiar link/));
    expect(await card().findByText("Link copiado.")).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(LINK);
    writeText.mockRejectedValue(new Error("no"));
    fireEvent.click(button(/^Copiar link/));
    const field = await card().findByRole("textbox", { name: "Link de pago" }) as HTMLTextAreaElement;
    expect(field.value.slice(field.selectionStart, field.selectionEnd)).toBe(LINK);
  });

  it("cancelar pide confirmación, y una sola petición", async () => {
    const gone = waiting({ state: "canceled", payUrl: null });
    const mock = stub(() => json(answerWith(gone)));
    wrap(detail({ requests: [waiting()] }));
    fireEvent.click(button(/^Cancelar pedido/));
    expect(writes(mock)).toHaveLength(0);
    expect(dialog()).toHaveTextContent("Rosa Ejemplo");
    expect(dialog()).toHaveTextContent("No le avisamos a Pablo Ejemplo");
    expect(within(dialog()).getByRole("button", { name: "Dejarlo" })).toBeInTheDocument();
    doubleTap("Sí, cancelar el pedido");
    expect(await card().findByRole("status")).toHaveTextContent("En memoria de Rosa Ejemplo. El pedido quedó cancelado.");
    expect(writes(mock).map(([url]) => url)).toEqual(["/api/admin/funeral-homes/fh_1/requests/r1/cancel"]);
    expect(card().getByText("Cancelado")).toBeInTheDocument();
  });

  it.each([
    ["already_paid", 409, "La familia ya pagó"],
    ["stripe_unavailable", 503, "No se canceló"],
  ])("cancelar y %s: lo explica y vuelve a leer", async (error, status, text) => {
    stub((_, init) => (init?.method ? json({ error }, status) : json(detail())));
    wrap(detail({ requests: [waiting()] }));
    fireEvent.click(button(/^Cancelar pedido/));
    press("Sí, cancelar el pedido");
    // Paid, it leaves the list, and what happened is still said.
    expect(await card().findByRole("alert")).toHaveTextContent(text);
  });

  it("lo que pasó se dice en el pedido que se tocó, y arriba si ya no está en la lista", async () => {
    const scrolled = vi.fn();
    HTMLElement.prototype.scrollIntoView = scrolled;
    const two = [waiting(), waiting({ id: "r2", recipientName: "Luis Ejemplo" })];
    stub((url) => json(url.endsWith("/resend")
      ? { ...detail({ requests: two }), request: two[1], sent: true }
      : { ...detail({ requests: [two[0], { ...two[1], state: "canceled", payUrl: null }] }), request: two[1] }));
    wrap(detail({ requests: two }));
    fireEvent.click(button(/^Reenviar.*Luis/));
    const said = await card().findByRole("status");
    expect(said.closest("li")).toHaveTextContent("Luis Ejemplo");
    expect(scrolled).not.toHaveBeenCalled();
    fireEvent.click(button(/^Cancelar pedido.*Luis/));
    press("Sí, cancelar el pedido");
    await waitFor(() => expect(card().getByRole("status")).toHaveTextContent("En memoria de Luis Ejemplo. El pedido quedó cancelado."));
    expect(card().getByRole("status").closest("li")).toBeNull();
    expect(scrolled).toHaveBeenCalled();
    delete (HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView;
  });

  it("abrir y dejar «Cancelar» en otro pedido no le pasa lo que se dijo del primero", async () => {
    const two = [waiting(), waiting({ id: "r2", recipientName: "Luis Ejemplo" })];
    stub(() => json({ ...detail({ requests: two }), request: two[0], sent: true }));
    wrap(detail({ requests: two }));
    fireEvent.click(button(/^Reenviar.*Rosa/));
    const [rosa, luis] = card().getAllByRole("listitem");
    expect(await within(rosa).findByRole("status")).toHaveTextContent("Enviamos el link otra vez");
    fireEvent.click(button(/^Cancelar pedido.*Luis/));
    expect(within(luis).queryByText(/Enviamos/)).toBeNull();
    press("Dejarlo");
    expect(within(luis).queryByText(/Enviamos/)).toBeNull();
    expect(within(rosa).getByRole("status")).toHaveTextContent("Enviamos el link otra vez");
  });

  it("si el pedido salió de la lista, dice de quién era, también con «Cancelar» abierto en otro", async () => {
    const two = [waiting(), waiting({ id: "r2", recipientName: "Luis Ejemplo" })];
    stub((_, init) => (init?.method ? json({ error: "already_paid" }, 409) : json(detail({ requests: [two[1]] }))));
    wrap(detail({ requests: two }));
    fireEvent.click(button(/^Cancelar pedido.*Rosa/));
    press("Sí, cancelar el pedido");
    const said = "En memoria de Rosa Ejemplo. La familia ya pagó";
    expect(await card().findByRole("alert")).toHaveTextContent(said);
    fireEvent.click(button(/^Cancelar pedido.*Luis/));
    press("Dejarlo");
    expect(card().getByRole("alert")).toHaveTextContent(said);
    expect(card().getByRole("listitem")).not.toHaveTextContent("ya pagó");
  });

  it("avisa que los mensajes están apagados solo si hay alguno esperando", () => {
    const { unmount } = wrap(detail({ requests: [waiting()], smsOff: true }));
    expect(card().getByText(/apagados o en modo prueba/)).toBeInTheDocument();
    unmount();
    wrap(detail({ requests: [waiting({ state: "canceled", payUrl: null })], smsOff: true }));
    expect(card().queryByText(/apagados o en modo prueba/)).toBeNull();
  });
});
