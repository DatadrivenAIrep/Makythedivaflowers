// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { closeDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { applyEventOp, createEvent } from "@/lib/event-storage";
import { listMaterialsWithUsage } from "@/lib/material-storage";

const requireAdminMock = vi.fn();
vi.mock("@/lib/admin-auth", () => ({ requireAdmin: (...a: unknown[]) => requireAdminMock(...a) }));

import { GET, POST } from "@/app/api/admin/materials/route";
import { PATCH } from "@/app/api/admin/materials/[id]/route";
import { POST as MERGE } from "@/app/api/admin/materials/[id]/merge/route";

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  runMigrations();
  requireAdminMock.mockReset().mockReturnValue(true);
});
afterEach(() => { closeDb(); vi.unstubAllEnvs(); });

const req = (method: string, body?: unknown, url = "http://x") =>
  new Request(url, {
    method,
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

const list = (query = "") => GET(req("GET", undefined, `http://x/api/admin/materials${query}`));
const create = (body: unknown) => POST(req("POST", body));
const patch = (id: string, body: unknown) => PATCH(req("PATCH", body), ctx(id));
const merge = (id: string, body: unknown) => MERGE(req("POST", body), ctx(id));

async function make(name: string, kind = "flower") {
  return (await (await create({ kind, name })).json()).material;
}

/** Puts the material in a recipe of a new event. */
function useInRecipe(materialId: string): void {
  const event = createEvent({ name: "Boda", type: "wedding" });
  const added = applyEventOp(event.id, { op: "item.add", sectionId: event.sections[0].id, name: "Centro" });
  if (!added.ok) throw new Error(added.error);
  const set = applyEventOp(event.id, {
    op: "recipe.set",
    itemId: added.sheet.sections[0].items[0].id,
    lines: [{ materialId, qtyPerItem: 2, rented: false }],
  });
  if (!set.ok) throw new Error(set.error);
}

describe("sin sesión", () => {
  it.each([
    ["GET /materials", () => list()],
    ["POST /materials", () => create({ kind: "flower", name: "Rosa" })],
    ["PATCH /materials/[id]", () => patch("x", { name: "Y" })],
    ["POST /materials/[id]/merge", () => merge("x", { intoId: "y" })],
  ])("401 en %s", async (_route, call) => {
    requireAdminMock.mockReturnValue(false);
    const res = await call();
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "unauthorized" });
  });
});

describe("POST y GET", () => {
  it("crea, y un duplicado devuelve created:false con el mismo material", async () => {
    const a = await (await create({ kind: "flower", name: "Peonía", color: "rosada" })).json();
    const b = await (await create({ kind: "flower", name: " peonia ", color: "ROSADA" })).json();
    expect(a.created).toBe(true);
    expect(b).toEqual({ material: a.material, created: false });
  });

  it("400 con datos inválidos o JSON roto, y no crea nada", async () => {
    for (const body of [
      "{nope",
      { kind: "flower", name: "  " },
      { kind: "flower", name: 3 },
      { kind: "other", name: "X" },
      { kind: "flower", name: "X", unit: "kg" },
      { kind: "flower", name: "X", rentableDefault: "si" },
    ]) {
      const res = await create(body);
      expect(res.status, JSON.stringify(body)).toBe(400);
      expect(await res.json()).toEqual({ error: "invalid" });
    }
    expect(listMaterialsWithUsage()).toEqual([]);
  });

  it("busca por texto y tipo", async () => {
    await make("Rosa");
    await make("Lirio");
    await make("Base rosa", "base");
    const names = async (q: string) => (await (await list(q)).json()).materials.map((m: { name: string }) => m.name);
    expect(await names("?q=ros&kind=flower")).toEqual(["Rosa"]);
    expect(await names("?q=ros")).toEqual(["Rosa", "Base rosa"]);
    expect((await list("?kind=other")).status).toBe(400);
  });

  it("usage=1 devuelve en cuántas piezas se usa cada uno", async () => {
    const rosa = await make("Rosa");
    await make("Lirio");
    useInRecipe(rosa.id);
    const { materials } = await (await list("?usage=1")).json();
    expect(materials.map((m: { name: string; usedInItems: number }) => [m.name, m.usedInItems])).toEqual([
      ["Lirio", 0],
      ["Rosa", 1],
    ]);
  });
});

describe("PATCH", () => {
  it("renombra", async () => {
    const m = await make("Rosa");
    const res = await patch(m.id, { name: " Clavel " });
    expect(res.status).toBe(200);
    expect((await res.json()).material).toMatchObject({ id: m.id, name: "Clavel" });
  });

  it("409 al renombrar a uno existente", async () => {
    await make("Rosa");
    const m = await make("Clavel");
    const res = await patch(m.id, { name: "rosa" });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "duplicate" });
  });

  it("409 in_use al cambiar la unidad de un material en una receta", async () => {
    const m = await make("Rosa");
    useInRecipe(m.id);
    const res = await patch(m.id, { unit: "bunch" });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "in_use" });
  });

  it("400 inválido y 404 desconocido", async () => {
    const m = await make("Rosa");
    for (const body of ["{nope", { name: "" }, { name: null }, { unit: "unit" }]) {
      const res = await patch(m.id, body);
      expect(res.status, JSON.stringify(body)).toBe(400);
      expect(await res.json()).toEqual({ error: "invalid" });
    }
    expect((await patch("nope", { name: "X" })).status).toBe(404);
  });
});

describe("merge", () => {
  it("fusiona el de la URL dentro de intoId", async () => {
    const from = await make("Rosa A");
    const into = await make("Rosa B");
    const res = await merge(from.id, { intoId: into.id });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(listMaterialsWithUsage().map((m) => m.id)).toEqual([into.id]);
  });

  it("400 con el error de la fusión, 404 si no existe", async () => {
    const flower = await make("Rosa");
    const base = await make("Florero", "base");
    for (const [intoId, error] of [[flower.id, "same"], [base.id, "kind_mismatch"]]) {
      const res = await merge(flower.id, { intoId });
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error });
    }
    expect((await merge(flower.id, {})).status).toBe(400);
    expect((await merge(flower.id, "{nope")).status).toBe(400);
    const missing = await merge("nope", { intoId: flower.id });
    expect(missing.status).toBe(404);
    expect(await missing.json()).toEqual({ error: "not_found" });
    expect(listMaterialsWithUsage()).toHaveLength(2);
  });
});
