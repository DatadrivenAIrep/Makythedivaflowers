import "server-only";
import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { withTransaction } from "@/lib/db-tx";

export type EventFileKind = "photo" | "video" | "floorplan";
export type EventFile = {
  id: string; eventId: string; itemId: string | null; kind: EventFileKind; token: string; mime: string;
  bytes: number; originalName: string; createdAt: string;
};
export type UploadError =
  | "bad_type" | "too_large" | "event_full" | "storage_full" | "not_found" | "out_of_order"
  | "size_mismatch" | "bad_content";

export const MAX_CHUNK_BYTES = 4_000_000;
export const MAX_BYTES: Record<EventFileKind, number> = {
  photo: 8_000_000,
  video: 100_000_000,
  floorplan: 20_000_000,
};
export const MAX_EVENT_BYTES = 1_000_000_000;
const DEFAULT_GLOBAL_BYTES = 15_000_000_000;
const STALE_UPLOAD_MS = 24 * 60 * 60 * 1000;
const MAX_NAME_LENGTH = 200;
const TOKEN_RE = /^[a-f0-9]{32}$/;

const PHOTO_MIMES = ["image/jpeg", "image/png", "image/webp"];
const MIMES: Record<EventFileKind, string[]> = {
  photo: PHOTO_MIMES,
  video: ["video/mp4", "video/quicktime"],
  floorplan: [...PHOTO_MIMES, "application/pdf"],
};

/** True when the file's first bytes match what the declared mime promises. */
const SIGNATURES: Record<string, (head: Buffer) => boolean> = {
  "image/jpeg": (h) => has(h, 0, "\xff\xd8\xff"),
  "image/png": (h) => has(h, 0, "\x89PNG"),
  "image/webp": (h) => has(h, 0, "RIFF") && has(h, 8, "WEBP"),
  "application/pdf": (h) => has(h, 0, "%PDF"),
  "video/mp4": (h) => has(h, 4, "ftyp"),
  "video/quicktime": (h) => has(h, 4, "ftyp"),
};

function has(head: Buffer, offset: number, signature: string): boolean {
  return head.subarray(offset, offset + signature.length).equals(Buffer.from(signature, "latin1"));
}

type FileRow = {
  id: string; event_id: string; item_id: string | null; kind: string; token: string; mime: string;
  bytes: number; original_name: string; created_at: string;
};
type UploadRow = {
  id: string; event_id: string; item_id: string | null; kind: string; mime: string; original_name: string;
  total_bytes: number; received_bytes: number; next_index: number; created_at: string;
};

export function globalMaxBytes(): number {
  const value = Number(process.env.EVENT_FILES_MAX_BYTES || Number.NaN);
  return Number.isFinite(value) && value >= 0 ? value : DEFAULT_GLOBAL_BYTES;
}

/**
 * Beside the database unless told otherwise: every deploy runs from a new folder and the old
 * one is deleted, so the database's folder is the only place known to outlive a deploy.
 */
function filesDir(): string {
  if (process.env.EVENT_FILES_DIR) return process.env.EVENT_FILES_DIR;
  const db = process.env.SQLITE_FILE;
  return path.join(db && db !== ":memory:" ? path.dirname(db) : path.join(process.cwd(), "data"), "event-files");
}

/** Paths are only ever built from tokens and ids read back from the database. */
const filePath = (token: string) => path.join(filesDir(), token);
const partPath = (uploadId: string) => path.join(filesDir(), "tmp", `${uploadId}.part`);

/** Delete a file whose row is going away; one that is already gone is fine. */
function removeFile(target: string): void {
  try {
    fs.rmSync(target, { force: true });
  } catch (e) {
    console.error(`event-files: could not delete ${target}`, e);
  }
}

function toFile(r: FileRow): EventFile {
  return {
    id: r.id, eventId: r.event_id, itemId: r.item_id, kind: r.kind as EventFileKind, token: r.token,
    mime: r.mime, bytes: r.bytes, originalName: r.original_name, createdAt: r.created_at,
  };
}

function findUpload(uploadId: string): UploadRow | undefined {
  return getDb().prepare("SELECT * FROM event_uploads WHERE id = ?").get(uploadId) as UploadRow | undefined;
}

function dropUpload(uploadId: string): void {
  getDb().prepare("DELETE FROM event_uploads WHERE id = ?").run(uploadId);
  removeFile(partPath(uploadId));
}

/** Stored bytes plus what in-progress uploads declared, so parallel uploads cannot overshoot a cap. */
function usedBytes(eventId?: string): number {
  const where = eventId === undefined ? "" : "WHERE event_id = ?";
  const params = eventId === undefined ? [] : [eventId, eventId];
  const row = getDb()
    .prepare(
      `SELECT (SELECT COALESCE(SUM(bytes), 0) FROM event_files ${where})
            + (SELECT COALESCE(SUM(total_bytes), 0) FROM event_uploads ${where}) AS n`,
    )
    .get(...params) as { n: number };
  return row.n;
}

function targetExists(eventId: string, itemId: string | null): boolean {
  const db = getDb();
  if (itemId === null) return db.prepare("SELECT 1 FROM events WHERE id = ?").get(eventId) !== undefined;
  return (
    db
      .prepare(
        `SELECT 1 FROM event_items i JOIN event_sections s ON s.id = i.section_id
          WHERE s.event_id = ? AND i.id = ?`,
      )
      .get(eventId, itemId) !== undefined
  );
}

export function beginUpload(input: {
  eventId: string; itemId?: string | null; kind: EventFileKind; mime: string; originalName: string;
  totalBytes: number;
}): { ok: true; uploadId: string } | { ok: false; error: UploadError } {
  runMigrations();
  cleanStaleUploads();
  const { eventId, kind, mime, totalBytes } = input;
  const itemId = input.itemId ?? null;
  const fail = (error: UploadError) => ({ ok: false as const, error });
  // The write lock keeps two uploads from both passing the cap checks.
  return withTransaction(() => {
    if (!targetExists(eventId, itemId)) return fail("not_found");
    if (!Object.hasOwn(MIMES, kind) || !MIMES[kind].includes(mime)) return fail("bad_type");
    if (!Number.isInteger(totalBytes) || totalBytes <= 0) return fail("size_mismatch");
    if (totalBytes > MAX_BYTES[kind]) return fail("too_large");
    if (usedBytes(eventId) + totalBytes > MAX_EVENT_BYTES) return fail("event_full");
    if (usedBytes() + totalBytes > globalMaxBytes()) return fail("storage_full");

    const uploadId = `up_${randomBytes(12).toString("hex")}`;
    getDb()
      .prepare(
        `INSERT INTO event_uploads (id, event_id, item_id, kind, mime, original_name, total_bytes,
           received_bytes, next_index, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, ?)`,
      )
      .run(
        uploadId, eventId, itemId, kind, mime, input.originalName.trim().slice(0, MAX_NAME_LENGTH),
        totalBytes, new Date().toISOString(),
      );
    return { ok: true as const, uploadId };
  });
}

/** The event a running upload belongs to, so a route can refuse one reached through another event. */
export function getUploadEventId(uploadId: string): string | undefined {
  runMigrations();
  return findUpload(uploadId)?.event_id;
}

/** Parts arrive in order from 0; resending the last one is accepted without writing it again. */
export function appendChunk(
  uploadId: string,
  index: number,
  data: Buffer,
): { ok: true; receivedBytes: number } | { ok: false; error: UploadError } {
  runMigrations();
  const fail = (error: UploadError) => ({ ok: false as const, error });
  return withTransaction(() => {
    const upload = findUpload(uploadId);
    if (!upload) return fail("not_found");
    const received = upload.received_bytes;
    if (upload.next_index > 0 && index === upload.next_index - 1) {
      return { ok: true as const, receivedBytes: received };
    }
    if (index !== upload.next_index) return fail("out_of_order");
    if (data.length === 0) return fail("size_mismatch");
    if (data.length > MAX_CHUNK_BYTES || received + data.length > upload.total_bytes) return fail("too_large");

    const part = partPath(upload.id);
    fs.mkdirSync(path.dirname(part), { recursive: true });
    if (received > 0) {
      const onDisk = fs.existsSync(part) ? fs.statSync(part).size : 0;
      if (onDisk < received) {
        dropUpload(upload.id); // the bytes are gone; the client has to start over
        return fail("not_found");
      }
    }
    // Cut off anything a failed earlier attempt left behind.
    if (fs.existsSync(part)) fs.truncateSync(part, received);
    try {
      fs.appendFileSync(part, data);
      getDb()
        .prepare("UPDATE event_uploads SET received_bytes = ?, next_index = ? WHERE id = ?")
        .run(received + data.length, index + 1, upload.id);
    } catch (e) {
      if (received === 0) removeFile(part);
      else fs.truncateSync(part, received);
      throw e;
    }
    return { ok: true as const, receivedBytes: received + data.length };
  });
}

function readHead(target: string): Buffer {
  const head = Buffer.alloc(16);
  const fd = fs.openSync(target, "r");
  try {
    return head.subarray(0, fs.readSync(fd, head, 0, head.length, 0));
  } finally {
    fs.closeSync(fd);
  }
}

export function completeUpload(
  uploadId: string,
): { ok: true; file: EventFile } | { ok: false; error: UploadError } {
  runMigrations();
  const fail = (error: UploadError) => ({ ok: false as const, error });
  return withTransaction(() => {
    const upload = findUpload(uploadId);
    if (!upload) return fail("not_found");
    if (upload.received_bytes !== upload.total_bytes) return fail("size_mismatch");
    const part = partPath(upload.id);
    if (!fs.existsSync(part) || fs.statSync(part).size !== upload.total_bytes) return fail("size_mismatch");
    if (!SIGNATURES[upload.mime](readHead(part))) {
      dropUpload(upload.id);
      return fail("bad_content");
    }

    const row: FileRow = {
      id: `ef_${randomBytes(12).toString("hex")}`,
      event_id: upload.event_id,
      item_id: upload.item_id,
      kind: upload.kind,
      token: randomBytes(16).toString("hex"),
      mime: upload.mime,
      bytes: upload.total_bytes,
      original_name: upload.original_name,
      created_at: new Date().toISOString(),
    };
    fs.renameSync(part, filePath(row.token));
    try {
      getDb()
        .prepare(
          `INSERT INTO event_files (id, event_id, item_id, kind, token, mime, bytes, original_name, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          row.id, row.event_id, row.item_id, row.kind, row.token, row.mime, row.bytes,
          row.original_name, row.created_at,
        );
      getDb().prepare("DELETE FROM event_uploads WHERE id = ?").run(upload.id);
    } catch (e) {
      fs.renameSync(filePath(row.token), part); // the upload stays resumable
      throw e;
    }
    return { ok: true as const, file: toFile(row) };
  });
}

export function listEventFiles(eventId: string): EventFile[] {
  runMigrations();
  const rows = getDb()
    .prepare("SELECT * FROM event_files WHERE event_id = ? ORDER BY created_at, rowid")
    .all(eventId) as FileRow[];
  return rows.map(toFile);
}

/** The file and where its bytes are, or undefined. Rejects malformed tokens before any fs access. */
export function getEventFileByToken(token: string): { file: EventFile; path: string } | undefined {
  if (!TOKEN_RE.test(token)) return undefined;
  runMigrations();
  const row = getDb().prepare("SELECT * FROM event_files WHERE token = ?").get(token) as FileRow | undefined;
  if (!row) return undefined;
  const target = filePath(row.token);
  return fs.existsSync(target) ? { file: toFile(row), path: target } : undefined;
}

export function deleteEventFile(eventId: string, fileId: string): boolean {
  runMigrations();
  const row = getDb()
    .prepare("SELECT token FROM event_files WHERE event_id = ? AND id = ?")
    .get(eventId, fileId) as { token: string } | undefined;
  if (!row) return false;
  getDb().prepare("DELETE FROM event_files WHERE id = ?").run(fileId);
  removeFile(filePath(row.token));
  return true;
}

/** Forget completed files and in-progress uploads. The bytes stay: returns the paths to unlink. */
function detachWhere(column: "event_id" | "item_id", value: string): string[] {
  runMigrations();
  const db = getDb();
  const uploads = db.prepare(`DELETE FROM event_uploads WHERE ${column} = ? RETURNING id`).all(value) as { id: string }[];
  const files = db.prepare(`DELETE FROM event_files WHERE ${column} = ? RETURNING token`).all(value) as { token: string }[];
  return [...uploads.map((u) => partPath(u.id)), ...files.map((f) => filePath(f.token))];
}

/** Call inside the transaction that removes the piece, and unlink the paths once it has committed. */
export function detachItemFiles(itemId: string): string[] {
  return detachWhere("item_id", itemId);
}

/** Like detachItemFiles, for a whole event. */
export function detachEventFiles(eventId: string): string[] {
  return detachWhere("event_id", eventId);
}

/** Never throws: a file that cannot be deleted is logged and left behind. */
export function unlinkFiles(paths: string[]): void {
  paths.forEach(removeFile);
}

export function storageUsage(eventId?: string): { bytes: number; maxBytes: number } {
  runMigrations();
  return { bytes: usedBytes(eventId), maxBytes: eventId === undefined ? globalMaxBytes() : MAX_EVENT_BYTES };
}

/** Drop uploads started too long ago to still be running. Returns how many. */
export function cleanStaleUploads(olderThanMs: number = STALE_UPLOAD_MS): number {
  runMigrations();
  const cutoff = new Date(Date.now() - olderThanMs).toISOString();
  const stale = getDb().prepare("SELECT id FROM event_uploads WHERE created_at < ?").all(cutoff) as { id: string }[];
  for (const { id } of stale) dropUpload(id);
  return stale.length;
}
