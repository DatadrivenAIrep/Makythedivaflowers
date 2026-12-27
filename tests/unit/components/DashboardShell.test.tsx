import { beforeEach, describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import DashboardShell from "@/components/admin/dashboard/DashboardShell";

vi.mock("next-intl", () => ({
  useTranslations: () => (k: string, v?: Record<string, unknown>) => (v ? `${k}:${JSON.stringify(v)}` : k),
}));
let pathname = "/es/admin/dashboard";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));
vi.mock("@/components/nav/LocaleSwitcher", () => ({ LocaleSwitcher: () => <button>EN · ES</button> }));

beforeEach(() => { pathname = "/es/admin/dashboard"; });
const more = () => screen.getByRole("button", { name: /nav_more/ });

describe("DashboardShell", () => {
  it("renders translated nav keys + the locale toggle", () => {
    render(<DashboardShell locale="es"><div>content</div></DashboardShell>);
    expect(screen.getByText("nav_bandeja")).toBeInTheDocument();
    expect(screen.getByText("nav_ledger")).toBeInTheDocument();
    expect(screen.getByText("EN · ES")).toBeInTheDocument();
  });

  it("badges the Mensajes tab with the unread SMS count", () => {
    render(<DashboardShell locale="es" smsUnread={3}><div /></DashboardShell>);
    expect(screen.getByLabelText('sms_unread_badge:{"count":3}')).toHaveTextContent("3");
  });

  it("shows no badge when every SMS is read", () => {
    render(<DashboardShell locale="es" smsUnread={0}><div /></DashboardShell>);
    expect(screen.queryByLabelText(/sms_unread_badge/)).toBeNull();
  });

  it("marks the current section so the tab row can keep it in view", () => {
    render(<DashboardShell locale="es"><div>content</div></DashboardShell>);
    expect(screen.getByText("nav_bandeja")).toHaveAttribute("aria-current", "page");
    expect(screen.getByText("nav_ledger")).not.toHaveAttribute("aria-current");
    fireEvent.click(more());
    expect(screen.getByText("nav_accounts")).not.toHaveAttribute("aria-current");
  });

  it("pins new order outside the scrolling tab row", () => {
    render(<DashboardShell locale="es"><div>content</div></DashboardShell>);
    const newOrder = screen.getByRole("link", { name: "nav_new_order" });
    expect(newOrder).toHaveAttribute("href", "/es/admin/intake");
    expect(screen.getByRole("navigation")).not.toContainElement(newOrder);
  });

  it("opens the loyalty panel in its own tab, from the section row", () => {
    render(<DashboardShell locale="es"><div>content</div></DashboardShell>);
    const loyalty = screen.getByRole("link", { name: "nav_loyalty" });
    // The panel refuses to be framed and only allows the camera on its own origin.
    expect(loyalty).toHaveAttribute("href", "/club/panel");
    expect(loyalty).toHaveAttribute("target", "_blank");
    expect(loyalty.getAttribute("rel")).toContain("noopener");
    expect(screen.getByRole("navigation")).toContainElement(loyalty);
  });

  it("names the refresh button even when its label is hidden on phones", () => {
    render(<DashboardShell locale="es" onRefresh={() => {}}><div>content</div></DashboardShell>);
    expect(screen.getByRole("button", { name: "refresh" })).toBeInTheDocument();
  });

  it("links to the events board right after the pipeline", () => {
    render(<DashboardShell locale="es"><div>content</div></DashboardShell>);
    fireEvent.click(more());
    const events = screen.getByRole("link", { name: "nav_events" });
    expect(events).toHaveAttribute("href", "/es/admin/events");
    expect(screen.getByText("nav_pipeline").nextElementSibling).toBe(events);
  });

  it("opens «Más», leads to its sections, and Escape closes it and gives the focus back", () => {
    render(<DashboardShell locale="es"><div /></DashboardShell>);
    expect(more()).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("link", { name: "nav_cash_close" })).toBeNull();
    fireEvent.click(more());
    expect(screen.getByRole("link", { name: "nav_cash_close" })).toHaveAttribute("href", "/es/admin/dashboard/cierre");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(more()).toHaveAttribute("aria-expanded", "false");
    expect(more()).toHaveFocus();
  });

  it("closes «Más» on a tap outside and on choosing", () => {
    render(<DashboardShell locale="es"><p>outside</p></DashboardShell>);
    fireEvent.click(more());
    fireEvent.pointerDown(screen.getByText("outside"));
    expect(more()).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(more());
    const promos = screen.getByRole("link", { name: "nav_promos" });
    promos.addEventListener("click", (e) => e.preventDefault()); // jsdom can't navigate
    fireEvent.click(promos);
    expect(more()).toHaveAttribute("aria-expanded", "false");
  });

  it("names and marks the current section when it lives under «Más»", () => {
    pathname = "/es/admin/dashboard/cierre";
    render(<DashboardShell locale="es"><div /></DashboardShell>);
    expect(more()).toHaveTextContent("nav_more · nav_cash_close");
    fireEvent.click(more());
    expect(screen.getByRole("link", { name: "nav_cash_close" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByText("nav_bandeja")).not.toHaveAttribute("aria-current");
  });

  it("keeps «Más» out of the scrolling row, so it is never cut off", () => {
    render(<DashboardShell locale="es"><div /></DashboardShell>);
    expect(screen.getByTestId("tab-row")).not.toContainElement(more());
    expect(screen.getByRole("navigation")).toContainElement(more());
  });

  it("marks settings as current for the catalog prices too", () => {
    pathname = "/es/admin/products";
    render(<DashboardShell locale="es"><div /></DashboardShell>);
    expect(screen.getByRole("link", { name: "nav_settings" })).toHaveAttribute("aria-current", "page");
  });
});
