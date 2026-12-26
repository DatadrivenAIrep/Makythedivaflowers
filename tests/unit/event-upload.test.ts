// @vitest-environment node
import { describe, it, expect, vi, afterEach } from "vitest";
import { CLIENT_MAX_BYTES, prepareEventPhoto, uploadEventFile } from "@/lib/client/event-upload";
import { MAX_BYTES } from "@/lib/event-files";

type Call = { url: string; method: string; body: unknown };
type Answer = Response | Error;

const MB = 1_000_000;
const stored = { id: "ef_1", kind: "video" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const begun = () => json({ uploadId: "up_1", chunkBytes: 4 * MB }, 201);
const part = () => json({ receivedBytes: 1 });
const done = () => json({ file: stored, url: "/x" }, 201);

function stubFetch(...answers: Answer[]) {
  const calls: Call[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, method: init.method!, body: init.body });
    const answer = answers.shift();
    if (!answer) throw new Error("unexpected request");
    if (answer instanceof Error) throw answer;
    return answer;
  }));
  return calls;
}

const parts = (calls: Call[]) =>
  calls.filter((c) => c.method === "PUT").map((c) => [c.url.split("?")[1], (c.body as Blob).size]);

const upload = (extra: Partial<Parameters<typeof uploadEventFile>[0]> = {}) =>
  uploadEventFile({
    eventId: "ev_1", kind: "video", originalName: "baile.mp4",
    file: new Blob([new Uint8Array(9 * MB)], { type: "video/mp4" }), ...extra,
  });

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("uploadEventFile", () => {
  it("keeps the same size limits as the server", () => {
    expect(CLIENT_MAX_BYTES).toEqual(MAX_BYTES);
  });

  it("sends the file in parts, in order, then completes", async () => {
    const calls = stubFetch(begun(), part(), part(), part(), done());
    const progress: number[] = [];
    const result = await upload({ itemId: "ei_1", onProgress: (p) => progress.push(p.sentBytes) });
    expect(result).toEqual({ ok: true, file: stored });
    expect(calls[0].url).toBe("/api/admin/events/ev_1/files/uploads");
    expect(JSON.parse(calls[0].body as string)).toEqual({
      kind: "video", itemId: "ei_1", mime: "video/mp4", originalName: "baile.mp4", totalBytes: 9 * MB,
    });
    expect(parts(calls)).toEqual([["index=0", 4 * MB], ["index=1", 4 * MB], ["index=2", MB]]);
    expect(calls[4]).toMatchObject({ url: "/api/admin/events/ev_1/files/uploads/up_1", method: "POST" });
    expect(progress).toEqual([4 * MB, 8 * MB, 9 * MB]);
  });

  it("resends the same part after a 500 or a network error, waiting longer each time", async () => {
    vi.useFakeTimers();
    const calls = stubFetch(begun(), part(), json({}, 500), new TypeError("offline"), json({}, 502), part(), part(), done());
    const running = upload();
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(999);
    expect(calls).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls).toHaveLength(4);
    await vi.advanceTimersByTimeAsync(2000);
    expect(calls).toHaveLength(5);
    await vi.advanceTimersByTimeAsync(4000);
    expect((await running).ok).toBe(true);
    expect(parts(calls).map(([index]) => index)).toEqual(["index=0", "index=1", "index=1", "index=1", "index=1", "index=2"]);
  });

  it("gives up after three retries of a part", async () => {
    vi.useFakeTimers();
    const calls = stubFetch(begun(), ...[1, 2, 3, 4].map(() => json({}, 500)));
    const running = upload();
    await vi.advanceTimersByTimeAsync(7000);
    expect(await running).toEqual({ ok: false, error: "network" });
    expect(calls).toHaveLength(5);
  });

  it("aborts with the server's error on a 4xx, without retrying", async () => {
    let calls = stubFetch(json({ error: "event_full" }, 413));
    expect(await upload()).toEqual({ ok: false, error: "event_full" });
    expect(parts(calls)).toEqual([]);
    calls = stubFetch(begun(), json({ error: "out_of_order" }, 409));
    expect(await upload()).toEqual({ ok: false, error: "out_of_order" });
    expect(calls).toHaveLength(2);
  });

  it("refuses a file over its limit before any request", async () => {
    const calls = stubFetch();
    const file = new Blob([new Uint8Array(8 * MB + 1)], { type: "image/jpeg" });
    expect(await upload({ kind: "photo", file })).toEqual({ ok: false, error: "too_large" });
    expect(calls).toEqual([]);
  });

  it("retries completing, and reads a 404 on a retry as already done", async () => {
    vi.useFakeTimers();
    const calls = stubFetch(begun(), part(), part(), part(), new TypeError("offline"), json({ error: "not_found" }, 404));
    const running = upload();
    await vi.advanceTimersByTimeAsync(1000);
    expect(await running).toEqual({ ok: false, error: "already_completed" });
    expect(calls).toHaveLength(6);
  });

  it("reports a 404 on the first completion as an error", async () => {
    stubFetch(begun(), part(), part(), part(), json({ error: "not_found" }, 404));
    expect(await upload()).toEqual({ ok: false, error: "not_found" });
  });

  it("stops when cancelled, also while waiting to retry", async () => {
    vi.useFakeTimers();
    const calls = stubFetch(begun(), json({}, 500));
    const controller = new AbortController();
    const running = upload({ signal: controller.signal });
    await vi.advanceTimersByTimeAsync(0);
    controller.abort();
    expect(await running).toEqual({ ok: false, error: "cancelled" });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(calls).toHaveLength(2);
  });
});

describe("prepareEventPhoto", () => {
  function stubCanvas() {
    const ctx = { fillStyle: "", fillRect: vi.fn(), drawImage: vi.fn() };
    const canvas = {
      width: 0, height: 0, getContext: () => ctx,
      toBlob: vi.fn((done: (b: Blob) => void, type: string) => done(new Blob(["x"], { type }))),
    };
    vi.stubGlobal("document", { createElement: () => canvas });
    return { ctx, canvas };
  }

  it("shrinks the long side to 2000 px as a JPEG on white", async () => {
    const { ctx, canvas } = stubCanvas();
    const close = vi.fn();
    vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 4000, height: 3000, close })));
    const out = await prepareEventPhoto(new File(["x"], "plano.png", { type: "image/png" }));
    expect(out.ok && out.blob.type).toBe("image/jpeg");
    expect([canvas.width, canvas.height]).toEqual([2000, 1500]);
    expect(canvas.toBlob).toHaveBeenCalledWith(expect.any(Function), "image/jpeg", 0.85);
    expect(ctx.fillRect).toHaveBeenCalledWith(0, 0, 2000, 1500);
    expect(close).toHaveBeenCalled();
  });

  it("says so when the browser cannot decode the image", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn(async () => { throw new Error("InvalidStateError"); }));
    expect(await prepareEventPhoto(new File(["x"], "a.heic", { type: "image/heic" })))
      .toEqual({ ok: false, error: "cannot_decode" });
  });
});
