// Runs in the browser: the chunked upload protocol of an event's files.
import type { EventFile, EventFileKind } from "@/lib/event-files";
import { encode } from "./prepare-delivery-photo";

/** Mirrors MAX_BYTES in lib/event-files (server-only); a test keeps them equal. */
export const CLIENT_MAX_BYTES: Record<EventFileKind, number> = {
  photo: 8_000_000,
  video: 100_000_000,
  floorplan: 20_000_000,
};

const PHOTO_EDGE = 2000;
const PHOTO_QUALITY = 0.85;
const RETRY_WAITS_MS = [1000, 2000, 4000];
const MAX_NAME_LENGTH = 200;

export type UploadProgress = { sentBytes: number; totalBytes: number };

export async function prepareEventPhoto(
  file: File,
): Promise<{ ok: true; blob: Blob } | { ok: false; error: "cannot_decode" }> {
  try {
    const bitmap = await createImageBitmap(file);
    try {
      return { ok: true, blob: (await encode(bitmap, PHOTO_EDGE, PHOTO_QUALITY, "#fff")).blob };
    } finally {
      bitmap.close();
    }
  } catch {
    return { ok: false, error: "cannot_decode" };
  }
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const stop = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", stop);
      resolve();
    }, ms);
    signal?.addEventListener("abort", stop, { once: true });
  });
}

/** Repeats a request that failed on the network or with a 5xx; null when it never got through. */
async function withRetries(
  send: () => Promise<Response>,
  signal?: AbortSignal,
): Promise<{ res: Response; retried: boolean } | null> {
  for (let attempt = 0; ; attempt++) {
    signal?.throwIfAborted();
    try {
      const res = await send();
      if (res.status < 500) return { res, retried: attempt > 0 };
    } catch {
      signal?.throwIfAborted();
    }
    if (attempt === RETRY_WAITS_MS.length) return null;
    await wait(RETRY_WAITS_MS[attempt], signal);
  }
}

async function errorOf(res: Response): Promise<string> {
  const body = (await res.json().catch(() => null)) as { error?: string } | null;
  return body?.error ?? "failed";
}

/**
 * Never throws. Besides the server's codes, `error` can be "network", "cancelled" or
 * "already_completed": completing was retried and the upload was gone, so an earlier try saved it.
 */
export async function uploadEventFile(opts: {
  eventId: string; itemId?: string; kind: EventFileKind; file: Blob; originalName: string;
  onProgress?: (p: UploadProgress) => void; signal?: AbortSignal;
}): Promise<{ ok: true; file: EventFile } | { ok: false; error: string }> {
  const { eventId, itemId, kind, file, onProgress, signal } = opts;
  const fail = (error: string) => ({ ok: false as const, error });
  const totalBytes = file.size;
  if (totalBytes > CLIENT_MAX_BYTES[kind]) return fail("too_large");
  const base = `/api/admin/events/${eventId}/files/uploads`;

  try {
    signal?.throwIfAborted();
    const begin = await fetch(base, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind, itemId, mime: file.type, totalBytes,
        originalName: opts.originalName.trim().slice(0, MAX_NAME_LENGTH) || "archivo",
      }),
      signal,
    });
    if (!begin.ok) return fail(await errorOf(begin));
    const { uploadId, chunkBytes } = (await begin.json()) as { uploadId: string; chunkBytes: number };
    const url = `${base}/${uploadId}`;

    for (let index = 0, start = 0; start < totalBytes; index++, start += chunkBytes) {
      const body = file.slice(start, start + chunkBytes);
      const sent = await withRetries(() => fetch(`${url}?index=${index}`, { method: "PUT", body, signal }), signal);
      if (!sent) return fail("network");
      if (!sent.res.ok) return fail(await errorOf(sent.res));
      onProgress?.({ sentBytes: start + body.size, totalBytes });
    }

    // No signal on this request: cutting it off would not stop the server from saving the file.
    const done = await withRetries(() => fetch(url, { method: "POST" }), signal);
    if (!done) return fail("network");
    if (done.res.status === 404 && done.retried) return fail("already_completed");
    if (!done.res.ok) return fail(await errorOf(done.res));
    return { ok: true, file: ((await done.res.json()) as { file: EventFile }).file };
  } catch {
    return fail(signal?.aborted ? "cancelled" : "network");
  }
}
