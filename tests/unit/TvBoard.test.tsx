import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import TvBoard from "@/components/admin/tv/TvBoard";
import { POLL_INTERVAL_MS } from "@/components/admin/tv/tv-config";

afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

it.each([
  ["Funeraria · Ana Ejemplo · Funeraria Uno", "partner:fh_1:5165550130", "🔔 Nuevo mensaje · Ana Ejemplo · Funeraria Uno: ¿Llega hoy?"],
  ["SMS · Carla", "cus_1", "🔔 Nuevo SMS · Carla: ¿Llega hoy?"],
  ["SMS · Funeraria · Luz", "cus_2", "🔔 Nuevo SMS · Funeraria · Luz: ¿Llega hoy?"],
])("%s", async (label, conversationKey, said) => {
  vi.useFakeTimers();
  let items: unknown[] = [];
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({
    todo: [], enRuta: [], deliveredToday: 0, tomorrow: { total: 0, bySlot: {} }, paidEvents: [], attention: { items, counts: { total: items.length } },
  })));
  render(<TvBoard />);
  await act(async () => { await vi.advanceTimersByTimeAsync(0); });
  items = [{ kind: "sms", id: "sms:1", createdAt: "2027-01-05T15:00:00Z", label, preview: "¿Llega hoy?", count: 1, conversationKey }];
  await act(async () => { await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS); });
  expect(screen.getByText(said)).toBeInTheDocument();
});
