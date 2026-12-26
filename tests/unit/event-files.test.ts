// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { applyEventOp, createEvent } from "@/lib/event-storage";
import {
  MAX_BYTES, MAX_CHUNK_BYTES, MAX_EVENT_BYTES,
  appendChunk, beginUpload, cleanStaleUploads, completeUpload, deleteEventFile, detachEventFiles,
  detachItemFiles, getEventFileByToken, getUploadEventId, globalMaxBytes, listEventFiles, storageUsage, unlinkFiles,
  type EventFileKind,
} from "@/lib/event-files";

let dir: string;
let eventId: string;

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(60, 7)]);

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "ef-"));
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("EVENT_FILES_DIR", dir);
  runMigrations();
  eventId = createEvent({ name: "Boda Ana", type: "wedding" }).id;
});
afterEach(() => {
  closeDb();
  vi.unstubAllEnvs();
  fs.rmSync(dir, { recursive: true, force: true });
});

it("keeps the files beside the database, which outlives a deploy, when no folder is set", () => {
  vi.stubEnv("EVENT_FILES_DIR", "");
  // The connection is already open, so only the folder is taken from here.
  vi.stubEnv("SQLITE_FILE", path.join(dir, "diva-data", "diva.sqlite"));
  const file = upload();
  expect(fs.readFileSync(path.join(dir, "diva-data", "event-files", file.token))).toEqual(JPEG);
});

function begin(over: Partial<Parameters<typeof beginUpload>[0]> = {}) {
  return beginUpload({
    eventId, kind: "photo", mime: "image/jpeg", originalName: "foto.jpg", totalBytes: JPEG.length, ...over,
  });
}

function start(over: Partial<Parameters<typeof beginUpload>[0]> = {}): string {
  const r = begin(over);
  if (!r.ok) throw new Error(r.error);
  return r.uploadId;
}

function upload(over: Partial<Parameters<typeof beginUpload>[0]> = {}, data: Buffer = JPEG) {
  const id = start({ totalBytes: data.length, ...over });
  appendChunk(id, 0, data);
  const r = completeUpload(id);
  if (!r.ok) throw new Error(r.error);
  return r.file;
}

function addItem(targetEventId = eventId): string {
  const section = getDb()
    .prepare("SELECT id FROM event_sections WHERE event_id = ? ORDER BY position LIMIT 1")
    .get(targetEventId) as { id: string };
  const r = applyEventOp(targetEventId, { op: "item.add", sectionId: section.id, name: "Centro" });
  if (!r.ok) throw new Error(r.error);
  return r.sheet.sections[0].items.at(-1)!.id;
}

/** Every file below the storage directory, relative to it. */
function diskFiles(): string[] {
  return (fs.readdirSync(dir, { recursive: true }) as string[])
    .filter((f) => fs.statSync(path.join(dir, f)).isFile())
    .sort();
}

describe("subida por partes", () => {
  it("sube en tres partes y el archivo final es idéntico", () => {
    const parts = [JPEG.subarray(0, 10), JPEG.subarray(10, 40), JPEG.subarray(40)];
    const id = start({ originalName: `  ${"a".repeat(250)}  ` });
    let received = 0;
    parts.forEach((part, i) => {
      received += part.length;
      expect(appendChunk(id, i, part)).toEqual({ ok: true, receivedBytes: received });
    });
    const r = completeUpload(id);
    if (!r.ok) throw new Error(r.error);
    expect(r.file).toMatchObject({ eventId, itemId: null, kind: "photo", mime: "image/jpeg", bytes: JPEG.length });
    expect(r.file.originalName).toBe("a".repeat(200));
    expect(r.file.token).toMatch(/^[a-f0-9]{32}$/);
    expect(diskFiles()).toEqual([r.file.token]);
    const found = getEventFileByToken(r.file.token);
    expect(found?.path).toBe(path.join(dir, r.file.token));
    expect(found?.file).toEqual(r.file);
    expect(fs.readFileSync(found!.path).equals(JPEG)).toBe(true);
    expect(listEventFiles(eventId)).toEqual([r.file]);
    expect(completeUpload(id)).toEqual({ ok: false, error: "not_found" });
  });

  it("reenviar la última parte no duplica bytes", () => {
    const id = start();
    const a = JPEG.subarray(0, 20);
    appendChunk(id, 0, a);
    expect(appendChunk(id, 0, a)).toMatchObject({ ok: true, receivedBytes: a.length });
    expect(fs.statSync(path.join(dir, "tmp", `${id}.part`)).size).toBe(a.length);
  });

  it("una parte adelantada es out_of_order", () => {
    const id = start();
    expect(appendChunk(id, 1, JPEG)).toEqual({ ok: false, error: "out_of_order" });
    expect(appendChunk(id, -1, JPEG)).toEqual({ ok: false, error: "out_of_order" });
    expect(diskFiles()).toEqual([]);
  });

  it("rechaza partes vacías, gigantes o que exceden el total", () => {
    const id = start();
    expect(appendChunk(id, 0, Buffer.alloc(0))).toEqual({ ok: false, error: "size_mismatch" });
    expect(appendChunk(id, 0, Buffer.alloc(JPEG.length + 1))).toEqual({ ok: false, error: "too_large" });
    const big = start({ kind: "video", mime: "video/mp4", totalBytes: MAX_CHUNK_BYTES * 2 });
    expect(appendChunk(big, 0, Buffer.alloc(MAX_CHUNK_BYTES + 1))).toEqual({ ok: false, error: "too_large" });
    expect(diskFiles()).toEqual([]);
  });

  it("descarta los restos de una escritura a medias antes de anexar", () => {
    const id = start();
    appendChunk(id, 0, JPEG.subarray(0, 20));
    fs.appendFileSync(path.join(dir, "tmp", `${id}.part`), "basura");
    appendChunk(id, 1, JPEG.subarray(20));
    const r = completeUpload(id);
    if (!r.ok) throw new Error(r.error);
    expect(fs.readFileSync(path.join(dir, r.file.token)).equals(JPEG)).toBe(true);
  });

  it("si el temporal desapareció, la subida se descarta", () => {
    const id = start();
    appendChunk(id, 0, JPEG.subarray(0, 20));
    fs.rmSync(path.join(dir, "tmp", `${id}.part`));
    expect(appendChunk(id, 1, JPEG.subarray(20))).toEqual({ ok: false, error: "not_found" });
    expect(storageUsage().bytes).toBe(0);
  });

  it("un uploadId desconocido o con ../ es not_found", () => {
    expect(appendChunk("../../x", 0, JPEG)).toEqual({ ok: false, error: "not_found" });
    expect(completeUpload("../../x")).toEqual({ ok: false, error: "not_found" });
    expect(diskFiles()).toEqual([]);
  });

  it("completar con bytes faltantes es size_mismatch", () => {
    const id = start();
    expect(completeUpload(id)).toEqual({ ok: false, error: "size_mismatch" });
    appendChunk(id, 0, JPEG.subarray(0, 20));
    expect(completeUpload(id)).toEqual({ ok: false, error: "size_mismatch" });
    // The upload survives and can still be finished.
    appendChunk(id, 1, JPEG.subarray(20));
    expect(completeUpload(id).ok).toBe(true);
  });

  it("si falla el registro, el temporal queda para reintentar", () => {
    const id = start();
    appendChunk(id, 0, JPEG);
    getDb().exec("CREATE TRIGGER boom BEFORE INSERT ON event_files BEGIN SELECT RAISE(ABORT, 'boom'); END");
    expect(() => completeUpload(id)).toThrow("boom");
    expect(diskFiles()).toEqual([path.join("tmp", `${id}.part`)]);
    getDb().exec("DROP TRIGGER boom");
    expect(completeUpload(id).ok).toBe(true);
  });
});

describe("contenido", () => {
  it("HTML declarado como image/jpeg es bad_content y no deja archivo", () => {
    const html = Buffer.from("<html><script>alert(1)</script></html>");
    const id = start({ totalBytes: html.length });
    appendChunk(id, 0, html);
    expect(completeUpload(id)).toEqual({ ok: false, error: "bad_content" });
    expect(diskFiles()).toEqual([]);
    expect(listEventFiles(eventId)).toEqual([]);
    expect(storageUsage().bytes).toBe(0);
  });

  const ftyp = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypisom")]);
  const accepted: [EventFileKind, string, Buffer][] = [
    ["photo", "image/png", Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
    ["photo", "image/webp", Buffer.from("RIFF\0\0\0\0WEBPVP8 ")],
    ["video", "video/mp4", ftyp],
    ["video", "video/quicktime", ftyp],
    ["floorplan", "application/pdf", Buffer.from("%PDF-1.7\n")],
    ["floorplan", "image/jpeg", JPEG],
  ];
  it.each(accepted)("acepta %s %s", (kind, mime, data) => {
    expect(upload({ kind, mime }, data)).toMatchObject({ kind, mime, bytes: data.length });
  });

  it("un RIFF que no es WEBP es bad_content", () => {
    const wav = Buffer.from("RIFF\0\0\0\0WAVEfmt ");
    const id = start({ mime: "image/webp", totalBytes: wav.length });
    appendChunk(id, 0, wav);
    expect(completeUpload(id)).toEqual({ ok: false, error: "bad_content" });
  });
});

describe("beginUpload", () => {
  it("evento o pieza inexistentes o ajenos son not_found", () => {
    const other = createEvent({ name: "Otro", type: "event" }).id;
    const foreignItem = addItem(other);
    expect(begin({ eventId: "nope" })).toEqual({ ok: false, error: "not_found" });
    expect(begin({ itemId: "nope" })).toEqual({ ok: false, error: "not_found" });
    expect(begin({ itemId: foreignItem })).toEqual({ ok: false, error: "not_found" });
    expect(begin({ itemId: addItem() }).ok).toBe(true);
  });

  it("tipos no aceptados son bad_type", () => {
    expect(begin({ mime: "text/html" })).toEqual({ ok: false, error: "bad_type" });
    expect(begin({ mime: "application/pdf" })).toEqual({ ok: false, error: "bad_type" });
    expect(begin({ kind: "video", mime: "image/jpeg" })).toEqual({ ok: false, error: "bad_type" });
    expect(begin({ kind: "toString" as EventFileKind })).toEqual({ ok: false, error: "bad_type" });
  });

  it("totalBytes no positivo o no entero es size_mismatch", () => {
    for (const totalBytes of [0, -1, 1.5, Number.NaN]) {
      expect(begin({ totalBytes })).toEqual({ ok: false, error: "size_mismatch" });
    }
  });

  it("video de 100_000_001 bytes es too_large al empezar", () => {
    const video = { kind: "video" as const, mime: "video/mp4" };
    expect(begin({ ...video, totalBytes: 100_000_001 })).toEqual({ ok: false, error: "too_large" });
    expect(begin({ ...video, totalBytes: 100_000_000 }).ok).toBe(true);
    expect(begin({ totalBytes: MAX_BYTES.photo + 1 })).toEqual({ ok: false, error: "too_large" });
    expect(begin({ kind: "floorplan", totalBytes: MAX_BYTES.floorplan + 1 })).toEqual({ ok: false, error: "too_large" });
  });

  it("respeta el tope del evento y el global", () => {
    for (let i = 0; i < MAX_EVENT_BYTES / MAX_BYTES.video; i++) {
      start({ kind: "video", mime: "video/mp4", totalBytes: MAX_BYTES.video });
    }
    expect(storageUsage(eventId)).toEqual({ bytes: MAX_EVENT_BYTES, maxBytes: MAX_EVENT_BYTES });
    expect(begin({ totalBytes: 1 })).toEqual({ ok: false, error: "event_full" });

    const other = createEvent({ name: "Otro", type: "event" }).id;
    expect(storageUsage(other).bytes).toBe(0);
    vi.stubEnv("EVENT_FILES_MAX_BYTES", String(MAX_EVENT_BYTES + 100));
    expect(begin({ eventId: other, totalBytes: 101 })).toEqual({ ok: false, error: "storage_full" });
    expect(begin({ eventId: other, totalBytes: 100 }).ok).toBe(true);
    expect(storageUsage()).toEqual({ bytes: MAX_EVENT_BYTES + 100, maxBytes: MAX_EVENT_BYTES + 100 });
  });

  it("los archivos completos cuentan para el uso", () => {
    upload();
    expect(storageUsage(eventId).bytes).toBe(JPEG.length);
    expect(storageUsage().bytes).toBe(JPEG.length);
  });

  it("globalMaxBytes usa 15 GB si no hay un valor válido", () => {
    expect(globalMaxBytes()).toBe(15_000_000_000);
    vi.stubEnv("EVENT_FILES_MAX_BYTES", "abc");
    expect(globalMaxBytes()).toBe(15_000_000_000);
    vi.stubEnv("EVENT_FILES_MAX_BYTES", "500");
    expect(globalMaxBytes()).toBe(500);
  });
});

describe("lectura y borrado", () => {
  it("token inválido o con ../ no encuentra nada", () => {
    expect(getEventFileByToken("../../etc/passwd")).toBeUndefined();
    expect(getEventFileByToken("A".repeat(32))).toBeUndefined();
    expect(getEventFileByToken("0".repeat(32))).toBeUndefined();
  });

  it("deleteEventFile solo borra dentro del evento y tolera el archivo ausente", () => {
    const file = upload();
    const other = createEvent({ name: "Otro", type: "event" }).id;
    expect(deleteEventFile(other, file.id)).toBe(false);
    expect(diskFiles()).toEqual([file.token]);
    fs.rmSync(path.join(dir, file.token));
    expect(deleteEventFile(eventId, file.id)).toBe(true);
    expect(deleteEventFile(eventId, file.id)).toBe(false);
    expect(listEventFiles(eventId)).toEqual([]);
  });

  it("detachItemFiles olvida solo lo de la pieza, incluidas subidas a medias, y deja borrar sus archivos", () => {
    const itemId = addItem();
    const gone = upload({ itemId });
    const pending = start({ itemId });
    appendChunk(pending, 0, JPEG.subarray(0, 10));
    const kept = upload();
    const paths = detachItemFiles(itemId);
    expect(listEventFiles(eventId)).toEqual([kept]);
    // The bytes go only when asked, once the transaction has committed.
    expect(diskFiles()).toEqual(expect.arrayContaining([gone.token, kept.token]));
    unlinkFiles(paths);
    expect(diskFiles()).toEqual([kept.token]);
    expect(completeUpload(pending)).toEqual({ ok: false, error: "not_found" });
  });

  it("detachEventFiles olvida las filas y unlinkFiles borra los archivos", () => {
    const a = upload();
    upload();
    const pending = start();
    appendChunk(pending, 0, JPEG.subarray(0, 10));
    const other = createEvent({ name: "Otro", type: "event" }).id;
    const kept = upload({ eventId: other });
    unlinkFiles(detachEventFiles(eventId));
    expect(listEventFiles(eventId)).toEqual([]);
    expect(getEventFileByToken(a.token)).toBeUndefined();
    expect(diskFiles()).toEqual([kept.token]);
    expect(storageUsage(eventId).bytes).toBe(0);
  });
});

describe("cleanStaleUploads", () => {
  const age = (id: string, hours: number) =>
    getDb()
      .prepare("UPDATE event_uploads SET created_at = ? WHERE id = ?")
      .run(new Date(Date.now() - hours * 3_600_000).toISOString(), id);

  it("cleanStaleUploads borra temporales viejos y deja los recientes", () => {
    const old = start();
    const recent = start();
    appendChunk(old, 0, JPEG.subarray(0, 10));
    appendChunk(recent, 0, JPEG.subarray(0, 10));
    age(old, 25);
    age(recent, 23);
    expect(cleanStaleUploads()).toBe(1);
    expect(diskFiles()).toEqual([path.join("tmp", `${recent}.part`)]);
    expect(completeUpload(old)).toEqual({ ok: false, error: "not_found" });
  });

  it("beginUpload limpia las subidas viejas antes de medir el uso", () => {
    vi.stubEnv("EVENT_FILES_MAX_BYTES", String(JPEG.length));
    const old = start();
    expect(begin()).toEqual({ ok: false, error: "storage_full" });
    age(old, 25);
    expect(begin().ok).toBe(true);
  });
});

describe("getUploadEventId", () => {
  it("names the event of a running upload and nothing else", () => {
    const uploadId = start();
    expect(getUploadEventId(uploadId)).toBe(eventId);
    expect(getUploadEventId("up_nope")).toBeUndefined();
    appendChunk(uploadId, 0, JPEG);
    completeUpload(uploadId);
    expect(getUploadEventId(uploadId)).toBeUndefined();
  });
});
