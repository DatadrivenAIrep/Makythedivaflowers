import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import type { Product } from "@/types/product";
import ProductPricesPage from "@/components/admin/products/ProductPricesPage";

vi.mock("@/lib/product-image-dims", () => ({ productImageDims: () => ({ width: 1800, height: 2400 }) }));

const product = (id: string, name: string): Product => ({
  id, slug: id, addedAt: "2026-10-01", title: { en: `${name} EN`, es: name }, category: "arrangements",
  blurb: { en: "", es: "" }, description: { en: "", es: "" },
  images: [{ src: `/products/${id}.jpg`, alt: { en: "", es: "" }, aspect: "4/5" }],
  variants: [
    { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 8000 },
    { id: "deluxe", label: { en: "Deluxe", es: "Deluxe" }, priceCents: 12000 },
  ],
  tags: [], occasions: [], colorFamily: [], active: true, seo: { title: { en: "", es: "" }, description: { en: "", es: "" } },
});

const PRICES = "/api/admin/product-prices";
const IMAGES = "/api/admin/product-images";
const ok = (body: unknown = { ok: true }) => new Response(JSON.stringify(body));
/** What each request answers, by "METHOD url"; anything else goes well. */
let next: Record<string, () => Promise<Response>>;
let user: ReturnType<typeof userEvent.setup>;

beforeEach(() => {
  next = {};
  user = userEvent.setup();
  vi.stubGlobal("fetch", vi.fn((url: string, init?: RequestInit) => (next[`${init?.method} ${url}`] ?? (async () => ok()))()));
});
afterEach(() => vi.unstubAllGlobals());

const view = () => render(
  <NextIntlClientProvider locale="es" messages={esMessages}>
    <ProductPricesPage products={[product("rosas", "Rosas Rojas"), product("lirios", "Lirios")]} initialOverrides={[]}
      initialImageOverrides={[{ productId: "lirios", src: "/products/lirios-custom-1.jpg", updatedAt: "2026-12-01" }]} initialTvVisibility={{}} />
  </NextIntlClientProvider>,
);
const card = (name: string) => screen.getByRole("listitem", { name });
const button = (name: string) => screen.getByRole("button", { name });
const calls = (method: string) => vi.mocked(fetch).mock.calls.filter(([, init]) => init?.method === method);
const fail = async () => new Response("{}", { status: 500 });

async function editPrice(typed: string, who = "Rosas Rojas, Deluxe") {
  await user.click(button(`Editar precio, ${who}`));
  const box = within(card(who.split(",")[0])).getByRole("textbox");
  await user.clear(box);
  if (typed) await user.type(box, typed);
  await user.click(button(`Guardar precio, ${who}`));
}

it.each([["85,50", 8550, "$85.50"], ["1,250", 125000, "$1,250.00"], ["$90", 9000, "$90.00"], ["0", 0, "$0.00"]])("reads %s", async (typed, cents, shown) => {
  view();
  await editPrice(typed);
  expect(JSON.parse(String(calls("PUT")[0][1]!.body))).toEqual({ productId: "rosas", variantId: "deluxe", priceCents: cents });
  expect(await within(card("Rosas Rojas")).findByText(shown)).toBeInTheDocument();
  expect(screen.getByText("Base: $120.00")).toBeInTheDocument();
  expect(button("Editar precio, Rosas Rojas, Deluxe")).toHaveFocus();
});

it.each(["", "12x", "-5"])("«%s» is not a price: says so and saves nothing", async (typed) => {
  view();
  await editPrice(typed);
  expect(calls("PUT")).toHaveLength(0);
  const box = within(card("Rosas Rojas")).getByRole("textbox");
  expect(box).toHaveAccessibleDescription(/Escribe un precio/);
  expect(box).toHaveFocus();
});

it("saving one price doesn't close another being edited", async () => {
  let release = () => {};
  next[`PUT ${PRICES}`] = () => new Promise((r) => { release = () => r(ok()); });
  view();
  await editPrice("85");
  await user.click(button("Editar precio, Lirios, Deluxe"));
  release();
  await screen.findByText("Guardado");
  expect(within(card("Lirios")).getByRole("textbox")).toBeInTheDocument();
});

it("a price that was not saved stays typed, and says so", async () => {
  next[`PUT ${PRICES}`] = fail;
  view();
  await editPrice("85");
  expect(await within(card("Rosas Rojas")).findByRole("alert")).toHaveTextContent("El precio no se guardó");
  expect(within(card("Rosas Rojas")).getByRole("textbox")).toHaveValue("85");
});

it("two quick presses save a price once", async () => {
  let release = () => {};
  next[`PUT ${PRICES}`] = () => new Promise((r) => { release = () => r(ok()); });
  view();
  await user.click(button("Editar precio, Rosas Rojas, Deluxe"));
  await user.dblClick(button("Guardar precio, Rosas Rojas, Deluxe"));
  release();
  await screen.findByText("Guardado");
  expect(calls("PUT")).toHaveLength(1);
});

it("Escape leaves a price as it was", async () => {
  view();
  await user.click(button("Editar precio, Rosas Rojas, Deluxe"));
  await user.keyboard("9{Escape}");
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(within(card("Rosas Rojas")).getByText("$120.00")).toBeInTheDocument();
});

const upload = (name: string) =>
  user.upload(card(name).querySelector<HTMLInputElement>('input[type="file"]')!, new File(["x"], "foto.jpg", { type: "image/jpeg" }));

it("a photo that did not upload says so on its product", async () => {
  next[`POST ${IMAGES}`] = fail;
  view();
  await upload("Rosas Rojas");
  expect(await within(card("Rosas Rojas")).findByRole("alert")).toHaveTextContent("La foto no se guardó");
  expect(within(card("Lirios")).queryByRole("alert")).toBeNull();
});

it("a photo that uploaded is shown at once", async () => {
  next[`POST ${IMAGES}`] = async () => ok({ src: "/products/rosas-custom-9.jpg" });
  view();
  await upload("Rosas Rojas");
  await waitFor(() => expect(card("Rosas Rojas").querySelector("img")!.src).toContain("rosas-custom-9"));
  expect(button("Restaurar foto original, Rosas Rojas")).toBeInTheDocument();
});

it("a photo that could not be restored stays, and says so", async () => {
  next[`DELETE ${IMAGES}`] = fail;
  view();
  await user.click(button("Restaurar foto original, Lirios"));
  expect(await within(card("Lirios")).findByRole("alert")).toBeInTheDocument();
  expect(card("Lirios").querySelector("img")!.src).toContain("lirios-custom-1");
});

it("after restoring a price or a photo, the keyboard stays on that product", async () => {
  view();
  await editPrice("85");
  await user.click(button("Restaurar precio base, Rosas Rojas, Deluxe"));
  expect(await within(card("Rosas Rojas")).findByText("$120.00")).toBeInTheDocument();
  expect(button("Editar precio, Rosas Rojas, Deluxe")).toHaveFocus();
  await user.click(button("Restaurar foto original, Lirios"));
  await waitFor(() => expect(button("Cambiar foto, Lirios")).toHaveFocus());
});

it("the TV switch that failed says so on its product", async () => {
  next["PUT /api/admin/tv-showcase"] = fail;
  view();
  await user.click(screen.getByRole("switch", { name: "En la TV — Lirios" }));
  expect(await within(card("Lirios")).findByRole("alert")).toBeInTheDocument();
});

it("a search hides the rest without losing a price being typed, and says when nothing matches", async () => {
  view();
  await user.click(button("Editar precio, Rosas Rojas, Deluxe"));
  await user.keyboard("99");
  const search = screen.getByRole("searchbox");
  await user.type(search, "lirios");
  expect(screen.queryByRole("listitem", { name: "Rosas Rojas" })).toBeNull();
  await user.type(search, "zzz");
  expect(screen.getByText("Ningún producto coincide.")).toBeInTheDocument();
  await user.clear(search);
  expect(within(card("Rosas Rojas")).getByRole("textbox")).toHaveValue("99");
});
