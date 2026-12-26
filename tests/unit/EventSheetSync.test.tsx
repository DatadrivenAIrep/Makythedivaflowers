import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import EventSheetView from "@/components/admin/events/EventSheetView";
import { POST as OPS } from "@/app/api/admin/events/[id]/ops/route";
import { GET, PATCH } from "@/app/api/admin/events/[id]/route";
import { closeDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { applyEventOp, createEvent, getEvent, type ChargeInput, type EventOp, type RecipeInput } from "@/lib/event-storage";
import type { EventSheet } from "@/lib/events";
import { findOrCreateMaterial, mergeMaterials } from "@/lib/material-storage";

// The sheet against the real routes and an in-memory database: what matters here is what ends up stored.
vi.mock("@/lib/admin-auth", () => ({ requireAdmin: () => true }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

const STALE = "Esto cambió en otro aparato";
let eventId: string;
let itemId: string;
let rose: string;
let lila: string;
/** What the page was rendered with. */
let page: EventSheet;
/** Statuses of the saves, in order. */
let statuses: number[];
/** Set to hold every request until it is called. */
let gate: Promise<void> | null;

/** A change made on another device. */
function elsewhere(op: EventOp): EventSheet {
  const result = applyEventOp(eventId, op);
  if (!result.ok) throw new Error(result.error);
  return result.sheet;
}

const line = (materialId: string, qtyPerItem: number, rented = false): RecipeInput => ({ materialId, qtyPerItem, rented });
const charge = (label: string, amountCents: number): ChargeInput => ({ label, amountCents, per: "item" });
const stored = () => getEvent(eventId)!.sections[0].items[0];
const recipe = () => stored().recipe.map((l) => line(l.materialId, l.qtyPerItem, l.rented));
const charges = () => stored().charges.map((c) => charge(c.label, c.amountCents));

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  runMigrations();
  statuses = [];
  gate = null;
  rose = findOrCreateMaterial({ kind: "flower", name: "Rosa" }).material.id;
  lila = findOrCreateMaterial({ kind: "flower", name: "Lila" }).material.id;
  const event = createEvent({ name: "Boda Ana", type: "wedding" });
  eventId = event.id;
  itemId = elsewhere({ op: "item.add", sectionId: event.sections[0].id, name: "Centro" }).sections[0].items[0].id;
  elsewhere({ op: "charges.set", itemId, charges: [charge("Renta", 1500), charge("Montaje", 5000)] });
  page = elsewhere({ op: "recipe.set", itemId, lines: [line(rose, 8), line(lila, 2)] });

  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if (gate) await gate;
    const req = new Request(`http://x${url}`, { method: init?.method, headers: init?.headers, body: init?.body });
    const ctx = { params: Promise.resolve({ id: eventId }) };
    if (!init?.method) return GET(req, ctx);
    const res = await (init.method === "PATCH" ? PATCH(req, ctx) : OPS(req, ctx));
    statuses.push(res.status);
    return res;
  });
});
afterEach(() => { closeDb(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

/** Lets the queue run dry. */
const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 30)); });

async function open() {
  render(
    <NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>
      <EventSheetView locale="es" today="2027-01-10" initial={{ sheet: page, files: [] }} />
    </NextIntlClientProvider>,
  );
  await settle();
  // An empty description waits behind a button.
  for (const button of screen.queryAllByRole("button", { name: "+ Descripción" })) fireEvent.click(button);
}

const field = (name: string) => screen.getByRole("textbox", { name });
const typeIn = (name: string, value: string) => fireEvent.change(field(name), { target: { value } });
const comeBack = async () => {
  act(() => { document.dispatchEvent(new Event("visibilitychange")); });
  await settle();
};

describe("the sheet and changes made elsewhere", () => {
  it("shows the newest recipe when the page comes back with an old copy", async () => {
    elsewhere({ op: "recipe.set", itemId, lines: [line(rose, 20)] });
    await open();
    expect(field("Cantidad de Rosa")).toHaveValue("20");
    expect(screen.queryByRole("textbox", { name: "Cantidad de Lila" })).toBeNull();
  });

  it.each(["visibilitychange", "pageshow"])("reloads on %s without touching what is being typed", async (event) => {
    await open();
    typeIn("Descripción", "Alto y suel");
    elsewhere({ op: "item.update", id: itemId, quantity: 14 });
    act(() => { (event === "pageshow" ? window : document).dispatchEvent(new Event(event)); });
    await settle();
    expect(field("Cantidad de piezas")).toHaveValue("14");
    expect(field("Descripción")).toHaveValue("Alto y suel");
  });

  it("says nothing when reloading by itself fails", async () => {
    await open();
    vi.stubGlobal("fetch", async () => { throw new Error("offline"); });
    await comeBack();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps both of two quick edits, without a false conflict", async () => {
    await open();
    let release: () => void = () => {};
    gate = new Promise((resolve) => { release = resolve; });
    typeIn("Cantidad de Rosa", "9");
    fireEvent.blur(field("Cantidad de Rosa"));
    typeIn("Cantidad de Lila", "3");
    fireEvent.blur(field("Cantidad de Lila"));
    typeIn("Cantidad de Rosa", "10");
    fireEvent.blur(field("Cantidad de Rosa"));
    fireEvent.click(screen.getByRole("button", { name: "Quitar Renta" }));
    typeIn("Monto de Montaje", "60");
    fireEvent.blur(field("Monto de Montaje"));
    await act(async () => { release(); });
    await settle();
    expect(statuses).toEqual([200, 200, 200, 200, 200]);
    expect(recipe()).toEqual([line(rose, 10), line(lila, 3)]);
    expect(charges()).toEqual([charge("Montaje", 6000)]);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("does not overwrite a recipe changed elsewhere: it reloads and asks to repeat", async () => {
    await open();
    elsewhere({ op: "recipe.set", itemId, lines: [line(rose, 20), line(lila, 2)] });
    typeIn("Cantidad de Lila", "5");
    fireEvent.blur(field("Cantidad de Lila"));
    await settle();
    expect(statuses).toEqual([409]);
    expect(recipe()).toEqual([line(rose, 20), line(lila, 2)]);
    expect(screen.getByRole("alert")).toHaveTextContent(STALE);
    expect(field("Cantidad de Rosa")).toHaveValue("20");
    expect(field("Cantidad de Lila")).toHaveValue("2");
    // Repeating it works.
    typeIn("Cantidad de Lila", "5");
    fireEvent.blur(field("Cantidad de Lila"));
    await settle();
    expect(recipe()).toEqual([line(rose, 20), line(lila, 5)]);
  });

  it("does not overwrite a quantity that changed elsewhere while it was being typed", async () => {
    await open();
    typeIn("Cantidad de Rosa", "9");
    elsewhere({ op: "recipe.set", itemId, lines: [line(rose, 20), line(lila, 2)] });
    await comeBack();
    expect(field("Cantidad de Rosa")).toHaveValue("9");
    fireEvent.blur(field("Cantidad de Rosa"));
    await settle();
    expect(recipe()).toEqual([line(rose, 20), line(lila, 2)]);
    expect(screen.getByRole("alert")).toHaveTextContent(STALE);
    expect(field("Cantidad de Rosa")).toHaveValue("20");
  });

  it("never puts a charge's new name on another charge that took its place", async () => {
    await open();
    typeIn("Concepto de Renta", "Renta de base");
    elsewhere({ op: "charges.set", itemId, charges: [charge("Montaje", 5000)] });
    await comeBack();
    fireEvent.blur(field("Concepto de Montaje"));
    await settle();
    expect(charges()).toEqual([charge("Montaje", 5000)]);
    expect(screen.getByRole("alert")).toHaveTextContent(STALE);
    expect(field("Concepto de Montaje")).toHaveValue("Montaje");
  });

  it("reloads and says so when a material was merged into another", async () => {
    await open();
    mergeMaterials(rose, lila);
    typeIn("Cantidad de Rosa", "9");
    fireEvent.blur(field("Cantidad de Rosa"));
    await settle();
    expect(recipe()).toEqual([line(lila, 10)]);
    expect(screen.getByRole("alert")).toHaveTextContent(STALE);
    expect(field("Cantidad de Lila")).toHaveValue("10");
    expect(screen.queryByRole("textbox", { name: "Cantidad de Rosa" })).toBeNull();
  });

  it("treats removing what is already gone as done", async () => {
    vi.stubGlobal("confirm", () => true);
    await open();
    elsewhere({ op: "item.remove", id: itemId });
    fireEvent.click(screen.getByRole("button", { name: "Más opciones: Centro" }));
    fireEvent.click(within(screen.getByRole("article")).getByRole("button", { name: "Borrar la pieza Centro" }));
    await settle();
    expect(screen.queryByRole("article")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
