// Read-modify-write of the small JSON list files kept beside the app
// (pending-orders.json, print-queue.json, pending-inquiries.json).
//
// - One change at a time per file within this process, so two requests never
//   both read the old list and drop each other's entry.
// - The new content goes to a temp file that is renamed over the real one, so
//   any other process sees the whole old file or the whole new one, never half.
//
// NOT covered: two PROCESSES changing the same file at the same moment. The file
// stays valid, but the last one to write wins and the other entry is missing.
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";

// On globalThis because the bundler may load this module more than once in a
// process (one copy per route), and every copy has to share the same line.
const QUEUES = Symbol.for("diva.json-file.queues");
const holder = globalThis as typeof globalThis & { [QUEUES]?: Map<string, Promise<unknown>> };

function queues(): Map<string, Promise<unknown>> {
  return (holder[QUEUES] ??= new Map());
}

const PARSE_ATTEMPTS = 3;
const PARSE_RETRY_MS = 50;

/** The list in `file`; [] when it does not exist. Throws when it is damaged. */
export async function readJsonList<T>(file: string): Promise<T[]> {
  let raw: string;
  try {
    raw = await fs.readFile(file, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value)) throw new SyntaxError("not a JSON list");
  return value as T[];
}

/** Replace `file` in one step. A symlink keeps pointing at its target. */
export async function writeJsonList<T>(file: string, all: T[]): Promise<void> {
  const target = await fs.realpath(file).catch(() => file);
  const tmp = `${target}.tmp-${process.pid}-${randomBytes(4).toString("hex")}`;
  try {
    // flush: on disk before the rename, so a crash cannot leave an empty file.
    await fs.writeFile(tmp, JSON.stringify(all, null, 2), { encoding: "utf8", flush: true });
    await fs.rename(tmp, target);
  } catch (e) {
    await fs.rm(tmp, { force: true }).catch(() => {});
    throw e;
  }
}

// A damaged file is moved aside, never deleted, and the list starts over. Retried
// first: during a deploy the previous version may be mid-write, not damaged.
async function readOrSetAside<T>(file: string): Promise<T[]> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await readJsonList<T>(file);
    } catch (e) {
      if (!(e instanceof SyntaxError)) throw e;
      if (attempt < PARSE_ATTEMPTS) {
        await new Promise((r) => setTimeout(r, PARSE_RETRY_MS));
        continue;
      }
      const target = await fs.realpath(file);
      const aside = `${target}.damaged-${Date.now()}-${randomBytes(4).toString("hex")}`;
      await fs.rename(target, aside);
      console.error(JSON.stringify({ event: "json_file_damaged", file: path.basename(file), keptAs: path.basename(aside), error: String(e) }));
      return [];
    }
  }
}

/**
 * Apply `change` to the list in `file` and write it back. `change` edits the
 * list in place; returning false skips the write. Rejects if the file cannot be
 * read or written, and the next change in line still runs.
 */
export function updateJsonList<T>(file: string, change: (all: T[]) => boolean | void): Promise<void> {
  const key = path.resolve(file);
  const map = queues();
  const run = (map.get(key) ?? Promise.resolve()).then(async () => {
    const all = await readOrSetAside<T>(file);
    if (change(all) !== false) await writeJsonList(file, all);
  });
  const settled = run.catch(() => {}).then(() => {
    if (map.get(key) === settled) map.delete(key);
  });
  map.set(key, settled);
  return run;
}
