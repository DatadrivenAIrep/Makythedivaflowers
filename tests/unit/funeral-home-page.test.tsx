// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { PRODUCTS } from "@/data/products";
import { SYMPATHY_PRODUCT_SLUGS } from "@/data/sympathy-pieces";

vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const messages = { en: (await import("@/messages/en.json")).default, es: (await import("@/messages/es.json")).default };
  return {
    setRequestLocale: () => {},
    getTranslations: async ({ locale, namespace }: { locale: "en" | "es"; namespace: "funeral_home" }) =>
      createTranslator({ locale, messages: messages[locale], namespace }),
  };
});
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));

const page = await import("@/app/[locale]/funeral-homes/[slug]/page");
const { SympathyFuneralHomes } = await import("@/components/sympathy/SympathyFuneralHomes");
const sitemap = (await import("@/app/sitemap")).default;

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  runMigrations();
  const address = { street1: "75 Mineola Ave", city: "Roslyn Heights", state: "NY", zip: "11577", country: "US" };
  const insert = getDb().prepare(
    "INSERT INTO funeral_homes (id, name, phone, address_json, status, slug, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
  );
  insert.run("h1", "Roslyn Heights Funeral Home", "5165550199", JSON.stringify(address), "active", "roslyn-heights", "2026-12-28");
  insert.run("h2", "Pausada", null, JSON.stringify(address), "paused", "pausada", "2026-12-28");
});
afterEach(() => {
  closeDb();
  vi.unstubAllEnvs();
});

const params = (locale: "en" | "es", slug: string) => ({ params: Promise.resolve({ locale, slug }) });
const render = async (locale: "en" | "es", slug = "roslyn-heights") =>
  renderToStaticMarkup(await page.default(params(locale, slug)));
const textOf = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'");

describe("la página de la funeraria", () => {
  it("la página pide no indexarse y muestra la línea de comisión", async () => {
    const meta = await page.generateMetadata(params("en", "roslyn-heights"));
    expect(meta.robots).toEqual({ index: false });
    expect(meta).not.toHaveProperty("alternates");
    expect(page.dynamic).toBe("force-dynamic");

    const html = await render("en");
    const text = textOf(html);
    expect(text).toContain("Flowers for the families of Roslyn Heights Funeral Home");
    expect(text).toContain("We deliver directly to 75 Mineola Ave, Roslyn Heights, NY 11577.");
    expect(text).toContain("Prefer to talk? Call 516 484 3456.");
    expect(html).toContain('href="tel:+15164843456"');
    expect(html).toMatch(/<p class="[^"]*text-sm[^"]*">The funeral home may receive a commission on orders\.<\/p>/);
    expect(html.indexOf("may receive a commission")).toBeLessThan(html.indexOf("<ul"));
    expect(text).not.toContain("516 555 0199");
    expect(text).not.toContain("(516) 555-0199");
  });

  it("habla de tú en español", async () => {
    const text = textOf(await render("es"));
    expect(text).toContain("Flores para las familias de Roslyn Heights Funeral Home");
    expect(text).toContain("Entregamos directo en 75 Mineola Ave, Roslyn Heights, NY 11577.");
    expect(text).toContain("¿Prefieres hablar? Llama al 516 484 3456.");
    expect(text).toContain("La funeraria puede recibir una comisión por los pedidos.");
  });

  it("enseña las piezas de condolencias y luego las tres pequeñas", async () => {
    const html = await render("en");
    const shown = [...html.matchAll(/href="\/en\/product\/([^"]+)"/g)].map((m) => m[1]);
    const active = new Set(PRODUCTS.filter((p) => p.active).map((p) => p.slug));
    expect(shown).toEqual(
      [...SYMPATHY_PRODUCT_SLUGS, "serene-lavender", "celestial-peace", "monstera-mood"].filter((s) => active.has(s)),
    );
  });

  it.each(["pausada", "no-existe", "ROSLYN%20HEIGHTS"])("%s redirige a /sympathy", async (slug) => {
    await expect(render("es", slug)).rejects.toThrow("REDIRECT /es/sympathy");
    await expect(page.generateMetadata(params("es", slug))).resolves.toEqual({ robots: { index: false } });
  });

  it("no sale en el sitemap", () => {
    expect(sitemap().filter((e) => e.url.includes("funeral-homes"))).toEqual([]);
  });
});

it.each(["en", "es"] as const)("/sympathy ya no promete descuentos de partner (%s)", (locale) => {
  const text = textOf(renderToStaticMarkup(<SympathyFuneralHomes locale={locale} />));
  expect(text).not.toMatch(/exclusiv|discount|descuento|pricing|precio|%/i);
  expect(text).toContain(locale === "en" ? "A page of your own for the families" : "Una página propia para las familias");
  expect(text).toContain(locale === "en" ? "Commission by agreement" : "Comisión según convenio");
});
