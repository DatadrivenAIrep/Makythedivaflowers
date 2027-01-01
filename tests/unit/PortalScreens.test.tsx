import { Suspense, use, useState } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import { PortalHome } from "@/components/partners/PortalHome";
import { PortalLink } from "@/components/partners/PortalLink";
import { PortalOrders } from "@/components/partners/PortalOrders";
import { PortalReports } from "@/components/partners/PortalReports";
import type { PortalOrder, PortalOrderFilter, PortalStatement, PortalSummary } from "@/lib/partner-portal-view";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/en/partners/a" }));

type Locale = "en" | "es";
const MESSAGES = { en, es };
const fetchMock = vi.fn();

beforeEach(() => {
  Object.values(router).forEach((f) => f.mockReset());
  fetchMock.mockReset().mockRejectedValue(new TypeError("Failed to fetch"));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

const inLocale = (node: React.ReactNode, locale: Locale) => (
  <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]}>{node}</NextIntlClientProvider>
);
const show = (node: React.ReactNode, locale: Locale = "en") => render(inLocale(node, locale));
const now = () => new Date().toISOString();
const answers = (body: unknown) => fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: async () => body });
const returnToTab = () => act(async () => { document.dispatchEvent(new Event("visibilitychange")); });

const order = (over: Partial<PortalOrder> = {}): PortalOrder => ({
  key: "0", number: 4821, placedOn: "2026-12-26", title: { en: "White wreath", es: "Corona blanca" }, method: "delivery",
  recipientName: "J. Rivera", dueDate: "2026-12-27", status: "delivered", photoUrl: null, via: "web",
  baseCents: 45_000, commissionCents: 9_000, estimated: false, month: "2026-12", report: null, ...over,
});
const summary = (over: Partial<PortalSummary> = {}): PortalSummary => ({
  month: "2026-12", monthCents: 136_000, monthAdjustmentsCents: 0, pendingCents: 18_000, pendingCount: 2, dueCents: 94_050, inReview: [], recent: [order()], unreadMessages: 0, ...over,
});
const statement = (over: Partial<PortalStatement> = {}): PortalStatement => ({
  id: "st-1", number: "FC-1001", month: "2026-11", orderCount: 3, totalCents: 94_050, status: "open", dueDate: "2026-12-15",
  paidOn: null, paidMethod: null, paidReference: null, ...over,
});

const home = (over: Partial<PortalSummary> = {}, locale: Locale = "en", canShare = true) =>
  show(<PortalHome locale={locale} slug="a" initial={summary(over)} loadedAt={now()} canShare={canShare} />, locale);
type Orders = { months: string[]; orders: PortalOrder[] };
const ordersNode = (data: Orders, filter: PortalOrderFilter = {}, locale: Locale = "en", canShare = true) => (
  <PortalOrders locale={locale} slug="a" filter={filter} initial={data} loadedAt={now()} canShare={canShare} />
);
const orders = (list: PortalOrder[], filter?: PortalOrderFilter, locale: Locale = "en", canShare = true) =>
  show(ordersNode({ months: ["2026-12", "2026-11"], orders: list }, filter, locale, canShare), locale);
const reports = (statements: PortalStatement[], locale: Locale = "en") =>
  show(<PortalReports locale={locale} slug="a" initial={{ statements }} loadedAt={now()} />, locale);
const rows = () => screen.getAllByRole("listitem");

describe("Inicio", () => {
  it("el título de la página va primero, antes de pedir y de lo que espera pago", () => {
    show(<PortalHome locale="es" slug="a" initial={summary()} loadedAt={now()} canShare unpaid={<h2>Esperando pago</h2>} />, "es");
    expect(screen.getAllByRole("heading").slice(0, 3).map((h) => [h.tagName, h.textContent]))
      .toEqual([["H1", "Inicio"], ["H2", "Esperando pago"], ["H2", "Tu comisión"]]);
  });

  it("las tres cifras, con centavos, y qué es cada una", () => {
    home();
    const figure = (label: string) => screen.getByText(label, { selector: "dt" }).parentElement!;
    expect(figure("This month")).toHaveTextContent("$1,360.00");
    expect(figure("This month")).toHaveTextContent("Commission confirmed so far in December 2026.");
    expect(figure("Pending")).toHaveTextContent("~$180.00");
    expect(figure("Pending")).toHaveTextContent("Estimated for 2 orders until they are confirmed.");
    expect(figure("Owed to you")).toHaveTextContent("$940.50");
    expect(figure("Owed to you")).toHaveTextContent("What Maky owes you for closed reports.");
  });

  it("sin pendientes ni deuda lo dice, sin «~»", () => {
    home({ pendingCents: 0, pendingCount: 0, dueCents: 0, recent: [] });
    expect(document.body).not.toHaveTextContent("~");
    expect(screen.getByText("No orders waiting to be confirmed.")).toBeInTheDocument();
    expect(screen.getByText("No closed report is waiting to be paid.")).toBeInTheDocument();
  });

  it("un mes negativo lleva el signo menos de verdad", () => {
    home({ monthCents: -4_050 });
    expect(screen.getByText("−$40.50")).toBeInTheDocument();
  });

  it.each([
    ["en", "Includes −$300.00 in balances and adjustments."], ["es", "Incluye −$300.00 de saldos y ajustes."],
  ] as const)("los saldos y ajustes del mes se dicen aparte, y sin ellos no hay línea (%s)", (locale, line) => {
    const { unmount } = home({ monthCents: -21_000, monthAdjustmentsCents: -30_000 }, locale);
    expect(screen.getByText("−$210.00").parentElement).toHaveTextContent(line);
    unmount();
    home({}, locale);
    expect(document.body).not.toHaveTextContent(/Includes|Incluye/);
  });

  it("una línea por cada mes en revisión, y ninguna si no hay", () => {
    const { unmount } = home({ inReview: [{ month: "2026-10", totalCents: 50_000, adjustmentsCents: 0 }, { month: "2026-11", totalCents: -1_000, adjustmentsCents: -5_000 }] });
    expect(screen.getByText(/October 2026/)).toHaveTextContent(/^October 2026 is in review: \$500\.00\.$/);
    expect(screen.getByText(/November 2026/)).toHaveTextContent("November 2026 is in review: −$10.00. Includes −$50.00 in balances and adjustments.");
    unmount();
    home();
    expect(screen.queryByText(/in review/)).toBeNull();
  });

  it("enlaza a todos los pedidos", () => {
    home();
    expect(screen.getByRole("link", { name: "See all orders" })).toHaveAttribute("href", "/en/partners/a/orders");
  });

  it.each([
    ["en", "No orders yet. Share your link so that families can send flowers.", "Go to my link"],
    ["es", "Aún no hay pedidos. Comparte tu link para que las familias envíen flores.", "Ir a mi link"],
  ] as const)("sin pedidos invita a compartir el link (%s)", (locale, text, link) => {
    home({ recent: [] }, locale);
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: link })).toHaveAttribute("href", `/${locale}/partners/a/link`);
  });

  it("sin pedidos y con el convenio en pausa o terminado, no invita", () => {
    home({ recent: [] }, "en", false);
    expect(screen.getByText("No orders yet.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Go to my link" })).toBeNull();
  });
});

describe("la fila de un pedido", () => {
  it("muestra número, arreglo, nombre, día, estado, vía, base y comisión", () => {
    orders([order({ report: "FC-1001" })]);
    for (const part of ["#4821", "White wreath", "J. Rivera", "Dec 27, 2026", "Delivered", "Web link", "on $450.00", "$90.00", "Report FC-1001"]) {
      expect(rows()[0]).toHaveTextContent(part);
    }
    expect(rows()[0]).not.toHaveTextContent("~");
    expect(screen.queryByText(/estimate until/)).toBeNull();
  });

  it("solo un pedido estimado lleva «~», aunque ya esté entregado, y se explica una vez sin hablar de pagos", () => {
    orders([order({ estimated: true, status: "delivered" }), order({ key: "1", number: 4822, estimated: true, status: "scheduled" }), order({ key: "2", number: 4820 })]);
    expect(rows().map((r) => r.textContent!.includes("~$90.00"))).toEqual([true, true, false]);
    expect(rows()[1]).toHaveTextContent("Scheduled");
    expect(screen.getAllByText("An amount with ~ is an estimate until the order is confirmed.")).toHaveLength(1);
    expect(document.body.textContent).not.toMatch(/\b(pay|paid|payment|unpaid|balance)\b/i);
  });

  it("sin número no inventa uno", () => {
    orders([order({ number: null })]);
    expect(document.body.textContent).not.toMatch(/#|null/);
  });

  it.each([
    ["en", ["Pickup", "In-store sale", "Delivery"], "No commission"],
    ["es", ["Recogida", "Venta en tienda", "Entrega"], "Sin comisión"],
  ] as const)("sin nombre dice cómo se entregó, y un anulado, que no da comisión (%s)", (locale, names, none) => {
    orders([
      order({ recipientName: null, method: "pickup" }),
      order({ key: "1", number: 2, recipientName: null, method: "in-store" }),
      order({ key: "2", number: 3, recipientName: null, method: "delivery", status: "void", commissionCents: 0 }),
    ], {}, locale);
    names.forEach((name, i) => expect(rows()[i]).toHaveTextContent(name));
    expect(rows()[2]).toHaveTextContent(none);
  });
});

describe("la foto", () => {
  const URL = "/api/delivery-photo/abc";
  const withPhoto = order({ photoUrl: URL });
  const openPhoto = () => userEvent.click(screen.getByRole("button", { name: "View photo: White wreath" }));

  it("se abre en grande, se cierra con Esc y devuelve el foco", async () => {
    orders([withPhoto]);
    await openPhoto();
    const dialog = screen.getByRole("dialog", { name: "White wreath" });
    expect(within(dialog).getByRole("img", { name: "Photo of the delivered arrangement: White wreath" })).toHaveAttribute("src", URL);
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "View photo: White wreath" })).toHaveFocus();
    await openPhoto();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("si no carga lo dice", async () => {
    orders([withPhoto]);
    await openPhoto();
    fireEvent.error(screen.getByRole("img"));
    expect(screen.getByRole("alert")).toHaveTextContent("This photo could not be loaded.");
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("una actualización con un pedido nuevo encima no la cierra ni la cambia por otra", async () => {
    orders([withPhoto]);
    await openPhoto();
    answers({ months: ["2026-12"], orders: [order({ number: 4830, title: { en: "Rose spray", es: "Spray" }, photoUrl: "/otra" }), { ...withPhoto, key: "1" }] });
    await returnToTab();
    expect(await screen.findByText("Rose spray")).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "White wreath" })).toBeInTheDocument();
    expect(screen.getByRole("img")).toHaveAttribute("src", URL);
  });
});

describe("la foto cuando su pedido sale de la lista", () => {
  const withPhoto = order({ photoUrl: "/mia" });
  const others = [order({ number: 9, title: { en: "Rose spray", es: "Spray" } })];
  it.each([
    ["Pedidos, lista vacía", () => orders([withPhoto]), { months: [], orders: [] }, "Orders"],
    ["Pedidos, queda otro", () => orders([withPhoto]), { months: ["2026-12"], orders: others }, "Orders"],
    ["Inicio, lista vacía", () => home({ recent: [withPhoto] }), summary({ recent: [] }), "Recent orders"],
  ])("%s: sigue abierta, y al cerrarla el foco va al título", async (_name, start, next, heading) => {
    start();
    await userEvent.click(screen.getByRole("button", { name: "View photo: White wreath" }));
    answers(next);
    await returnToTab();
    await waitFor(() => expect(screen.queryByRole("button", { name: "View photo: White wreath", hidden: true })).toBeNull());
    expect(screen.getByRole("dialog", { name: "White wreath" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("heading", { name: heading })).toHaveFocus();
  });
});

describe("al actualizar", () => {
  it("el foco sigue en el mismo pedido aunque entre otro encima", async () => {
    const mine = order({ photoUrl: "/mia" });
    orders([mine]);
    const button = screen.getByRole("button", { name: "View photo: White wreath" });
    button.focus();
    answers({ months: ["2026-12"], orders: [order({ number: 4830, title: { en: "Rose spray", es: "Spray" }, photoUrl: "/otra" }), { ...mine, key: "1" }] });
    await returnToTab();
    await screen.findByText("Rose spray");
    expect(button).toHaveFocus();
    expect(button).toHaveAccessibleName("View photo: White wreath");
  });

  it("si no se pudo, conserva las cifras y dice de cuándo son, en hora de Nueva York", async () => {
    const at = "2026-12-29T20:42:00.000Z";
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(at) });
    show(<PortalHome locale="en" slug="a" initial={summary()} loadedAt={at} canShare />);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    await returnToTab();
    await waitFor(() => expect(screen.getByRole("status").textContent!.replace(/\s/g, " "))
      .toBe("This page shows what we had on Dec 29, 3:42 PM. We are trying to update it."));
    expect(screen.getByText("$1,360.00")).toBeInTheDocument();
  });
});

describe("Pedidos", () => {
  it("los filtros salen de la dirección y la cambian, conservando el otro", async () => {
    orders([order()], { month: "2026-11", status: "delivered" });
    const month = screen.getByRole("combobox", { name: "Month" });
    const status = screen.getByRole("combobox", { name: "Status" });
    expect(month).toHaveDisplayValue("November 2026");
    expect(status).toHaveDisplayValue("Delivered");
    await userEvent.selectOptions(status, "No commission");
    expect(router.push).toHaveBeenLastCalledWith("/en/partners/a/orders?month=2026-11&status=void", { scroll: false });
    await userEvent.selectOptions(month, "All months");
    expect(router.push).toHaveBeenLastCalledWith("/en/partners/a/orders?status=delivered", { scroll: false });
  });

  it("un mes de la dirección que ya no tiene pedidos sigue elegido", () => {
    orders([], { month: "2025-01" });
    expect(screen.getByRole("combobox", { name: "Month" })).toHaveDisplayValue("January 2025");
  });

  it("actualiza con el mismo filtro", async () => {
    orders([order()], { status: "void" });
    await returnToTab();
    expect(fetchMock.mock.calls[0][0]).toBe("/api/partners/a/orders?status=void");
  });

  it("mientras llega el filtro nuevo no muestra las filas del anterior", async () => {
    let arrive = (_: PortalOrder[]) => {};
    const next = new Promise<PortalOrder[]>((r) => { arrive = r; });
    // As the router does: the page of the new address is waited for inside a transition.
    function Page() {
      const [filtered, setFiltered] = useState(false);
      router.push.mockImplementation(() => setFiltered(true));
      const list = filtered ? use(next) : [order()];
      return ordersNode({ months: ["2026-12"], orders: list }, filtered ? { status: "scheduled" } : {});
    }
    show(<Suspense><Page /></Suspense>);
    // React only wakes up from `use` inside an async act.
    await act(async () => { fireEvent.change(screen.getByRole("combobox", { name: "Status" }), { target: { value: "scheduled" } }); });
    expect(screen.getByRole("combobox", { name: "Status" })).toHaveDisplayValue("Scheduled");
    expect(screen.queryByText("White wreath")).toBeNull();
    expect(screen.getByText("One moment…")).toBeInTheDocument();
    await act(async () => { arrive([order({ number: 9, title: { en: "Rose spray", es: "Spray" } })]); });
    expect(await screen.findByText("Rose spray")).toBeInTheDocument();
    expect(screen.queryByText("One moment…")).toBeNull();
    expect(screen.getByRole("combobox", { name: "Status" })).toHaveDisplayValue("Scheduled");
  });

  it.each([["en", "No orders match these filters.", "See all orders"], ["es", "Ningún pedido coincide con estos filtros.", "Ver todos los pedidos"]] as const)(
    "un filtro sin pedidos ofrece verlos todos (%s)", (locale, text, link) => {
      orders([], { status: "void" }, locale);
      expect(screen.getByText(text)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: link })).toHaveAttribute("href", `/${locale}/partners/a/orders`);
    },
  );

  it.each([["en", "No orders yet. Share your link so that families can send flowers."], ["es", "Aún no hay pedidos. Comparte tu link para que las familias envíen flores."]] as const)(
    "sin ningún pedido invita a compartir (%s)", (locale, text) => {
      orders([], {}, locale);
      expect(screen.getByText(text)).toBeInTheDocument();
    },
  );
});

describe("Reportes", () => {
  it.each([["en", "Each report covers one month and the orders confirmed for it."], ["es", "Cada reporte cubre un mes y los pedidos confirmados en él."]] as const)(
    "explica qué es cada uno (%s)", (locale, about) => {
      reports([statement()], locale);
      expect(screen.getByText(about)).toBeInTheDocument();
    },
  );

  it("uno por pagar: mes, número, total, fecha límite y el PDF en otra pestaña y en su idioma", () => {
    reports([statement()], "es");
    const row = rows()[0];
    for (const part of ["noviembre de 2026", "FC-1001", "$940.50", "Por pagar", "15 dic 2026", "3 pedidos"]) expect(row).toHaveTextContent(part);
    const link = within(row).getByRole("link", { name: /Ver o guardar PDF.*FC-1001/ });
    expect(link).toHaveAttribute("href", "/api/partners/a/statements/st-1/document?locale=es");
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("uno pagado dice cuándo, cómo y con qué referencia", () => {
    reports([statement({ status: "paid", paidOn: "2026-12-10", paidMethod: "check", paidReference: "1042" })]);
    expect(rows()[0]).toHaveTextContent("Paid on Dec 10, 2026 · Check · 1042");
    expect(rows()[0]).not.toHaveTextContent("Dec 15, 2026");
  });

  it("uno anulado se marca y no se presenta como deuda", () => {
    reports([statement({ status: "void" })]);
    expect(rows()[0]).toHaveTextContent("Void. Nothing is owed for this report.");
    expect(rows()[0]).not.toHaveTextContent("Dec 15, 2026");
    expect(screen.getByText("$940.50").tagName).toBe("DEL");
  });

  it("uno negativo pasa al siguiente; uno en cero, no", () => {
    reports([statement({ status: "settled", totalCents: -30_000 }), statement({ id: "st-2", number: "FC-1002", status: "settled", totalCents: 0 })]);
    expect(rows()[0]).toHaveTextContent("−$300.00");
    expect(rows()[0]).toHaveTextContent("Nothing to pay. This balance moves to the next report.");
    expect(rows()[1]).toHaveTextContent("Nothing to pay.");
    expect(rows()[1]).not.toHaveTextContent("moves");
  });

  it.each([["en", "No reports yet. Maky sends one after each month with orders."], ["es", "Aún no hay reportes. Maky envía uno después de cada mes con pedidos."]] as const)(
    "sin reportes (%s)", (locale, text) => {
      reports([], locale);
      expect(screen.getByText(text)).toBeInTheDocument();
    },
  );
});

describe("Mi link", () => {
  const links = { active: true, url: "https://shop.test/f/a", snippetEn: '<a href="https://shop.test/f/a">Send flowers</a>', snippetEs: '<a href="https://shop.test/f/a">Enviar flores</a>' };
  const link = (over = {}, locale: Locale = "en") => show(<PortalLink locale={locale} slug="a" links={{ ...links, ...over }} />, locale);
  const clipboard = (writeText: (text: string) => Promise<void>) =>
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });

  it("copiar el link lo copia y lo anuncia", async () => {
    link();
    const writeText = vi.fn(async () => {});
    clipboard(writeText);
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    expect(await screen.findByText("Link copied.")).toHaveAttribute("aria-live", "polite");
    expect(writeText).toHaveBeenCalledWith(links.url);
  });

  it("el botón web se copia en el idioma elegido", async () => {
    link({}, "es");
    const writeText = vi.fn(async () => {});
    clipboard(writeText);
    expect(screen.getByRole("textbox", { name: "Código del botón" })).toHaveValue(links.snippetEs);
    fireEvent.click(screen.getByRole("radio", { name: "Inglés" }));
    fireEvent.click(screen.getByRole("button", { name: "Copiar código" }));
    expect(await screen.findByText("Código copiado.")).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(links.snippetEn);
  });

  it("sin portapapeles deja el texto seleccionado y lo dice", async () => {
    link();
    clipboard(() => Promise.reject(new Error("denied")));
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    expect(await screen.findByText("Your link is selected. Copy it from there.")).toBeInTheDocument();
    const field = screen.getByRole("textbox", { name: "Your link" }) as HTMLTextAreaElement;
    expect(field).toHaveFocus();
    expect(field.value.slice(field.selectionStart, field.selectionEnd)).toBe(links.url);
  });

  describe("bajar el QR", () => {
    const saved: { name: string; href: string }[] = [];
    beforeEach(() => {
      saved.length = 0;
      vi.stubGlobal("URL", Object.assign(class extends URL {}, { createObjectURL: () => "blob:qr", revokeObjectURL: () => {} }));
      vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
        saved.push({ name: this.download, href: this.href });
      });
    });
    afterEach(() => vi.restoreAllMocks());
    const download = (name = "Download PNG") => userEvent.click(screen.getByRole("button", { name }));

    it("en los dos formatos", async () => {
      fetchMock.mockResolvedValue({ ok: true, status: 200, blob: async () => new Blob(["x"]) });
      link();
      await download();
      await download("Download SVG");
      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(["/api/partners/a/qr?format=png", "/api/partners/a/qr?format=svg"]);
      expect(saved).toEqual([{ name: "qr-a.png", href: "blob:qr" }, { name: "qr-a.svg", href: "blob:qr" }]);
    });

    it.each([["en", "Download PNG", "Downloading…"], ["es", "Bajar PNG", "Bajando…"]] as const)(
      "mientras baja lo dice, y otro toque no guarda dos archivos (%s)", async (locale, name, busy) => {
        let answer!: (res: unknown) => void;
        fetchMock.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
        link({}, locale);
        const png = screen.getByRole("button", { name });
        act(() => { png.click(); png.click(); });
        expect(png).toHaveAttribute("aria-disabled", "true");
        expect(screen.getByText(busy)).toBeInTheDocument();
        await userEvent.click(png);
        expect(fetchMock).toHaveBeenCalledTimes(1);
        await act(async () => answer({ ok: true, status: 200, blob: async () => new Blob(["x"]) }));
        expect(saved).toHaveLength(1);
        expect(screen.queryByText(busy)).toBeNull();
        expect(png).toHaveAttribute("aria-disabled", "false");
        await userEvent.click(png);
        expect(saved).toHaveLength(2);
      },
    );

    it("con la sesión vencida lleva al acceso y no guarda nada", async () => {
      fetchMock.mockResolvedValue({ ok: false, status: 401 });
      link();
      await download();
      expect(router.replace).toHaveBeenCalledWith("/en/partners?next=%2Fen%2Fpartners%2Fa");
      expect(saved).toEqual([]);
    });

    it("sin conexión o con un fallo lo dice y no guarda nada", async () => {
      link();
      await download();
      expect(await screen.findByRole("alert")).toHaveTextContent("The QR code could not be downloaded. Check your connection and try again.");
      fetchMock.mockResolvedValue({ ok: false, status: 500 });
      await download();
      expect(await screen.findByRole("alert")).toBeInTheDocument();
      expect(saved).toEqual([]);
    });
  });

  it.each([["en", "Your link does not earn commission right now."], ["es", "Tu link no suma comisión por ahora."]] as const)(
    "si no está activa lo dice y no ofrece compartir (%s)", (locale, text) => {
      link({ active: false }, locale);
      expect(screen.getByText(text)).toBeInTheDocument();
      expect(screen.queryAllByRole("button")).toEqual([]);
      expect(screen.queryAllByRole("link")).toEqual([]);
      expect(document.querySelector("img")).toBeNull();
    },
  );
});
