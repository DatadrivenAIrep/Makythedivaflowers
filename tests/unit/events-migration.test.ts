// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";

const TABLES = [
  "events", "event_people", "event_sections", "event_items", "materials",
  "event_item_materials", "event_item_charges", "event_base_returns", "event_files", "event_uploads",
];

beforeEach(() => { vi.stubEnv("SQLITE_FILE", ":memory:"); });
afterEach(() => { closeDb(); vi.unstubAllEnvs(); });

describe("044_events migration", () => {
  it("creates the ten event tables", () => {
    runMigrations();
    const names = getDb()
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all()
      .map((r) => (r as { name: string }).name);
    expect(names).toEqual(expect.arrayContaining(TABLES));
  });

  it("can run twice, including the raw SQL", () => {
    runMigrations();
    expect(() => runMigrations()).not.toThrow();
    // runMigrations memoizes per connection, so also replay the file itself.
    const sql = fs.readFileSync(path.join(process.cwd(), "db", "migrations", "044_events.sql"), "utf8");
    expect(() => getDb().exec(sql)).not.toThrow();
  });
});
