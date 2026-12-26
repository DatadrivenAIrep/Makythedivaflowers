import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import DashboardShell from "@/components/admin/dashboard/DashboardShell";

vi.mock("next-intl", () => ({
  useTranslations: () => (k: string, v?: Record<string, unknown>) => (v ? `${k}:${JSON.stringify(v)}` : k),
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/es/admin/dashboard" }));
vi.mock("@/components/nav/LocaleSwitcher", () => ({ LocaleSwitcher: () => <button>EN · ES</button> }));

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
    const events = screen.getByRole("link", { name: "nav_events" });
    expect(events).toHaveAttribute("href", "/es/admin/events");
    expect(screen.getByText("nav_pipeline").nextElementSibling).toBe(events);
  });
});
