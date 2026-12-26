// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { closeDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { MAX_BYTES, MAX_CHUNK_BYTES, listEventFiles, type EventFileKind } from "@/lib/event-files";
import { createEvent } from "@/lib/event-storage";

const requireAdminMock = vi.fn();
vi.mock("@/lib/admin-auth", () => ({ requireAdmin: (...a: unknown[]) => requireAdminMock(...a) }));

import { POST as BEGIN } from "@/app/api/admin/events/[id]/files/uploads/route";
import { PUT as CHUNK, POST as COMPLETE } from "@/app/api/admin/events/[id]/files/uploads/[uploadId]/route";
import { DELETE as REMOVE } from "@/app/api/admin/events/[id]/files/[fileId]/route";
import { GET as SERVE } from "@/app/api/admin/event-files/[token]/route";

let dir: string;
let eventId: string;

/** 100 distinct bytes behind a JPEG signature, so a wrong slice is visible. */
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, ...Array.from({ length: 96 }, (_, i) => i)]);
const PDF = Buffer.from("%PDF-1.7 plano del salon");

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "aef-"));
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("EVENT_FILES_DIR", dir);
  runMigrations();
  eventId = createEvent({ name: "Boda Ana", type: "wedding" }).id;
  requireAdminMock.mockReset().mockReturnValue(true);
});
afterEach(() => {
  closeDb();
  vi.unstubAllEnvs();
  fs.rmSync(dir, { recursive: true, force: true });
});

const meta = (over: Record<string, unknown> = {}) => ({
  kind: "photo", mime: "image/jpeg", originalName: "foto.jpg", totalBytes: JPEG.length, ...over,
});

const begin = (body: unknown, event = eventId) =>
  BEGIN(
    new Request("http://x", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }),
    { params: Promise.resolve({ id: event }) },
  );

const uploadCtx = (uploadId: string, event = eventId) => ({ params: Promise.resolve({ id: event, uploadId }) });

const chunk = (
  uploadId: string,
  index: number | string,
  data: Buffer,
  { event = eventId, headers }: { event?: string; headers?: Record<string, string> } = {},
) =>
  CHUNK(
    new Request(`http://x/u?index=${index}`, { method: "PUT", body: new Uint8Array(data), headers }),
    uploadCtx(uploadId, event),
  );

const complete = (uploadId: string, event = eventId) =>
  COMPLETE(new Request("http://x", { method: "POST" }), uploadCtx(uploadId, event));

const remove = (fileId: string, event = eventId) =>
  REMOVE(new Request("http://x", { method: "DELETE" }), { params: Promise.resolve({ id: event, fileId }) });

const serve = (token: string, { range, query = "" }: { range?: string; query?: string } = {}) =>
  SERVE(new Request(`http://x/f${query}`, { headers: range ? { range } : undefined }), {
    params: Promise.resolve({ token }),
  });

async function start(over: Record<string, unknown> = {}): Promise<string> {
  const res = await begin(meta(over));
  expect(res.status).toBe(201);
  return (await res.json()).uploadId;
}

async function upload(data: Buffer = JPEG, over: { kind?: EventFileKind; mime?: string; originalName?: string } = {}) {
  const uploadId = await start({ totalBytes: data.length, ...over });
  expect((await chunk(uploadId, 0, data)).status).toBe(200);
  const res = await complete(uploadId);
  expect(res.status).toBe(201);
  return (await res.json()) as { file: { id: string; token: string }; url: string };
}

const bytes = async (res: Response) => Buffer.from(await res.arrayBuffer());

describe("subida por partes", () => {
  it("begins, takes two parts, completes and serves the same bytes back", async () => {
    const begun = await begin(meta());
    expect(begun.status).toBe(201);
    const { uploadId, chunkBytes } = await begun.json();
    expect(chunkBytes).toBe(4_000_000);

    const first = await chunk(uploadId, 0, JPEG.subarray(0, 40));
    expect(await first.json()).toEqual({ receivedBytes: 40 });
    const second = await chunk(uploadId, 1, JPEG.subarray(40));
    expect(await second.json()).toEqual({ receivedBytes: 100 });

    const done = await complete(uploadId);
    expect(done.status).toBe(201);
    const { file, url } = await done.json();
    expect(file).toMatchObject({ eventId, kind: "photo", bytes: 100, originalName: "foto.jpg" });
    expect(url).toBe(`/api/admin/event-files/${file.token}`);

    const res = await serve(file.token);
    expect(res.status).toBe(200);
    expect(await bytes(res)).toEqual(JPEG);
  });

  it("answers 401 without a session on every route and touches nothing", async () => {
    const { file } = await upload();
    const pending = await start();
    requireAdminMock.mockReturnValue(false);
    const responses = [
      await begin(meta()),
      await chunk(pending, 0, JPEG),
      await complete(pending),
      await remove(file.id),
      await serve(file.token),
    ];
    for (const res of responses) {
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: "unauthorized" });
    }
    expect(listEventFiles(eventId)).toHaveLength(1);
  });

  it.each([
    ["not JSON", "{"],
    ["an unknown kind", meta({ kind: "audio" })],
    ["no name", meta({ originalName: "   " })],
    ["a name over 200 characters", meta({ originalName: "a".repeat(201) })],
    ["zero bytes", meta({ totalBytes: 0 })],
    ["a fractional size", meta({ totalBytes: 1.5 })],
    ["a non-string itemId", meta({ itemId: 7 })],
  ])("rejects a begin with %s", async (_label, body) => {
    const res = await begin(body);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "invalid" });
  });

  it.each([
    [400, "bad_type", { mime: "image/svg+xml" }],
    [413, "too_large", { totalBytes: MAX_BYTES.photo + 1 }],
    [404, "not_found", { itemId: "nope" }],
  ])("answers %i for %s at begin", async (status, error, over) => {
    const res = await begin(meta(over));
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error });
  });

  it("answers 413 when storage is full", async () => {
    vi.stubEnv("EVENT_FILES_MAX_BYTES", "10");
    const res = await begin(meta());
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ error: "storage_full" });
  });

  it("answers 409 for a part out of order", async () => {
    const res = await chunk(await start(), 3, JPEG);
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "out_of_order" });
  });

  it.each(["", "-1", "1.5", "a"])("rejects the part index %j", async (index) => {
    const res = await chunk(await start(), index, JPEG);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "invalid" });
  });

  it("rejects a declared oversized part without reading it", async () => {
    const uploadId = await start();
    const request = new Request("http://x/u?index=0", {
      method: "PUT",
      body: new Uint8Array(JPEG),
      headers: { "content-length": String(MAX_CHUNK_BYTES + 1) },
    });
    const read = vi.spyOn(request, "arrayBuffer");
    const res = await CHUNK(request, uploadCtx(uploadId));
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ error: "too_large" });
    expect(read).not.toHaveBeenCalled();
  });

  it("rejects an oversized part that declared no length", async () => {
    const uploadId = await start({ kind: "video", mime: "video/mp4", totalBytes: MAX_CHUNK_BYTES * 2 });
    const res = await chunk(uploadId, 0, Buffer.alloc(MAX_CHUNK_BYTES + 1));
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ error: "too_large" });
  });

  it("answers 400 when completing before all bytes arrived", async () => {
    const res = await complete(await start());
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "size_mismatch" });
  });

  it("answers 404 for an upload used through another event", async () => {
    const other = createEvent({ name: "Otra", type: "event" }).id;
    const uploadId = await start();
    expect((await chunk(uploadId, 0, JPEG, { event: other })).status).toBe(404);
    expect((await chunk(uploadId, 0, JPEG)).status).toBe(200);
    expect((await complete(uploadId, other)).status).toBe(404);
    expect(listEventFiles(eventId)).toHaveLength(0);
    expect((await complete(uploadId)).status).toBe(201);
  });
});

describe("entrega de archivos", () => {
  it("sends the headers of an inline photo, including nosniff", async () => {
    const { file } = await upload();
    const res = await serve(file.token);
    expect(Object.fromEntries(res.headers)).toEqual({
      "accept-ranges": "bytes",
      "cache-control": "private, max-age=3600",
      "content-disposition": "inline",
      "content-length": "100",
      "content-type": "image/jpeg",
      "x-content-type-options": "nosniff",
    });
  });

  it.each([
    ["bytes=0-9", 0, 9],
    ["bytes=90-", 90, 99],
    ["bytes=-5", 95, 99],
  ])("answers 206 for %s", async (range, from, to) => {
    const { file } = await upload();
    const res = await serve(file.token, { range });
    expect(res.status).toBe(206);
    expect(res.headers.get("content-range")).toBe(`bytes ${from}-${to}/100`);
    expect(res.headers.get("content-length")).toBe(String(to - from + 1));
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(await bytes(res)).toEqual(JPEG.subarray(from, to + 1));
  });

  it("answers 416 for a range past the end", async () => {
    const { file } = await upload();
    const res = await serve(file.token, { range: "bytes=999999-" });
    expect(res.status).toBe(416);
    expect(res.headers.get("content-range")).toBe("bytes */100");
  });

  it("serves the whole file for a multi-range request", async () => {
    const { file } = await upload();
    const res = await serve(file.token, { range: "bytes=0-1,5-6" });
    expect(res.status).toBe(200);
    expect(await bytes(res)).toEqual(JPEG);
  });

  it("always sends a PDF as an attachment", async () => {
    const { file } = await upload(PDF, { kind: "floorplan", mime: "application/pdf", originalName: "plano.pdf" });
    const res = await serve(file.token);
    expect(res.headers.get("content-disposition")).toBe(
      "attachment; filename=\"plano.pdf\"; filename*=UTF-8''plano.pdf",
    );
    await res.arrayBuffer();
  });

  it("sends a photo as an attachment with download=1", async () => {
    const { file } = await upload();
    const res = await serve(file.token, { query: "?download=1" });
    expect(res.headers.get("content-disposition")).toBe(
      "attachment; filename=\"foto.jpg\"; filename*=UTF-8''foto.jpg",
    );
    await res.arrayBuffer();
  });

  it("keeps the header whole with quotes, newlines and non-ASCII in the name", async () => {
    const { file } = await upload(JPEG, { originalName: "a\"b\\\r\nX-Evil: 1 (ñ)'*.jpg" });
    const res = await serve(file.token, { query: "?download=1" });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-disposition")).toBe(
      "attachment; filename=\"abX-Evil: 1 ()'*.jpg\"; " +
        "filename*=UTF-8''a%22b%5C%0D%0AX-Evil%3A%201%20%28%C3%B1%29%27%2A.jpg",
    );
    expect(res.headers.get("x-evil")).toBeNull();
    await res.arrayBuffer();
  });

  it("falls back to a generic name, even when truncation split a character", async () => {
    // 199 + a two-unit emoji: storage cuts the name at 200 units, leaving half of it.
    const { file } = await upload(JPEG, { originalName: "ñ".repeat(199) + "🌹" });
    const res = await serve(file.token, { query: "?download=1" });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-disposition")).toContain('filename="archivo"; ');
    await res.arrayBuffer();
  });

  it("answers 404 for an unknown token", async () => {
    for (const token of ["0".repeat(32), "../etc/passwd"]) {
      expect((await serve(token)).status).toBe(404);
    }
  });
});

describe("borrado", () => {
  it("does not delete a file through another event", async () => {
    const other = createEvent({ name: "Otra", type: "event" }).id;
    const { file } = await upload();
    const res = await remove(file.id, other);
    expect(await res.json()).toEqual({ deleted: false });
    const still = await serve(file.token);
    expect(still.status).toBe(200);
    expect(await bytes(still)).toEqual(JPEG);
  });

  it("deletes the event's own file", async () => {
    const { file } = await upload();
    expect(await (await remove(file.id)).json()).toEqual({ deleted: true });
    expect((await serve(file.token)).status).toBe(404);
  });
});
