// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { buttonSnippet, referralQrUrl, referralUrl } from "@/lib/referral-link";
import { readReferral, REFERRAL_COOKIE } from "@/lib/referral-cookie";
import { GET as web } from "@/app/f/[slug]/route";
import { GET as qr } from "@/app/f/[slug]/qr/route";

const SITE = "https://makythedivaflowers.com";

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
  runMigrations();
  addHome("h1", "roslyn-heights", "active");
  addHome("h2", "mineola", "active");
  addHome("h3", "pausada", "paused");
});
afterEach(() => {
  closeDb();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function addHome(id: string, slug: string, status: string) {
  getDb()
    .prepare("INSERT INTO funeral_homes (id, name, address_json, status, slug, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(id, slug, JSON.stringify({ street1: "1 Main St", city: "Roslyn", state: "NY", zip: "11576", country: "US" }), status, slug, new Date().toISOString());
}

type Route = typeof web;
function hit(route: Route, slug: string, headers: Record<string, string> = {}, host = "makythedivaflowers.com") {
  const req = new Request(`https://${host}/f/${slug}`, { headers: { host, ...headers } });
  return route(req, { params: Promise.resolve({ slug }) });
}

const cookieOf = (res: Response) => res.headers.get("set-cookie");
const referralOf = (res: Response) => readReferral(cookieOf(res)!.split(";")[0], new Date());

describe("referral link", () => {
  it("pone la cookie y lleva a la página en el idioma del navegador", async () => {
    const res = await hit(web, "roslyn-heights", { "accept-language": "es-US,es;q=0.9,en;q=0.8" });
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("/es/funeral-homes/roslyn-heights");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    const cookie = cookieOf(res)!;
    expect(cookie).toContain(`${REFERRAL_COOKIE}=roslyn-heights.web.`);
    for (const attr of ["HttpOnly", "Secure", "SameSite=Lax", "Path=/", "Max-Age=2592000"]) {
      expect(cookie.split("; ")).toContain(attr);
    }
    expect(referralOf(res)).toMatchObject({ slug: "roslyn-heights", via: "web" });
  });

  it.each([
    [{}, "en"],
    [{ "accept-language": "en-US,es;q=0.9" }, "en"],
    [{ "accept-language": "ES" }, "es"],
    [{ "accept-language": "es", cookie: "a=1; NEXT_LOCALE=en" }, "en"],
    [{ "accept-language": "en", cookie: "NEXT_LOCALE=es" }, "es"],
    [{ "accept-language": "es", cookie: "NEXT_LOCALE=fr" }, "es"],
  ] as [Record<string, string>, string][])("con %o el idioma es %s", async (headers, locale) => {
    const res = await hit(web, "roslyn-heights", headers);
    expect(res.headers.get("location")).toBe(`/${locale}/funeral-homes/roslyn-heights`);
  });

  it("el QR guarda la vía qr", async () => {
    const res = await hit(qr, "roslyn-heights");
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("/en/funeral-homes/roslyn-heights");
    expect(referralOf(res)).toMatchObject({ slug: "roslyn-heights", via: "qr" });
  });

  it("un segundo link reemplaza al primero", async () => {
    const first = await hit(web, "roslyn-heights");
    const second = await hit(web, "mineola", { cookie: cookieOf(first)!.split(";")[0] });
    expect(cookieOf(second)!.startsWith(`${REFERRAL_COOKIE}=mineola.web.`)).toBe(true);
    expect(cookieOf(second)).toContain("Path=/;");
  });

  it.each(["no-existe", "ROSLYN%20HEIGHTS", "pausada", "%E0%A4%A", "<script>"])(
    "%s lleva a /sympathy sin cookie y sin 404",
    async (slug) => {
      const res = await hit(web, slug, { "accept-language": "es" });
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toBe("/es/sympathy");
      expect(res.headers.get("cache-control")).toBe("private, no-store");
      expect(cookieOf(res)).toBeNull();
    },
  );

  it("mayúsculas en un slug válido funcionan", async () => {
    const res = await hit(web, "Roslyn-HEIGHTS");
    expect(res.headers.get("location")).toBe("/en/funeral-homes/roslyn-heights");
    expect(referralOf(res)).toMatchObject({ slug: "roslyn-heights" });
  });

  it.each(["localhost:3000", "127.0.0.1:3000"])("en %s la cookie va sin Secure", async (host) => {
    const res = await hit(web, "mineola", {}, host);
    expect(cookieOf(res)!.split("; ")).not.toContain("Secure");
    expect(cookieOf(res)).toContain("HttpOnly");
  });

  it("detrás del proxy manda el host público, no el de la URL interna", async () => {
    const res = await web(new Request("http://localhost:3000/f/mineola", { headers: { host: "makythedivaflowers.com" } }), {
      params: Promise.resolve({ slug: "mineola" }),
    });
    expect(cookieOf(res)!.split("; ")).toContain("Secure");
  });

  it("si falla la base de datos lleva a /sympathy y lo registra", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    getDb().exec("DROP TABLE funeral_homes");
    const res = await hit(web, "mineola");
    expect(res.headers.get("location")).toBe("/en/sympathy");
    expect(cookieOf(res)).toBeNull();
    expect(JSON.parse(log.mock.calls[0][0] as string)).toMatchObject({ event: "referral_link_failed" });
  });
});

describe("link y botón", () => {
  it("arma el link y el del QR", () => {
    expect(referralUrl("mineola")).toBe(`${SITE}/f/mineola`);
    expect(referralQrUrl("mineola")).toBe(`${SITE}/f/mineola/qr`);
  });

  it.each([["en", "Send flowers"], ["es", "Enviar flores"]] as const)("el botón en %s es un solo enlace", (locale, label) => {
    const html = buttonSnippet("mineola", locale);
    expect(html).toMatch(
      new RegExp(`^<a href="${SITE}/f/mineola" target="_blank" rel="noopener" style="[^"<>]*min-height:44px[^"<>]*">${label}</a>$`),
    );
  });

  it("un slug indebido no puede inyectar marcado", () => {
    const html = buttonSnippet('x"><script>alert(1)</script>', "en");
    expect(html).not.toContain("<script");
    expect(html.match(/</g)).toHaveLength(2);
  });
});
