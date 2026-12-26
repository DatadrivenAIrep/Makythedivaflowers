// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { appendChunk, beginUpload, completeUpload, listEventFiles } from "@/lib/event-files";
import { getEvent, type EventOp } from "@/lib/event-storage";
import { createInquiry } from "@/lib/inquiry-storage-db";
import { findOrCreateMaterial } from "@/lib/material-storage";

const requireAdminMock = vi.fn();
vi.mock("@/lib/admin-auth", () => ({ requireAdmin: (...a: unknown[]) => requireAdminMock(...a) }));

import { GET as LIST, POST as CREATE } from "@/app/api/admin/events/route";
import { GET, PATCH, DELETE } from "@/app/api/admin/events/[id]/route";
import { POST as OPS } from "@/app/api/admin/events/[id]/ops/route";
import { POST as FROM_INQUIRY } from "@/app/api/admin/events/from-inquiry/route";

let dir: string;
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(60, 7)]);

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "aev-"));
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("EVENT_FILES_DIR", dir);
  runMigrations();
  requireAdminMock.mockReset().mockReturnValue(true);
});
afterEach(() => { closeDb(); vi.unstubAllEnvs(); fs.rmSync(dir, { recursive: true, force: true }); });

const req = (method: string, body?: unknown, url = "http://x") =>
  new Request(url, {
    method,
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

const list = (query = "") => LIST(req("GET", undefined, `http://x/api/admin/events${query}`));
const create = (body: unknown) => CREATE(req("POST", body));
const read = (id: string) => GET(req("GET"), ctx(id));
const patch = (id: string, body: unknown) => PATCH(req("PATCH", body), ctx(id));
const remove = (id: string, body: unknown) => DELETE(req("DELETE", body), ctx(id));
const ops = (id: string, body: unknown) => OPS(req("POST", body), ctx(id));
const fromInquiry = (body: unknown) => FROM_INQUIRY(req("POST", body));

async function newEvent(name = "Boda Ana") {
  return (await (await create({ name, type: "wedding" })).json()).event;
}

async function ok(id: string, op: EventOp) {
  const res = await ops(id, op);
  expect(res.status).toBe(200);
  return (await res.json()).event;
}

/** Adds a piece to the given section and returns its id. */
async function addItem(eventId: string, sectionId: string): Promise<string> {
  const event = await ok(eventId, { op: "item.add", sectionId, name: "Centro" });
  return event.sections.find((s: { id: string }) => s.id === sectionId).items.at(-1).id;
}

/** Stores a photo and returns its path on disk. */
function addFile(eventId: string, itemId: string | null = null): string {
  const begun = beginUpload({
    eventId, itemId, kind: "photo", mime: "image/jpeg", originalName: "f.jpg", totalBytes: JPEG.length,
  });
  if (!begun.ok) throw new Error(begun.error);
  appendChunk(begun.uploadId, 0, JPEG);
  const done = completeUpload(begun.uploadId);
  if (!done.ok) throw new Error(done.error);
  return path.join(dir, done.file.token);
}

describe("sin sesión", () => {
  it.each([
    ["GET /events", () => list()],
    ["POST /events", () => create({ name: "X", type: "event" })],
    ["POST /events/from-inquiry", () => fromInquiry({ inquiryId: "x" })],
    ["GET /events/[id]", () => read("x")],
    ["PATCH /events/[id]", () => patch("x", { name: "Y" })],
    ["DELETE /events/[id]", () => remove("x", { confirmName: "X" })],
    ["POST /events/[id]/ops", () => ops("x", { op: "section.add", name: "Y" })],
  ])("401 en %s", async (_route, call) => {
    requireAdminMock.mockReturnValue(false);
    const res = await call();
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "unauthorized" });
  });
});

describe("crear, leer y listar", () => {
  it("crea con 201 y después se lee con sus archivos", async () => {
    const res = await create({ name: "  Boda Ana ", type: "wedding", eventDate: "2027-05-01", venue: " Club " });
    expect(res.status).toBe(201);
    const { event } = await res.json();
    expect(event).toMatchObject({ name: "Boda Ana", type: "wedding", eventDate: "2027-05-01", venue: "Club" });
    addFile(event.id);
    const got = await (await read(event.id)).json();
    expect(got.event.id).toBe(event.id);
    expect(got.files).toEqual(listEventFiles(event.id));
    expect(got.files).toHaveLength(1);
  });

  it("400 con datos inválidos o JSON roto, y no crea nada", async () => {
    for (const body of [
      "{nope",
      { name: "   ", type: "wedding" },
      { name: 5, type: "wedding" },
      { name: "x".repeat(121), type: "wedding" },
      { name: "A", type: "contact" },
      { name: "A", type: "event", eventDate: "01/05/2027" },
    ]) {
      const res = await create(body);
      expect(res.status, JSON.stringify(body)).toBe(400);
      expect(await res.json()).toEqual({ error: "invalid" });
    }
    expect((await (await list()).json()).events).toEqual([]);
  });

  it("lista con búsqueda y el uso global de almacenamiento", async () => {
    const ana = await newEvent("Boda Ana");
    await newEvent("Gala Luis");
    addFile(ana.id);
    const body = await (await list("?q=ana")).json();
    expect(body.events.map((e: { id: string }) => e.id)).toEqual([ana.id]);
    expect(body.usage).toEqual({ bytes: JPEG.length, maxBytes: 15_000_000_000 });
  });

  it("404 para un evento desconocido", async () => {
    const res = await read("nope");
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "not_found" });
  });
});

describe("PATCH", () => {
  it("cambia solo lo enviado y limpia fecha, hora e invitados con null", async () => {
    const { id } = await newEvent();
    await patch(id, { eventDate: "2027-05-01", eventTime: "17:30", guests: 120, venue: "Club" });
    const res = await patch(id, { eventDate: null, eventTime: null, guests: null });
    expect(res.status).toBe(200);
    expect((await res.json()).event).toMatchObject({
      name: "Boda Ana", venue: "Club", eventDate: null, eventTime: null, guests: null,
    });
  });

  it("400 con tipos inválidos y no cambia nada", async () => {
    const { id } = await newEvent();
    const before = getEvent(id);
    for (const body of [
      "{nope",
      { name: "  " },
      { name: null },
      { venue: null },
      { notes: null },
      { notes: "x".repeat(4001) },
      { guests: -1 },
      { guests: 1.5 },
      { guests: "3" },
      { type: "contact" },
      { eventDate: "2027-02-30" },
      { eventTime: "25:00" },
    ]) {
      expect((await patch(id, body)).status, JSON.stringify(body)).toBe(400);
    }
    expect(getEvent(id)).toEqual(before);
  });

  it("404 para un evento desconocido", async () => {
    expect((await patch("nope", { name: "X" })).status).toBe(404);
  });
});

describe("ops", () => {
  it("aplica una op y devuelve la hoja", async () => {
    const { id } = await newEvent();
    const event = await ok(id, { op: "section.add", name: " Iglesia " });
    expect(event.sections.at(-1).name).toBe("Iglesia");
  });

  it("400 para una op inválida", async () => {
    const event = await newEvent();
    const sectionId = event.sections[0].id;
    const itemId = await addItem(event.id, sectionId);
    const flower = findOrCreateMaterial({ kind: "flower", name: "Rosa" }).material.id;
    const before = getEvent(event.id);
    for (const body of [
      "{nope",
      { op: "nada" },
      { op: "section.add", name: 5 },
      { op: "section.add", name: "  " },
      { op: "section.move", id: sectionId, direction: "left" },
      { op: "person.add", role: 1, name: "Ana" },
      { op: "item.update", id: itemId, quantity: 0 },
      { op: "charges.set", itemId, charges: [{ label: 3, amountCents: 1, per: "item" }] },
      { op: "recipe.set", itemId, base: "nada", lines: [] },
      // forma válida, rechazada por el almacenamiento
      { op: "recipe.set", itemId, lines: [{ materialId: flower, qtyPerItem: 1, rented: true }] },
    ]) {
      const res = await ops(event.id, body);
      expect(res.status, JSON.stringify(body)).toBe(400);
      expect(await res.json()).toEqual({ error: "invalid" });
    }
    expect(getEvent(event.id)).toEqual(before);
  });

  it("409 stale cuando la lista guardada ya no es la base, sin escribir", async () => {
    const event = await newEvent();
    const itemId = await addItem(event.id, event.sections[0].id);
    const materialId = findOrCreateMaterial({ kind: "flower", name: "Rosa" }).material.id;
    const lines = [{ materialId, qtyPerItem: 8, rented: false }];
    await ok(event.id, { op: "recipe.set", itemId, base: [], lines });
    const before = getEvent(event.id);
    for (const body of [
      { op: "recipe.set", itemId, base: [], lines: [{ ...lines[0], qtyPerItem: 1 }] },
      { op: "recipe.set", itemId, base: lines, lines: [{ ...lines[0], materialId: "nope" }] },
    ]) {
      const res = await ops(event.id, body);
      expect(res.status, JSON.stringify(body)).toBe(409);
      expect(await res.json()).toEqual({ error: "stale" });
    }
    expect(getEvent(event.id)).toEqual(before);
  });

  it("si la base de datos no deja borrar la pieza, sus archivos siguen", async () => {
    const event = await newEvent();
    const itemId = await addItem(event.id, event.sections[0].id);
    const file = addFile(event.id, itemId);
    getDb().exec("CREATE TRIGGER no_borrar BEFORE DELETE ON event_items BEGIN SELECT RAISE(ABORT, 'no'); END");
    await expect(ops(event.id, { op: "item.remove", id: itemId })).rejects.toThrow();
    expect(fs.existsSync(file)).toBe(true);
    expect(listEventFiles(event.id)).toHaveLength(1);
  });

  it("un archivo que no se pudo borrar del disco se registra y la pieza queda borrada", async () => {
    const event = await newEvent();
    const itemId = await addItem(event.id, event.sections[0].id);
    addFile(event.id, itemId);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const rm = vi.spyOn(fs, "rmSync").mockImplementation(() => { throw new Error("EBUSY"); });
    const res = await ops(event.id, { op: "item.remove", id: itemId });
    rm.mockRestore();
    expect(res.status).toBe(200);
    expect(log).toHaveBeenCalledTimes(1);
    log.mockRestore();
    expect(listEventFiles(event.id)).toEqual([]);
  });

  it("404 para un evento inexistente", async () => {
    const res = await ops("nope", { op: "section.add", name: "X" });
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "not_found" });
  });

  it("item.remove borra los archivos de esa pieza y deja los demás", async () => {
    const event = await newEvent();
    const sectionId = event.sections[0].id;
    const gone = await addItem(event.id, sectionId);
    const kept = await addItem(event.id, sectionId);
    const goneFile = addFile(event.id, gone);
    const keptFile = addFile(event.id, kept);
    const eventFile = addFile(event.id);
    await ok(event.id, { op: "item.remove", id: gone });
    expect([goneFile, keptFile, eventFile].map((f) => fs.existsSync(f))).toEqual([false, true, true]);
    expect(listEventFiles(event.id)).toHaveLength(2);
  });

  it("section.remove borra los archivos de todas sus piezas y solo esos", async () => {
    const event = await newEvent();
    const [first, second] = event.sections;
    const gone = [
      addFile(event.id, await addItem(event.id, first.id)),
      addFile(event.id, await addItem(event.id, first.id)),
    ];
    const kept = addFile(event.id, await addItem(event.id, second.id));
    await ok(event.id, { op: "section.remove", id: first.id });
    expect(gone.map((f) => fs.existsSync(f))).toEqual([false, false]);
    expect(fs.existsSync(kept)).toBe(true);
    expect(listEventFiles(event.id)).toHaveLength(1);
  });

  it("quitar una pieza o bloque de otro evento da 404 y no borra ningún archivo", async () => {
    const owner = await newEvent();
    const other = await newEvent("Boda Eva");
    const sectionId = owner.sections[0].id;
    const itemId = await addItem(owner.id, sectionId);
    const file = addFile(owner.id, itemId);
    for (const op of [{ op: "item.remove", id: itemId }, { op: "section.remove", id: sectionId }]) {
      expect((await ops(other.id, op)).status, op.op).toBe(404);
      expect((await ops("nope", op)).status, op.op).toBe(404);
    }
    expect(fs.existsSync(file)).toBe(true);
    expect(listEventFiles(owner.id)).toHaveLength(1);
  });
});

describe("DELETE", () => {
  it("400 con un nombre distinto y el evento sigue, con sus archivos", async () => {
    const { id } = await newEvent();
    const file = addFile(id);
    for (const confirmName of ["boda ana", "Otra"]) {
      const res = await remove(id, { confirmName });
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "name_mismatch" });
    }
    expect((await remove(id, {})).status).toBe(400);
    expect((await remove(id, "{nope")).status).toBe(400);
    expect((await read(id)).status).toBe(200);
    expect(fs.existsSync(file)).toBe(true);
  });

  it("con el nombre correcto borra el evento y sus archivos del disco", async () => {
    const event = await newEvent();
    const files = [addFile(event.id), addFile(event.id, await addItem(event.id, event.sections[0].id))];
    const res = await remove(event.id, { confirmName: "  Boda Ana " });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ deleted: true });
    expect(files.map((f) => fs.existsSync(f))).toEqual([false, false]);
    expect((await read(event.id)).status).toBe(404);
  });

  it("si la base de datos no deja borrar el evento, sus archivos siguen", async () => {
    const { id } = await newEvent();
    const file = addFile(id);
    getDb().exec("CREATE TRIGGER no_borrar BEFORE DELETE ON events BEGIN SELECT RAISE(ABORT, 'no'); END");
    await expect(remove(id, { confirmName: "Boda Ana" })).rejects.toThrow();
    expect(fs.existsSync(file)).toBe(true);
    expect(listEventFiles(id)).toHaveLength(1);
  });

  it("404 para un evento desconocido", async () => {
    expect((await remove("nope", { confirmName: "X" })).status).toBe(404);
  });
});

describe("from-inquiry", () => {
  it("dos veces devuelve el mismo evento", async () => {
    const inquiry = createInquiry({
      type: "wedding", contactName: "Ana", contactEmail: "a@x.com", contactPhone: "5551234567", sourceChannel: "manual",
    });
    const a = await fromInquiry({ inquiryId: inquiry.id });
    const b = await fromInquiry({ inquiryId: inquiry.id });
    expect([a.status, b.status]).toEqual([200, 200]);
    expect((await b.json()).event.id).toBe((await a.json()).event.id);
    expect((await (await list()).json()).events).toHaveLength(1);
  });

  it("404 para una solicitud desconocida y 400 sin inquiryId", async () => {
    const res = await fromInquiry({ inquiryId: "nope" });
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "not_found" });
    expect((await fromInquiry({})).status).toBe(400);
  });
});
