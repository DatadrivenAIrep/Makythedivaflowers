import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useDashboardPolling } from "@/components/admin/dashboard/useDashboardPolling";

beforeEach(() => {
  vi.useFakeTimers();
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllEnvs(); });

it("polls queue + feed + attention on mount and every 20s", async () => {
  const fetchMock = vi.spyOn(global, "fetch").mockResolvedValue(
    new Response(JSON.stringify({ items: [], events: [], generatedAt: "x" }), { status: 200 }),
  );
  renderHook(() => useDashboardPolling({ intervalMs: 20_000 }));
  await act(async () => { await Promise.resolve(); });
  expect(fetchMock).toHaveBeenCalledTimes(3); // queue + feed + attention
  await act(async () => { vi.advanceTimersByTime(20_000); await Promise.resolve(); });
  expect(fetchMock).toHaveBeenCalledTimes(6);
});

it("pauses polling when document is hidden", async () => {
  const fetchMock = vi.spyOn(global, "fetch").mockResolvedValue(
    new Response(JSON.stringify({ items: [], events: [], generatedAt: "x" }), { status: 200 }),
  );
  renderHook(() => useDashboardPolling({ intervalMs: 20_000 }));
  await act(async () => { await Promise.resolve(); });
  expect(fetchMock).toHaveBeenCalledTimes(3);
  Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
  await act(async () => { vi.advanceTimersByTime(20_000); await Promise.resolve(); });
  expect(fetchMock).toHaveBeenCalledTimes(3); // no new calls
});

it("invokes onNewItem with attention ids appearing for the first time", async () => {
  const onNewItem = vi.fn();
  let attentionResp = { items: [] as { id: string }[], generatedAt: "x" };
  vi.spyOn(global, "fetch").mockImplementation((input) => {
    const url = String(input);
    if (url.includes("/attention")) return Promise.resolve(new Response(JSON.stringify(attentionResp), { status: 200 }));
    if (url.includes("/queue")) return Promise.resolve(new Response(JSON.stringify({ items: [], generatedAt: "x" }), { status: 200 }));
    return Promise.resolve(new Response(JSON.stringify({ events: [] }), { status: 200 }));
  });
  renderHook(() => useDashboardPolling({ intervalMs: 20_000, onNewItem }));
  await act(async () => { await Promise.resolve(); });
  attentionResp = { items: [{ id: "new1" }], generatedAt: "y" };
  await act(async () => { vi.advanceTimersByTime(20_000); await Promise.resolve(); });
  expect(onNewItem).toHaveBeenCalledWith(["new1"]);
});

it("asks for the local day on every round and exposes the count, null until it arrives", async () => {
  vi.stubEnv("TZ", "America/New_York");
  vi.setSystemTime(new Date("2026-05-26T01:30:00Z")); // 9:30 p.m. on the 25th
  const fetchMock = vi.spyOn(global, "fetch").mockImplementation(() => Promise.resolve(
    new Response(JSON.stringify({ items: [], events: [], generatedAt: "x", deliveriesToday: 2 }), { status: 200 }),
  ));
  const queueUrls = () => fetchMock.mock.calls.map(([u]) => String(u)).filter((u) => u.includes("/queue"));
  const { result } = renderHook(() => useDashboardPolling({ intervalMs: 20_000 }));
  expect(result.current.deliveriesToday).toBeNull();
  await act(async () => { await vi.advanceTimersByTimeAsync(0); });
  expect(queueUrls()).toEqual(["/api/admin/orders/queue?date=2026-05-25"]);
  expect(result.current.deliveriesToday).toBe(2);

  vi.setSystemTime(new Date("2026-05-26T04:00:10Z")); // past midnight, with the page still open
  await act(async () => { await vi.advanceTimersByTimeAsync(20_000); });
  expect(queueUrls().at(-1)).toBe("/api/admin/orders/queue?date=2026-05-26");
});
