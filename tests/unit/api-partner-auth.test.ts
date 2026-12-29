// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { closeDb, getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { addFuneralHome } from "@/lib/funeral-homes";
import { setPartnerStatus } from "@/lib/funeral-partners";
import { addPerson } from "@/lib/partner-people";
import { PARTNER_SESSION_COOKIE, partnerPhoneFromToken } from "@/lib/partner-auth";
import { __resetRateLimitForTests } from "@/lib/rate-limit";
import type { Address } from "@/types/address";

const sendSms = vi.fn();
const deferred: (() => unknown)[] = [];
let dryRun = false;
let smsEnabled = true;
vi.mock("@/lib/twilio-server", () => ({ sendSms: (...a: unknown[]) => sendSms(...a) }));
vi.mock("@/lib/twilio-config", () => ({
  twilioSmsEnabled: () => smsEnabled,
  twilioDryRun: () => dryRun,
}));
// after() needs a request scope; here its tasks wait until the test runs them.
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: (task: () => unknown) => void deferred.push(task),
}));

const ROSLYN: Address = { street1: "75 Mineola Ave", city: "Roslyn Heights", state: "NY", zip: "11577", country: "US" };
const PHONE = "5165550199";
const STRANGER = "5165550100";

let log: ReturnType<typeof vi.spyOn>;
let error: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.stubEnv("SQLITE_FILE", ":memory:");
  vi.stubEnv("INTAKE_SESSION_SECRET", "d".repeat(48));
  sendSms.mockReset();
  sendSms.mockResolvedValue({ sid: "SM1" });
  deferred.length = 0;
  dryRun = false;
  smsEnabled = true;
  __resetRateLimitForTests();
  runMigrations();
  const home = setPartnerStatus(addFuneralHome({ name: "Alfa", address: ROSLYN }).id, "active", "2026-01-10");
  addPerson(home.id, { name: "Ana Director", phone: PHONE, locale: "en" });
  log = vi.spyOn(console, "log").mockImplementation(() => {});
  error = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  closeDb();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const request = (body: unknown, ip: string) =>
  new Request("http://t", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

async function requestCode(body: unknown, ip = "1.1.1.1") {
  const { POST } = await import("@/app/api/partners/request-code/route");
  return POST(request(body, ip));
}
async function verify(body: unknown, ip = "1.1.1.1") {
  const { POST } = await import("@/app/api/partners/verify/route");
  return POST(request(body, ip));
}
const flush = async () => {
  for (const task of deferred.splice(0)) await task();
};
const reply = async (res: Response) => ({
  status: res.status,
  body: await res.json(),
  cookie: res.headers.get("set-cookie"),
  cache: res.headers.get("cache-control"),
});

/** Asks for a code and reads it from the SMS. */
async function codeFor(phone = PHONE) {
  sendSms.mockClear();
  await requestCode({ phone });
  await flush();
  return (sendSms.mock.calls[0][1] as string).match(/\d{6}/)![0];
}
const wrong = (code: string) => (code === "000000" ? "000001" : "000000");
const logged = () => JSON.stringify([...log.mock.calls, ...error.mock.calls], (_k, v) =>
  v instanceof Error ? { ...v, message: v.message } : v);

const REJECTED = { status: 401, body: { ok: false, error: "code_rejected" }, cookie: null, cache: "private, no-store" };

describe("POST /api/partners/request-code", () => {
  it("contesta antes de mandar el SMS", async () => {
    const res = await requestCode({ phone: "+1 (516) 555-0199" });
    expect(res.status).toBe(200);
    expect(sendSms).not.toHaveBeenCalled();
    await flush();
    expect(sendSms).toHaveBeenCalledTimes(1);
    expect(sendSms.mock.calls[0][0]).toBe(PHONE);
  });

  it.each([
    [undefined, /^(\d{6}) is your Maky The Diva Flowers partner code\. It expires in 10 minutes\.$/],
    ["en", /^(\d{6}) is your Maky The Diva Flowers partner code\. It expires in 10 minutes\.$/],
    ["fr", /^(\d{6}) is your Maky The Diva Flowers partner code\. It expires in 10 minutes\.$/],
    ["es", /^(\d{6}) es tu codigo de acceso de Maky The Diva Flowers\. Vence en 10 minutos\.$/],
  ])("el SMS va en el idioma de la página (%s)", async (locale, text) => {
    await requestCode({ phone: PHONE, locale });
    await flush();
    expect(sendSms.mock.calls[0][1]).toMatch(text);
  });

  it("al desconocido le responde igual y no le manda nada", async () => {
    const known = await reply(await requestCode({ phone: PHONE }));
    await flush();
    sendSms.mockClear();
    const unknown = await reply(await requestCode({ phone: STRANGER }));
    await flush();
    expect(known).toEqual({ status: 200, body: { ok: true }, cookie: null, cache: "private, no-store" });
    expect(unknown).toEqual(known);
    expect(sendSms).not.toHaveBeenCalled();
  });

  it.each([{ phone: "123" }, { phone: "+44 12345678" }, { phone: 5165550199 }, {}, "no-json"])(
    "lo mal formado (%j) también responde ok, sin SMS",
    async (body) => {
      expect(await reply(await requestCode(body))).toMatchObject({ status: 200, body: { ok: true } });
      await flush();
      expect(sendSms).not.toHaveBeenCalled();
    },
  );

  it("3 por número cada 15 minutos, se escriba como se escriba", async () => {
    const forms = [PHONE, "+1 516 555 0199", "516.555.0199", "1-516-555-0199"];
    const seen = [];
    for (const [i, phone] of forms.entries()) seen.push(await reply(await requestCode({ phone }, `2.2.2.${i}`)));
    expect(seen.map((r) => r.status)).toEqual([200, 200, 200, 429]);
    expect(seen[3].body).toEqual({ ok: false, error: "rate_limited" });
  });

  it("10 por conexión cada 15 minutos", async () => {
    const statuses = [];
    for (let i = 0; i < 11; i++) statuses.push((await requestCode({ phone: `51655501${10 + i}` })).status);
    expect(statuses).toEqual([...Array(10).fill(200), 429]);
  });

  it("en ensayo no manda nada y el registro no lleva el código ni el teléfono entero", async () => {
    dryRun = true;
    await requestCode({ phone: PHONE });
    await flush();
    expect(sendSms).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledTimes(1);
    expect(logged()).toContain("partner_code_dry_run");
    expect(logged()).toContain("0199");
    expect(logged()).not.toContain(PHONE);
    expect(logged()).not.toMatch(/\d{6}/);
  });

  it.each([false, true])("con los SMS apagados (ensayo %s) lo dice con su propio nombre", async (dry) => {
    smsEnabled = false;
    dryRun = dry;
    await requestCode({ phone: PHONE });
    await flush();
    expect(sendSms).not.toHaveBeenCalled();
    expect(logged()).toContain("partner_code_sms_disabled");
    expect(logged()).not.toContain("partner_code_dry_run");
  });

  it("no escribe nada antes de contestar", async () => {
    const stored = () => getDb().prepare("SELECT COUNT(*) AS n FROM partner_login_codes").get();
    expect((await requestCode({ phone: PHONE })).status).toBe(200);
    expect(stored()).toEqual({ n: 0 });
    await flush();
    expect(stored()).toEqual({ n: 1 });
  });

  it.each(["partner_login_codes", "funeral_home_people"])(
    "si no se puede emitir (sin %s), conocido y desconocido reciben lo mismo",
    async (table) => {
      getDb().exec(`DROP TABLE ${table}`);
      for (const phone of [PHONE, STRANGER]) {
        expect(await reply(await requestCode({ phone }))).toMatchObject({ status: 200, body: { ok: true } });
      }
      await expect(flush()).resolves.toBeUndefined();
      expect(sendSms).not.toHaveBeenCalled();
      expect(logged()).toContain("partner_code_issue_failed");
      expect(logged()).not.toContain(PHONE);
      expect(logged()).not.toContain(STRANGER);
      expect(logged()).not.toMatch(/\d{6}/);
    },
  );

  it("sin secreto falla antes de contestar, igual para cualquier número", async () => {
    vi.stubEnv("INTAKE_SESSION_SECRET", "");
    for (const phone of [PHONE, STRANGER]) {
      await expect(requestCode({ phone })).rejects.toThrow(/INTAKE_SESSION_SECRET/);
    }
    expect(deferred).toEqual([]);
  });

  it("si el SMS falla, el registro no lleva el código ni el teléfono", async () => {
    sendSms.mockImplementation(async (to: string, body: string) => {
      throw Object.assign(new Error(`bad number +1${to}: ${body}`), { code: 21211 });
    });
    await requestCode({ phone: PHONE });
    const code = (await flush().then(() => sendSms.mock.calls[0][1] as string)).match(/\d{6}/)![0];
    expect(error).toHaveBeenCalledTimes(1);
    expect(logged()).toContain("21211");
    expect(logged()).not.toContain(PHONE);
    expect(logged()).not.toContain(code);
  });
});

describe("POST /api/partners/verify", () => {
  it("entra: cookie HttpOnly, SameSite=lax, 30 días", async () => {
    const res = await verify({ phone: "+1 (516) 555-0199", code: await codeFor() });
    const out = await reply(res);
    expect(out).toMatchObject({ status: 200, body: { ok: true }, cache: "private, no-store" });
    const attrs = out.cookie!.toLowerCase().split("; ");
    expect(attrs).toEqual(expect.arrayContaining(["path=/", "max-age=2592000", "httponly", "samesite=lax"]));
    expect(attrs).not.toContain("secure");
    const token = out.cookie!.match(new RegExp(`^${PARTNER_SESSION_COOKIE}=([^;]+)`))![1];
    expect(partnerPhoneFromToken(decodeURIComponent(token))).toBe(PHONE);
  });

  it("en producción la cookie es Secure", async () => {
    const code = await codeFor();
    vi.stubEnv("NODE_ENV", "production");
    const res = await verify({ phone: PHONE, code });
    expect(res.headers.get("set-cookie")).toMatch(/; Secure/i);
  });

  it("desconocido, equivocado, usado, vencido, agotado y mal formado responden idéntico", async () => {
    const answers = [await reply(await verify({ phone: STRANGER, code: "123456" }))];

    let code = await codeFor();
    answers.push(await reply(await verify({ phone: PHONE, code: wrong(code) })));
    await verify({ phone: PHONE, code });
    answers.push(await reply(await verify({ phone: PHONE, code })));

    code = await codeFor();
    getDb().prepare("UPDATE partner_login_codes SET expires_at = ?").run(new Date(Date.now() - 1000).toISOString());
    answers.push(await reply(await verify({ phone: PHONE, code })));

    __resetRateLimitForTests();
    code = await codeFor();
    for (let i = 0; i < 5; i++) await verify({ phone: PHONE, code: wrong(code) });
    answers.push(await reply(await verify({ phone: PHONE, code })));

    for (const body of [{ phone: "+44 12345678", code }, { phone: PHONE, code: "12345" }, { phone: PHONE }, "no-json"]) {
      answers.push(await reply(await verify(body)));
    }
    expect(answers).toEqual(Array(answers.length).fill(REJECTED));
  });

  it("dos intentos correctos a la vez dan una sola entrada", async () => {
    const code = await codeFor();
    const both = await Promise.all([verify({ phone: PHONE, code }), verify({ phone: PHONE, code })]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 401]);
  });

  it("los fallos en paralelo no pasan de 5 intentos", async () => {
    const code = await codeFor();
    await Promise.all(Array.from({ length: 9 }, () => verify({ phone: PHONE, code: wrong(code) })));
    expect(getDb().prepare("SELECT attempts FROM partner_login_codes").get()).toEqual({ attempts: 5 });
    expect((await verify({ phone: PHONE, code })).status).toBe(401);
  });

  it("10 por número cada 15 minutos", async () => {
    const statuses = [];
    for (let i = 0; i < 11; i++) {
      const phone = i % 2 ? PHONE : "+1 (516) 555-0199";
      statuses.push((await verify({ phone, code: "000000" }, `3.3.3.${i}`)).status);
    }
    expect(statuses).toEqual([...Array(10).fill(401), 429]);
  });

  it("30 por conexión cada 15 minutos", async () => {
    const statuses = [];
    for (let i = 0; i < 31; i++) statuses.push((await verify({ phone: `51655501${10 + i}`, code: "000000" })).status);
    expect(statuses).toEqual([...Array(30).fill(401), 429]);
    expect(await (await verify({ phone: PHONE, code: "000000" })).json()).toEqual({ ok: false, error: "rate_limited" });
  });
});

describe("POST /api/partners/sign-out", () => {
  it("vence la cookie", async () => {
    const { POST } = await import("@/app/api/partners/sign-out/route");
    const res = await POST();
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie.startsWith(`${PARTNER_SESSION_COOKIE}=;`)).toBe(true);
    expect(cookie).toMatch(/Max-Age=0/i);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });
});
