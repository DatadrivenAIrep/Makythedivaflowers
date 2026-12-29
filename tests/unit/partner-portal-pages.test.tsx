// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import nextConfig from "../../next.config.mjs";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { setPartnerStatus } from "@/lib/funeral-partners";
import { PARTNER_SESSION_COOKIE, signPartnerSession } from "@/lib/partner-auth";
import { addPerson, removePerson } from "@/lib/partner-people";
import { SESSION_COOKIE, signSession } from "@/lib/admin-auth";
import { MINEOLA, at, partner } from "../helpers/funeral-sales";

vi.mock("@/lib/order-dispatch", () => ({}));
vi.mock("@/lib/order-notifications", () => ({}));
vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  return {
    setRequestLocale: () => {},
    getTranslations: async ({ locale, namespace }: { locale: "en" | "es"; namespace: "partner_portal" }) =>
      createTranslator({ locale, messages: locale === "en" ? en : es, namespace }),
  };
});
const jar = vi.hoisted(() => new Map<string, string>());
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined) }),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => { throw new Error(`REDIRECT ${to}`); },
  notFound: () => { throw new Error("NOT_FOUND"); },
  usePathname: () => "/en/partners/roslyn-heights-funeral-home",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({}),
}));

const signIn = await import("@/app/[locale]/partners/page");
const layout = await import("@/app/[locale]/partners/[slug]/layout");
const home = await import("@/app/[locale]/partners/[slug]/page");
const robots = (await import("@/app/robots")).default;
const sitemap = (await import("@/app/sitemap")).default;

const A = "roslyn-heights-funeral-home";
const B = "otra-funeraria";
const PHONE = "5165550101";
const NOTES = "NOTAS-DE-LA-CASA";
let a: string;
let b: string;

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("INTAKE_SESSION_SECRET", "test-secret-test-secret-test-secret");
  vi.useFakeTimers({ toFake: ["Date"] });
  at("2027-01-05T15:00:00.000Z");
  jar.clear();
  runMigrations();
  a = partner("Roslyn Heights Funeral Home");
  b = partner("Otra Funeraria", MINEOLA);
  getDb().prepare("UPDATE funeral_homes SET notes = ?").run(NOTES);
});
afterEach(() => {
  closeDb();
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

type Locale = "en" | "es";
const person = (homeId: string) => addPerson(homeId, { name: "Directora", phone: PHONE, locale: "en" }).id;
const signedIn = () => jar.set(PARTNER_SESSION_COOKIE, signPartnerSession(PHONE));
const draw = (node: React.ReactNode, locale: Locale) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : es}>{node}</NextIntlClientProvider>,
  );
const openSignIn = async (next?: string | string[], locale: Locale = "en") =>
  draw(await signIn.default({ params: Promise.resolve({ locale }), searchParams: Promise.resolve(next ? { next } : {}) }), locale);
const openHome = (slug: string, locale: Locale = "en") => home.default({ params: Promise.resolve({ locale, slug }) });
const openFrame = async (slug: string, locale: Locale = "en") =>
  draw(await layout.default({ params: Promise.resolve({ locale, slug }), children: <p>contenido</p> }), locale);
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/&#x27;/g, "'");

describe("/partners", () => {
  it("sin sesión, o con la del panel, muestra el acceso", async () => {
    expect(text(await openSignIn())).toContain("Mobile number");
    jar.set(PARTNER_SESSION_COOKIE, signSession());
    jar.set(SESSION_COOKIE, signSession());
    expect(text(await openSignIn(undefined, "es"))).toContain("Número de celular");
  });

  it("con sesión lleva a la primera funeraria por nombre", async () => {
    person(a);
    person(b);
    signedIn();
    await expect(openSignIn()).rejects.toThrow(`REDIRECT /en/partners/${B}`);
  });

  it("con sesión lleva a `next` si es suya, en el idioma de la pantalla", async () => {
    person(a);
    person(b);
    signedIn();
    await expect(openSignIn(`/en/partners/${A}/orders`)).rejects.toThrow(`REDIRECT /en/partners/${A}/orders`);
    await expect(openSignIn(`/en/partners/${A}/orders`, "es")).rejects.toThrow(`REDIRECT /es/partners/${A}/orders`);
  });

  it("un `next` ajeno, inventado o de fuera lleva a la suya", async () => {
    person(a);
    signedIn();
    for (const next of [`/en/partners/${B}`, "/en/partners/no-existe", "https://x.com", "/en/admin", [`/en/partners/${B}`, "x"]]) {
      await expect(openSignIn(next)).rejects.toThrow(new RegExp(`^REDIRECT /en/partners/${A}$`));
    }
  });

  it("con sesión pero ya sin ninguna funeraria muestra el acceso", async () => {
    person(a);
    signedIn();
    setPartnerStatus(a, "ended", "2027-01-05");
    at("2028-01-06T15:00:00.000Z");
    jar.set(PARTNER_SESSION_COOKIE, signPartnerSession(PHONE));
    expect(text(await openSignIn(`/en/partners/${A}`))).toContain("Mobile number");
  });
});

describe("la puerta de cada página", () => {
  it("sin sesión va al acceso y recuerda a dónde iba", async () => {
    await expect(openHome(A)).rejects.toThrow(new RegExp(`^REDIRECT /en/partners\\?next=%2Fen%2Fpartners%2F${A}$`));
  });

  it("una ajena y una que no existe dan lo mismo: no encontrada", async () => {
    person(a);
    signedIn();
    for (const slug of [B, "no-existe"]) await expect(openHome(slug)).rejects.toThrow("NOT_FOUND");
    await expect(openHome(A, "x.y" as Locale)).rejects.toThrow("NOT_FOUND");
  });

  it("quitar a la persona la saca en la siguiente página", async () => {
    const id = person(a);
    signedIn();
    expect(draw(await openHome(A), "en")).toContain("<h1");
    at("2027-01-05T16:00:00.000Z");
    removePerson(a, id);
    await expect(openHome(A)).rejects.toThrow("REDIRECT /en/partners?next=");
  });
});

describe("el marco", () => {
  it("sin permiso no dibuja nada suyo: la página decide", async () => {
    person(a);
    expect(await openFrame(A)).toBe("<p>contenido</p>");
    signedIn();
    expect(await openFrame(B)).toBe("<p>contenido</p>");
  });

  it("con permiso muestra la funeraria, sin nada de su ficha", async () => {
    person(a);
    signedIn();
    const html = await openFrame(A);
    expect(text(html)).toContain("Roslyn Heights Funeral Home");
    expect(html).toContain("contenido");
    for (const secret of [NOTES, a, PHONE, "Otra Funeraria", "agreement"]) expect(html).not.toContain(secret);
  });

  it("al cliente solo le llegan nombre y dirección corta de cada funeraria", async () => {
    person(a);
    person(b);
    signedIn();
    const shell = (await layout.default({
      params: Promise.resolve({ locale: "en", slug: A }), children: null,
    })) as React.ReactElement<{ home: object; homes: object[] }>;
    expect(shell.props.home).toEqual({ slug: A, name: "Roslyn Heights Funeral Home" });
    expect(shell.props.homes).toEqual([
      { slug: B, name: "Otra Funeraria" }, { slug: A, name: "Roslyn Heights Funeral Home" },
    ]);
  });

  it("pausada y terminada lo dicen en palabras simples, en los dos idiomas", async () => {
    person(a);
    signedIn();
    setPartnerStatus(a, "paused", "2027-01-05");
    expect(text(await openFrame(A))).toContain("This agreement is paused. New orders from your link are not credited right now.");
    expect(text(await openFrame(A, "es"))).toContain("Este convenio está en pausa. Los pedidos nuevos de tu link no suman comisión por ahora.");
    setPartnerStatus(a, "ended", "2027-01-05");
    expect(text(await openFrame(A))).toContain("This agreement ended on Jan 5, 2027. You can see your history until Jan 4, 2028.");
    expect(text(await openFrame(A, "es"))).toContain("Este convenio terminó el 5 ene 2027. Puedes ver tu historial hasta el 4 ene 2028.");
  });
});

describe("buscadores y caché", () => {
  it("ninguna página se indexa ni se guarda", async () => {
    for (const page of [signIn, layout]) {
      const meta = await page.generateMetadata({ params: Promise.resolve({ locale: "en", slug: A }) } as never);
      expect(meta.robots).toMatchObject({ index: false });
    }
    expect(signIn.dynamic).toBe("force-dynamic");
    expect(home.dynamic).toBe("force-dynamic");
    const { disallow } = robots().rules as { disallow: string[] };
    expect(disallow).toEqual(expect.arrayContaining(["/en/partners/", "/es/partners/"]));
    expect(sitemap().some((e) => e.url.includes("/partners"))).toBe(false);
  });

  it("la regla de no guardar va después de la general, que es la que perdería", async () => {
    const rules = await nextConfig.headers!();
    const general = rules.findIndex((r) => r.source === "/:locale(en|es)/:path*");
    for (const source of ["/:locale(en|es)/partners", "/:locale(en|es)/partners/:path*"]) {
      const i = rules.findIndex((r) => r.source === source);
      expect(i).toBeGreaterThan(general);
      expect(rules[i].headers).toEqual([{ key: "Cache-Control", value: expect.stringContaining("no-store") }]);
    }
  });
});
