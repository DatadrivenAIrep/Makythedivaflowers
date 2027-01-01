// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import nextConfig from "../../next.config.mjs";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { setPartnerStatus } from "@/lib/funeral-partners";
import { PARTNER_SESSION_COOKIE, signPartnerSession } from "@/lib/partner-auth";
import { addMessage, markThreadRead } from "@/lib/partner-chat";
import { addPerson, removePerson } from "@/lib/partner-people";
import { SESSION_COOKIE, signSession } from "@/lib/admin-auth";
import { BUYER, MINEOLA, at, buyerNamed, order, partner, refer } from "../helpers/funeral-sales";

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
const unreadFails = vi.hoisted(() => ({ now: false }));
vi.mock("@/lib/partner-chat", async (load) => {
  const real = await load<typeof import("@/lib/partner-chat")>();
  return {
    ...real,
    unreadFor: (...args: Parameters<typeof real.unreadFor>) => {
      if (unreadFails.now) throw Object.assign(new Error("MENSAJE-PRIVADO"), { code: "ERR_SQLITE_ERROR" });
      return real.unreadFor(...args);
    },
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
const ordersPage = await import("@/app/[locale]/partners/[slug]/orders/page");
const reportsPage = await import("@/app/[locale]/partners/[slug]/reports/page");
const linkPage = await import("@/app/[locale]/partners/[slug]/link/page");
const newPage = await import("@/app/[locale]/partners/[slug]/new/page");
const messagesPage = await import("@/app/[locale]/partners/[slug]/messages/page");
const restPage = await import("@/app/[locale]/partners/[slug]/[...rest]/page");
const PortalNotFound = (await import("@/app/[locale]/partners/[slug]/not-found")).default;
const robots = (await import("@/app/robots")).default;
const sitemap = (await import("@/app/sitemap")).default;

const A = "roslyn-heights-funeral-home";
const B = "otra-funeraria";
const PHONE = "5165550101";
const NOTES = "NOTAS-DE-LA-CASA";
let dir: string;
let a: string;
let b: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "diva-portal-pages-"));
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("ORDER_STORAGE_FILE", path.join(dir, "orders.json"));
  vi.stubEnv("INTAKE_SESSION_SECRET", "test-secret-test-secret-test-secret");
  vi.useFakeTimers({ toFake: ["Date"] });
  at("2027-01-05T15:00:00.000Z");
  jar.clear();
  unreadFails.now = false;
  runMigrations();
  a = partner("Roslyn Heights Funeral Home");
  b = partner("Otra Funeraria", MINEOLA);
  getDb().prepare("UPDATE funeral_homes SET notes = ?").run(NOTES);
});
afterEach(() => {
  closeDb();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  fs.rmSync(dir, { recursive: true, force: true });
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

describe("las cinco páginas", () => {
  type Query = Record<string, string | string[]>;
  const PAGES = [["", home], ["/orders", ordersPage], ["/reports", reportsPage], ["/link", linkPage], ["/messages", messagesPage]] as const;
  const open = (page: (typeof PAGES)[number][1], slug: string, locale: Locale = "en", query: Query = {}) =>
    page.default({ params: Promise.resolve({ locale, slug }), searchParams: Promise.resolve(query) });

  it("cada una comprueba el acceso y recuerda su propia dirección", async () => {
    for (const [path, page] of PAGES) {
      await expect(open(page, A)).rejects.toThrow(`REDIRECT /en/partners?next=${encodeURIComponent(`/en/partners/${A}${path}`)}`);
    }
    person(a);
    signedIn();
    for (const [, page] of PAGES) await expect(open(page, B)).rejects.toThrow("NOT_FOUND");
  });

  it("cada una tiene un solo título, no se guarda y no lleva nada de la ficha ni del comprador", async () => {
    person(a);
    signedIn();
    await order("ord_SECRETO", 45_000);
    await refer("ord_SECRETO", a);
    const titles = new Set<unknown>();
    for (const [, page] of PAGES) {
      const node = (await open(page, A)) as React.ReactElement;
      const html = draw(node, "en");
      expect(html.match(/<h1/g)).toHaveLength(1);
      for (const secret of [NOTES, a, PHONE, "SECRETO", BUYER.phone, BUYER.cardMessage]) {
        expect(html + JSON.stringify(node.props)).not.toContain(secret);
      }
      expect(buyerNamed(html + JSON.stringify(node.props))).toBe(false);
      expect(page.dynamic).toBe("force-dynamic");
      titles.add((await page.generateMetadata({ params: Promise.resolve({ locale: "en", slug: A }) })).title);
    }
    expect(titles.size).toBe(5);
  });

  it("Pedidos lee los filtros de la dirección y pasa por alto los que no valen", async () => {
    person(a);
    signedIn();
    await order("uno", 45_000);
    await refer("uno", a);
    const rows = async (query: Query) => (draw(await open(ordersPage, A, "en", query), "en").match(/<li/g) ?? []).length;
    expect(await rows({ month: "2027-01", status: "scheduled" })).toBe(1);
    expect(await rows({ status: "void" })).toBe(0);
    expect(await rows({ month: "2027-02" })).toBe(0);
    expect(await rows({ month: "enero", status: "pagado" })).toBe(1);
    expect(await rows({ status: ["void", "x"] })).toBe(1);
  });

  it("Mi link, en pausa, no ofrece compartir", async () => {
    person(a);
    signedIn();
    expect(text(draw(await open(linkPage, A), "en"))).toContain("Copy link");
    setPartnerStatus(a, "paused", "2027-01-05");
    expect(text(draw(await open(linkPage, A), "en"))).not.toContain("Copy link");
    expect(text(draw(await open(home, A), "en"))).not.toContain("Share your link");
  });
});

describe("Nuevo pedido", () => {
  const open = (slug: string) => newPage.default({ params: Promise.resolve({ locale: "en" as const, slug }) });

  it("comprueba el acceso y recuerda su dirección; al volver del acceso se llega a ella", async () => {
    await expect(open(A)).rejects.toThrow(`REDIRECT /en/partners?next=${encodeURIComponent(`/en/partners/${A}/new`)}`);
    person(a);
    signedIn();
    await expect(open(B)).rejects.toThrow("NOT_FOUND");
    await expect(openSignIn(`/en/partners/${A}/new`)).rejects.toThrow(`REDIRECT /en/partners/${A}/new`);
  });

  it("al navegador solo van el catálogo y la dirección de la funeraria", async () => {
    person(a);
    signedIn();
    const { props } = ((await open(A)) as React.ReactElement<{ children: React.ReactElement<Record<string, unknown>>[] }>).props.children[1];
    expect(props.address).toEqual({ placeName: "Roslyn Heights Funeral Home", street1: "75 Mineola Ave", street2: "", city: "Roslyn Heights", zip: "11577" });
    expect(Object.keys(props).sort()).toEqual(["address", "initial", "loadedAt", "locale", "owner", "slug"]);
    expect(Object.keys(props.initial as object)).toEqual(["items"]);
    for (const secret of [NOTES, a, PHONE]) expect(JSON.stringify(props)).not.toContain(secret);
    expect(newPage.dynamic).toBe("force-dynamic");
    const meta = await newPage.generateMetadata({ params: Promise.resolve({ locale: "es", slug: A }) });
    expect(meta.title).toMatch(/^Nuevo pedido/);
  });

  it.each(["paused", "ended"] as const)("con el convenio %s no se ofrece, y la dirección lleva a Inicio", async (status) => {
    person(a);
    signedIn();
    const offers = async () => {
      const params = Promise.resolve({ locale: "en" as const, slug: A });
      const pages = [await home.default({ params }), await ordersPage.default({ params, searchParams: Promise.resolve({}) })];
      return pages.map((node) => draw(node, "en").includes(`/en/partners/${A}/new`));
    };
    expect(await offers()).toEqual([true, true]);
    setPartnerStatus(a, status, "2027-01-05");
    expect(await offers()).toEqual([false, false]);
    await expect(open(A)).rejects.toThrow(new RegExp(`^REDIRECT /en/partners/${A}$`));
  });
});

describe("Mensajes", () => {
  const open = (slug: string, locale: Locale = "en") => messagesPage.default({ params: Promise.resolve({ locale, slug }) });
  const thread = (homeId: string, phone = PHONE) => ({ homeId, phone });
  const say = (homeId: string, body: string, author: "home" | "shop" = "shop", phone = PHONE) =>
    addMessage(thread(homeId, phone), { author, body, clientKey: crypto.randomUUID() }).message;
  const unreadIn = (html: string) => text(html).match(/Messages , (\d+) unread/)?.[1] ?? null;

  it("muestra solo el hilo de esa persona en esa funeraria; al volver del acceso se llega a ella", async () => {
    await expect(open(A)).rejects.toThrow(`REDIRECT /en/partners?next=${encodeURIComponent(`/en/partners/${A}/messages`)}`);
    person(a);
    person(b);
    signedIn();
    say(a, "para la directora");
    say(a, "para un compañero", "shop", "5165550102");
    say(b, "en la otra funeraria");
    const html = draw(await open(A), "en");
    expect(html).toContain("para la directora");
    expect(html).not.toMatch(/compañero|otra funeraria/);
    await expect(openSignIn(`/en/partners/${A}/messages`)).rejects.toThrow(`REDIRECT /en/partners/${A}/messages`);
  });

  it("en pausa también se puede escribir", async () => {
    person(a);
    signedIn();
    setPartnerStatus(a, "paused", "2027-01-05");
    expect(draw(await open(A, "es"), "es")).toContain("<textarea");
  });

  it("el marco y cada página llevan el número de no leídos de esa persona", async () => {
    person(a);
    signedIn();
    say(a, "uno");
    const last = say(a, "dos");
    say(a, "de la directora", "home");
    expect(unreadIn(await openFrame(A))).toBe("2");
    const params = Promise.resolve({ locale: "en" as const, slug: A });
    const searchParams = Promise.resolve({});
    for (const page of [home, ordersPage, reportsPage, linkPage, newPage, messagesPage]) {
      const node = await page.default({ params, searchParams });
      expect(JSON.stringify(node)).toContain('"count":2');
    }
    markThreadRead(thread(a), "home", last.id);
    expect(unreadIn(await openFrame(A))).toBeNull();
  });
});

describe("si no se pueden contar los no leídos", () => {
  it("el marco y las páginas salen igual, sin número, y el registro solo lleva el código", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    person(a);
    signedIn();
    unreadFails.now = true;
    const html = await openFrame(A);
    expect(text(html)).toContain("Roslyn Heights Funeral Home");
    expect(text(html)).not.toContain("unread");
    const params = Promise.resolve({ locale: "en" as const, slug: A });
    for (const page of [home, ordersPage, reportsPage, linkPage, newPage, messagesPage]) {
      const node = await page.default({ params, searchParams: Promise.resolve({}) });
      expect(JSON.stringify(node)).toContain('"count":0');
    }
    const logged = JSON.stringify(log.mock.calls);
    log.mockRestore();
    expect(logged).toContain("ERR_SQLITE_ERROR");
    for (const secret of ["MENSAJE-PRIVADO", PHONE, a]) expect(logged).not.toContain(secret);
  });
});

describe("de quién es lo escrito a medias", () => {
  type Screen = React.ReactElement<{ children: React.ReactElement<{ owner?: string }>[] }>;
  const ownerIn = async (page: typeof messagesPage, slug: string, phone: string) => {
    jar.set(PARTNER_SESSION_COOKIE, signPartnerSession(phone));
    const node = (await page.default({ params: Promise.resolve({ locale: "en", slug }) })) as Screen;
    return node.props.children[1].props.owner;
  };

  it("el chat recibe una marca fija por persona y funeraria, que no dice quién es", async () => {
    person(a);
    person(b);
    addPerson(a, { name: "Compañero", phone: "5165550102", locale: "en" });
    const mine = await ownerIn(messagesPage, A, PHONE);
    expect(mine).toMatch(/^[\w-]{20,}$/);
    expect(await ownerIn(messagesPage, A, PHONE)).toBe(mine);
    const others = [await ownerIn(messagesPage, A, "5165550102"), await ownerIn(messagesPage, B, PHONE)];
    expect(new Set([mine, ...others]).size).toBe(3);
    for (const secret of [PHONE, a]) expect(mine).not.toContain(secret);
  });

  it("y es la misma donde se hace o se repite un pedido", async () => {
    person(a);
    const mine = await ownerIn(messagesPage, A, PHONE);
    expect(await ownerIn(newPage, A, PHONE)).toBe(mine);
    const params = Promise.resolve({ locale: "en" as const, slug: A });
    for (const node of [await home.default({ params }), await ordersPage.default({ params, searchParams: Promise.resolve({}) })]) {
      const { unpaid } = (node as React.ReactElement<{ children: React.ReactElement<{ unpaid: React.ReactElement<{ owner: string }> }>[] }>).props.children[1].props;
      expect(unpaid.props.owner).toBe(mine);
    }
  });
});

describe("una dirección inventada dentro de una funeraria", () => {
  const openRest = (slug: string) => restPage.default({ params: Promise.resolve({ locale: "en", slug }) });
  it("comprueba el acceso como las demás y luego no encuentra nada", async () => {
    await expect(openRest(A)).rejects.toThrow(new RegExp(`^REDIRECT /en/partners\\?next=%2Fen%2Fpartners%2F${A}$`));
    person(a);
    signedIn();
    for (const slug of [A, B]) await expect(openRest(slug)).rejects.toThrow("NOT_FOUND");
  });
});

describe("la página no encontrada", () => {
  it.each([["en", "We could not find this page"], ["es", "No encontramos esta página"]] as const)(
    "en su idioma, vuelve al portal y no a la tienda (%s)", (locale, title) => {
      const html = draw(<PortalNotFound />, locale);
      expect(text(html)).toContain(title);
      expect([...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1])).toEqual([`/${locale}/partners`]);
    },
  );
});

describe("el marco", () => {
  it("la página no encontrada queda en un solo <main>, con marco y sin él", async () => {
    person(a);
    signedIn();
    for (const slug of [A, B]) {
      const node = await layout.default({ params: Promise.resolve({ locale: "es", slug }), children: <PortalNotFound /> });
      expect(draw(node, "es").match(/<main/g)).toHaveLength(1);
    }
  });

  it("sin permiso no dibuja nada suyo: la página decide", async () => {
    person(a);
    const bare = /^<main [^>]*><p>contenido<\/p><\/main>$/;
    expect(await openFrame(A)).toMatch(bare);
    signedIn();
    expect(await openFrame(B)).toMatch(bare);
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
