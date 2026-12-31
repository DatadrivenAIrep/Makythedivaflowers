import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import LedgerFilters, { activePeriod } from "@/components/admin/dashboard/LedgerFilters";

vi.mock("next-intl", () => ({
  useTranslations: () => (k: string) => k,
  useLocale: () => "es",
}));

it("emits q on text input change after debounce", () => {
  vi.useFakeTimers();
  try {
    const onChange = vi.fn();
    render(<LedgerFilters value={{}} onChange={onChange} />);
    fireEvent.change(screen.getByPlaceholderText("search_placeholder"), { target: { value: "Maria" } });
    expect(onChange).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(350); });
    expect(onChange).toHaveBeenCalledWith({ q: "Maria" });
  } finally {
    vi.useRealTimers();
  }
});

it("toggles a date-range chip", () => {
  const onChange = vi.fn();
  render(<LedgerFilters value={{}} onChange={onChange} />);
  fireEvent.click(screen.getByRole("button", { name: /^7d$/ }));
  const call = onChange.mock.calls[0][0];
  expect(call.from).toBeTruthy();
  expect(call.to).toBeTruthy();
});

it("ticks a paymentStatus in its list", () => {
  const onChange = vi.fn();
  render(<LedgerFilters value={{}} onChange={onChange} />);
  fireEvent.click(screen.getByRole("button", { name: "payment" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "payment_status.paid" }));
  expect(onChange).toHaveBeenCalledWith({ paymentStatus: ["paid"] });
});

it("each filter says what it has chosen, and can be removed whole", () => {
  const onChange = vi.fn();
  render(<LedgerFilters value={{ paymentStatus: ["paid"], q: "Maria" }} onChange={onChange} />);
  fireEvent.click(screen.getByRole("button", { name: "payment: payment_status.paid" }));
  fireEvent.click(screen.getByRole("button", { name: "remove_filter" }));
  expect(onChange).toHaveBeenCalledWith({ q: "Maria", paymentStatus: undefined });
});

it.each([["date_today", "today"], ["7d", "7d"], ["30d", "30d"], ["90d", "90d"]])("%s stays marked once chosen", (name, id) => {
  const onChange = vi.fn();
  const { rerender } = render(<LedgerFilters value={{}} onChange={onChange} />);
  expect(screen.getByRole("button", { name })).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(screen.getByRole("button", { name }));
  const chosen = onChange.mock.calls[0][0];
  expect(activePeriod(chosen)).toBe(id);
  rerender(<LedgerFilters value={chosen} onChange={onChange} />);
  expect(screen.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
});

it("no period is marked for a range that doesn't end today, or isn't a date", () => {
  expect(activePeriod({ from: "2026-01-01T05:00:00.000Z", to: "2026-01-08T04:59:59.999Z" }, new Date("2026-02-01T12:00:00Z"))).toBeNull();
  expect(activePeriod({ from: "ayer", to: "hoy" })).toBeNull();
  expect(activePeriod({})).toBeNull();
});

it("«clear filters» shows with any filter on, and clears them all", () => {
  const onChange = vi.fn();
  const { rerender } = render(<LedgerFilters value={{ showHidden: true }} onChange={onChange} />);
  expect(screen.queryByRole("button", { name: "clear_filters" })).toBeNull();
  rerender(<LedgerFilters value={{ from: "2026-01-01T05:00:00.000Z" }} onChange={onChange} />);
  fireEvent.click(screen.getByRole("button", { name: "clear_filters" }));
  expect(onChange).toHaveBeenCalledWith({});
});

it("the server marks no period: its day may not be the shop's, and the browser would not fix it", () => {
  const to = new Date(); to.setHours(23, 59, 59, 999);
  const value = { from: new Date(Date.now() - 30 * 86_400_000).toISOString(), to: to.toISOString() };
  expect(renderToString(<LedgerFilters value={value} onChange={() => {}} />)).not.toContain('aria-pressed="true"');
  render(<LedgerFilters value={value} onChange={() => {}} />);
  expect(screen.getByRole("button", { name: "30d" })).toHaveAttribute("aria-pressed", "true");
});

it("filters by the funeral-home source", () => {
  const onChange = vi.fn();
  render(<LedgerFilters value={{}} onChange={onChange} />);
  fireEvent.click(screen.getByRole("button", { name: "source" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "source_funeral_home" }));
  expect(onChange).toHaveBeenCalledWith({ source: ["funeral-home"] });
});
