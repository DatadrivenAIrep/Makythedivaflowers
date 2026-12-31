// @vitest-environment node
import { describe, it, expect } from "vitest";
import { REFERRAL_COOKIE, REFERRAL_DAYS, encodeReferral, readReferral } from "@/lib/referral-cookie";

const CLICK = new Date("2027-01-01T12:00:00Z");
const after = (days: number) => new Date(CLICK.getTime() + days * 86_400_000);
const header = (value: string) => `${REFERRAL_COOKIE}=${value}`;

describe("cookie de referido", () => {
  it("guarda slug, vía y segundos del clic", () => {
    expect(REFERRAL_COOKIE).toBe("diva_ref");
    expect(REFERRAL_DAYS).toBe(30);
    expect(encodeReferral("roslyn", "qr", CLICK)).toBe(`roslyn.qr.${CLICK.getTime() / 1000}`);
  });

  it("vale al día 29 y no al 31", () => {
    const cookie = header(encodeReferral("roslyn", "web", CLICK));
    expect(readReferral(cookie, after(29))).toEqual({ slug: "roslyn", via: "web", at: CLICK });
    expect(readReferral(cookie, after(30))).not.toBeNull();
    expect(readReferral(cookie, after(31))).toBeNull();
  });

  it("ignora basura, vía desconocida y fecha futura", () => {
    const s = CLICK.getTime() / 1000;
    for (const value of [
      "", "roslyn", `roslyn.web`, `roslyn.web.abc`, `roslyn.web.${s}.x`, `.web.${s}`,
      `roslyn.email.${s}`, `ros lyn.web.${s}`, "%E0%A4%A", `roslyn.web.${s + 86_400}`,
    ]) {
      expect(readReferral(header(value), CLICK), value).toBeNull();
    }
    expect(readReferral(null, CLICK)).toBeNull();
    expect(readReferral("; =;sin-igual;", CLICK)).toBeNull();
  });

  it("la vía solo vale en minúsculas; el slug no distingue", () => {
    const s = CLICK.getTime() / 1000;
    for (const value of [`slug.QR.${s}`, `slug.Web.${s}`]) {
      expect(readReferral(header(value), CLICK), value).toBeNull();
    }
    expect(readReferral(header(`Slug.qr.${s}`), CLICK)).toEqual({ slug: "Slug", via: "qr", at: CLICK });
  });

  it("la encuentra entre otras cookies, con espacios y codificada", () => {
    const value = encodeURIComponent(encodeReferral("roslyn", "web", CLICK));
    expect(readReferral(`a=%; xdiva_ref=otra.web.1;  ${REFERRAL_COOKIE} = ${value} ; b=2`, CLICK)?.slug).toBe("roslyn");
  });

  it("si el nombre se repite cuenta el clic más reciente que valga", () => {
    const old = header(encodeReferral("vieja", "web", CLICK));
    const recent = header(encodeReferral("nueva", "qr", after(1)));
    const broken = header("%E0%A4%A");
    for (const cookies of [[old, recent, broken], [broken, recent, old]]) {
      expect(readReferral(cookies.join("; "), after(2))?.slug).toBe("nueva");
    }
  });
});
