// The print queue and the inquiries file share the order mirror's helper.
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import { closeDb } from "@/lib/db";
import type { Order } from "@/types/order";

let dir: string;
beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "diva-jsonq-"));
  vi.stubEnv("PRINT_QUEUE_FILE", path.join(dir, "print-queue.json"));
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(async () => {
  closeDb();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await fs.rm(dir, { recursive: true, force: true });
});

const order = (id: string) => ({ id }) as Order;

describe("print queue", () => {
  it("keeps every ticket enqueued at the same moment", async () => {
    const { enqueuePrintJob, __readAll } = await import("@/lib/print-queue");
    const ids = Array.from({ length: 20 }, (_, i) => `t${i}`);
    await Promise.all(ids.map((id) => enqueuePrintJob(order(id))));
    expect((await __readAll()).map((j) => j.orderId).sort()).toEqual([...ids].sort());
  });

  it("hands each ticket to one poll only, and loses none enqueued meanwhile", async () => {
    const { enqueuePrintJob, claimPendingJobs, __readAll } = await import("@/lib/print-queue");
    for (let i = 0; i < 4; i++) await enqueuePrintJob(order(`p${i}`));
    const [a, b] = await Promise.all([claimPendingJobs(2), claimPendingJobs(2), enqueuePrintJob(order("late"))]);
    expect(new Set([...a, ...b].map((j) => j.orderId)).size).toBe(4);
    expect((await __readAll()).find((j) => j.orderId === "late")?.status).toBe("pending");
  });

  it("prints again after a damaged file, which is kept aside", async () => {
    const { enqueuePrintJob, claimPendingJobs } = await import("@/lib/print-queue");
    await fs.writeFile(path.join(dir, "print-queue.json"), '[{"id":', "utf8");
    await enqueuePrintJob(order("n1"));
    expect((await claimPendingJobs(5)).map((j) => j.orderId)).toEqual(["n1"]);
    expect((await fs.readdir(dir)).some((f) => f.startsWith("print-queue.json.damaged-"))).toBe(true);
  });

  it("still reports a ticket it could not store", async () => {
    vi.stubEnv("PRINT_QUEUE_FILE", path.join(dir, "missing", "q.json"));
    const { enqueuePrintJob } = await import("@/lib/print-queue");
    await expect(enqueuePrintJob(order("x"))).rejects.toThrow();
  });
});

describe("inquiries", () => {
  it("keeps every inquiry sent at the same moment", async () => {
    vi.spyOn(process, "cwd").mockReturnValue(dir);
    vi.resetModules();
    const { saveInquiry } = await import("@/lib/inquiry-storage");
    const ids = Array.from({ length: 20 }, (_, i) => `q${i}`);
    await Promise.all(ids.map((id) => saveInquiry({ id, type: "newsletter", payload: {}, createdAt: "2026-01-01", ip: "0", locale: "en" })));
    const all = JSON.parse(await fs.readFile(path.join(dir, "pending-inquiries.json"), "utf8")) as { id: string }[];
    expect(all.map((r) => r.id).sort()).toEqual([...ids].sort());
  });
});

it("a symlinked file stays a symlink", async () => {
  const { updateJsonList } = await import("@/lib/json-file");
  const real = path.join(dir, "real.json");
  const link = path.join(dir, "link.json");
  await fs.writeFile(real, "[1]");
  await fs.symlink(real, link);
  await updateJsonList<number>(link, (all) => { all.push(2); });
  expect((await fs.lstat(link)).isSymbolicLink()).toBe(true);
  expect(JSON.parse(await fs.readFile(real, "utf8"))).toEqual([1, 2]);
});
