import { it, expect, beforeEach, afterEach, vi } from "vitest";
import { closeDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { createInquiry } from "@/lib/inquiry-storage-db";
import { getAttention } from "@/lib/attention";
import { buildTvBoard } from "@/lib/tv-board";
import { NOW, sentRequest } from "../helpers/partner-request";

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  runMigrations();
  vi.useFakeTimers().setSystemTime(new Date("2026-05-25T14:00:00Z"));
});
afterEach(() => { vi.useRealTimers(); closeDb(); vi.unstubAllEnvs(); });

it("embeds the attention snapshot in the board response", async () => {
  createInquiry({ id: "c1", type: "contact", contactName: "Luis", contactEmail: "l@x.com", contactPhone: "", sourceChannel: "web" });
  const board = await buildTvBoard(new Date("2026-05-25T14:00:00Z"));
  expect(board.attention.counts.contacts).toBe(1);
  expect(board.attention.counts.total).toBe(1);
});

it("leaves out what a funeral home's families have not paid, both in the list and in the total", async () => {
  vi.setSystemTime(NOW);
  sentRequest({ date: "2027-01-05" });
  createInquiry({ id: "c1", type: "contact", contactName: "Luis", contactEmail: "l@x.com", contactPhone: "", sourceChannel: "web" });
  expect((await getAttention()).counts).toMatchObject({ partnerRequests: 1, total: 2 });
  const { attention, todo } = await buildTvBoard(NOW);
  expect(attention.items.map((i) => i.id)).toEqual(["c1"]);
  expect(attention.counts).toEqual({ orders: 0, inquiries: 0, contacts: 1, sms: 0, partnerRequests: 0, total: 1 });
  expect(todo).toEqual([]);
});
