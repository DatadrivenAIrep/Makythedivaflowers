import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import PortalLoading from "@/app/[locale]/partners/loading";
import PortalPageLoading from "@/app/[locale]/partners/[slug]/loading";
import { PortalShell } from "@/components/partners/PortalShell";

const nav = vi.hoisted(() => ({ pathname: "", query: "", router: { push: vi.fn(), replace: vi.fn(), refresh: vi.fn() } }));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
  useSearchParams: () => new URLSearchParams(nav.query),
  useRouter: () => nav.router,
}));

const A = { slug: "alfa", name: "Alfa Funeral Home" };
const B = { slug: "beta", name: "Beta Funeral Home" };
const fetchMock = vi.fn();

beforeEach(() => {
  nav.pathname = "/en/partners/alfa";
  nav.query = "";
  Object.values(nav.router).forEach((f) => f.mockReset());
  fetchMock.mockReset().mockResolvedValue({ ok: true });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

function show(homes = [A], locale: "en" | "es" = "en") {
  return render(
    <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : es}>
      <PortalShell locale={locale} home={A} homes={homes} unread={{ count: 0, at: "2027-01-05T15:00:00.000Z" }}><p>contenido</p></PortalShell>
    </NextIntlClientProvider>,
  );
}

describe("PortalShell", () => {
  it("muestra la marca, la funeraria, el contenido y cómo llamar", () => {
    show();
    expect(screen.getByRole("banner")).toHaveTextContent("Maky The Diva Flowers");
    expect(screen.getByRole("banner")).toHaveTextContent(A.name);
    expect(within(screen.getByRole("main")).getByText("contenido")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "516 484 3456" })).toHaveAttribute("href", "tel:+15164843456");
  });

  it.each([
    ["", "Home"], ["/orders", "Orders"], ["/reports", "Reports"], ["/link", "My link"], ["/messages", "Messages"],
  ])("marca solo la sección abierta (%s)", (section, label) => {
    nav.pathname = `/en/partners/alfa${section}`;
    show();
    const links = within(screen.getByRole("navigation")).getAllByRole("link");
    expect(links.map((l) => [l.textContent, l.getAttribute("href")])).toEqual([
      ["Home", "/en/partners/alfa"], ["Orders", "/en/partners/alfa/orders"],
      ["Reports", "/en/partners/alfa/reports"], ["My link", "/en/partners/alfa/link"],
      ["Messages", "/en/partners/alfa/messages"],
    ]);
    expect(links.filter((l) => l.getAttribute("aria-current") === "page").map((l) => l.textContent)).toEqual([label]);
  });

  it("el selector sale solo con más de una funeraria y conserva la sección", async () => {
    nav.pathname = "/en/partners/alfa/orders";
    const { unmount } = show();
    expect(screen.queryByRole("combobox")).toBeNull();
    unmount();
    show([A, B]);
    const picker = screen.getByRole("combobox", { name: "Funeral home" });
    expect(picker).toHaveDisplayValue(A.name);
    await userEvent.selectOptions(picker, B.name);
    expect(nav.router.push).toHaveBeenCalledWith("/en/partners/beta/orders");
  });

  it("cambiar de idioma conserva la página y sus filtros", () => {
    nav.pathname = "/en/partners/alfa/orders";
    nav.query = "month=2027-01&status=void";
    show();
    expect(screen.getByRole("link", { name: "Español" })).toHaveAttribute(
      "href", "/es/partners/alfa/orders?month=2027-01&status=void",
    );
  });

  it("en español ofrece English", () => {
    nav.pathname = "/es/partners/alfa";
    show([A], "es");
    expect(screen.getByRole("link", { name: "English" })).toHaveAttribute("href", "/en/partners/alfa");
    expect(within(screen.getByRole("navigation")).getAllByRole("link").map((l) => l.textContent))
      .toEqual(["Inicio", "Pedidos", "Reportes", "Mi link", "Mensajes"]);
  });

  it("«Salir» cierra la sesión y lleva al acceso", async () => {
    show();
    await userEvent.dblClick(screen.getByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(nav.router.replace).toHaveBeenCalledWith("/en/partners"));
    expect(nav.router.refresh).toHaveBeenCalled();
    expect(fetchMock.mock.calls).toEqual([["/api/partners/sign-out", { method: "POST" }]]);
  });

  it.each([
    ["sin conexión", () => Promise.reject(new TypeError("Failed to fetch"))],
    ["con un fallo", () => Promise.resolve({ ok: false })],
  ])("«Salir» %s lo dice y no se va: la sesión sigue abierta", async (_name, outcome) => {
    fetchMock.mockImplementationOnce(outcome);
    show();
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("You are still signed in. Check your connection and try again.");
    expect(nav.router.replace).not.toHaveBeenCalled();
  });

  it("el aviso de que no se pudo salir no tapa nada y se puede cerrar", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false });
    show();
    const signOut = screen.getByRole("button", { name: "Sign out" });
    await userEvent.click(signOut);
    expect((await screen.findByRole("alert")).className).not.toMatch(/fixed|absolute/);
    await userEvent.click(screen.getByRole("button", { name: "Close this message" }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(signOut).toHaveFocus();
  });

  it.each([
    ["el acceso", PortalLoading], ["cada sección", PortalPageLoading],
  ])("mientras llega %s lo dice, en su idioma", (_name, Loading) => {
    render(<NextIntlClientProvider locale="es" messages={es}><Loading /></NextIntlClientProvider>);
    expect(screen.getByRole("status")).toHaveTextContent("Un momento…");
  });
});
