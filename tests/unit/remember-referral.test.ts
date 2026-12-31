// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { encodeReferral, readReferral } from "@/lib/referral-cookie";
import { GET as link } from "@/app/f/[slug]/route";
import { POST } from "@/app/api/referral/route";

const HOST = "makythedivaflowers.com";

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  runMigrations();
  for (const [id, status] of [["roslyn", "active"], ["mineola", "active"], ["pausada", "paused"]]) {
    getDb()
      .prepare("INSERT INTO funeral_homes (id, name, address_json, status, slug, created_at) VALUES (?, ?, ?, ?, ?, ?)")
      .run(id, id, JSON.stringify({ street1: "1 Main St", city: "Roslyn", state: "NY", zip: "11576", country: "US" }), status, id, "2026-12-28");
  }
});
afterEach(() => {
  closeDb();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const SAME = { "sec-fetch-site": "same-origin", origin: `https://${HOST}` };
function open(slug: unknown, headers: Record<string, string> = SAME, host = HOST) {
  return POST(new Request("http://localhost:3000/api/referral", {
    method: "POST", headers: { host, "content-type": "application/json", ...headers }, body: JSON.stringify({ slug }),
  }));
}
const cookieOf = (res: Response) => res.headers.get("set-cookie");
const kept = (slug: string, via: "web" | "qr", ago = 0) => `diva_ref=${encodeReferral(slug, via, new Date(Date.now() - ago))}`;

describe("la página de la funeraria recuerda quién la abrió", () => {
  it("pone la misma cookie que el link, con vía web", async () => {
    const res = await open("roslyn");
    expect(res.status).toBe(204);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(readReferral(cookieOf(res)!.split(";")[0], new Date())).toMatchObject({ slug: "roslyn", via: "web" });
    const viaLink = await link(new Request(`https://${HOST}/f/roslyn`, { headers: { host: HOST } }), { params: Promise.resolve({ slug: "roslyn" }) });
    const attributes = (r: Response) => cookieOf(r)!.split("; ").slice(1);
    expect(attributes(res)).toEqual(attributes(viaLink));
    expect(attributes(res)).toContain("Secure");
  });

  it("no toca una visita por QR que sigue vigente", async () => {
    expect(cookieOf(await open("roslyn", { ...SAME, cookie: kept("roslyn", "qr", 86_400_000) }))).toBeNull();
  });

  it.each([
    ["de otra funeraria", () => kept("mineola", "qr", 1000)],
    ["vencida", () => kept("roslyn", "qr", 31 * 86_400_000)],
    ["ilegible", () => "diva_ref=%E0%A4%A"],
  ])("reemplaza una cookie %s", async (_, cookie) => {
    expect(cookieOf(await open("roslyn", { ...SAME, cookie: cookie() }))).toMatch(/^diva_ref=roslyn\.web\./);
  });

  it.each([
    ["otro sitio", { "sec-fetch-site": "cross-site", origin: "https://otro.com" }],
    ["un subdominio", { "sec-fetch-site": "same-site", origin: `https://x.${HOST}` }],
    ["otro sitio, en un navegador viejo", { origin: "https://otro.com" }],
    ["un origen opaco", { origin: "null" }],
    ["nadie lo dice", {}],
  ] as [string, Record<string, string>][])("una petición de %s no la pone", async (_, headers) => {
    const res = await open("roslyn", headers);
    expect(res.status).toBe(204);
    expect(cookieOf(res)).toBeNull();
  });

  it("un navegador viejo del mismo sitio, detrás del proxy, sí", async () => {
    expect(cookieOf(await open("roslyn", { origin: `https://${HOST}`, "x-forwarded-host": HOST }, "10.0.0.5:3000"))).not.toBeNull();
  });

  it.each(["pausada", "no-existe", "", 7, null, "x".repeat(500)])("%s no pone nada ni falla", async (slug) => {
    const res = await open(slug);
    expect(res.status).toBe(204);
    expect(cookieOf(res)).toBeNull();
  });

  it("con la base rota tampoco falla", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    getDb().exec("DROP TABLE funeral_homes");
    const res = await open("roslyn");
    expect(res.status).toBe(204);
    expect(cookieOf(res)).toBeNull();
    expect(log).toHaveBeenCalled();
  });
});
