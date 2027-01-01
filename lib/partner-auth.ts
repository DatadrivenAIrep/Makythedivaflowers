// Sign-in by SMS code for partner funeral homes, and the one gate of the portal.
import "server-only";
import crypto from "node:crypto";
import { getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { withTransaction } from "@/lib/db-tx";
import { homesForPhone, partnerPhone10 } from "@/lib/partner-people";
import { shopDateStr } from "@/lib/tv-slots";
import type { Partner } from "@/types/funeral-partner";

export const PARTNER_SESSION_COOKIE = "diva_partner";
export const PARTNER_SESSION_TTL_SECONDS = 2_592_000;
const CODE_TTL_MS = 10 * 60_000;
const MAX_CODE_ATTEMPTS = 5;

/** Its own key per purpose, so no admin or customer token verifies here, nor the reverse. */
function keyFor(purpose: "session" | "code" | "draft"): Buffer {
  const secret = process.env.INTAKE_SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("INTAKE_SESSION_SECRET missing or too short (need ≥ 32 chars)");
  }
  return crypto.createHmac("sha256", secret).update(`diva-partner-${purpose}-v1`).digest();
}

/** Throws when codes cannot be hashed, so a route can fail before it looks at any number. */
export function requirePartnerSecret(): void {
  keyFor("code");
}

/** Bound to the phone: a hash copied to another row is useless. */
function hashCode(phone: string, code: string): Buffer {
  return crypto.createHmac("sha256", keyFor("code")).update(`${phone}:${code}`).digest();
}

/** A mark for what this person leaves half written in a browser: always the same, and it tells nothing about them. */
export function draftOwner(homeId: string, phone: string): string {
  return crypto.createHmac("sha256", keyFor("draft")).update(`${homeId}:${phone}`).digest("base64url");
}

/** null when this number gets into no home today. */
export function issuePartnerCode(phone: string, now: Date = new Date()): { code: string; phone: string } | null {
  // Before the lookup, so a missing secret fails the same for every number.
  requirePartnerSecret();
  const digits = partnerPhone10(phone);
  if (!digits || homesForPhone(digits, shopDateStr(now)).length === 0) return null;
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  getDb()
    .prepare(
      `INSERT INTO partner_login_codes (phone, code_hash, expires_at, attempts, created_at)
       VALUES (?, ?, ?, 0, ?)
       ON CONFLICT(phone) DO UPDATE SET
         code_hash = excluded.code_hash, expires_at = excluded.expires_at,
         attempts = 0, created_at = excluded.created_at`,
    )
    .run(digits, hashCode(digits, code).toString("hex"), new Date(now.getTime() + CODE_TTL_MS).toISOString(), now.toISOString());
  return { code, phone: digits };
}

/** True once per code: a right answer consumes it, a wrong one spends an attempt. */
export function checkPartnerCode(phone: string, code: string, now: Date = new Date()): boolean {
  const digits = partnerPhone10(phone);
  if (!digits) return false;
  const provided = hashCode(digits, code);
  runMigrations();
  return withTransaction(() => {
    const db = getDb();
    const row = db
      .prepare("SELECT code_hash, expires_at, attempts FROM partner_login_codes WHERE phone = ?")
      .get(digits) as { code_hash: string; expires_at: string; attempts: number } | undefined;
    if (!row || row.attempts >= MAX_CODE_ATTEMPTS || now.getTime() >= Date.parse(row.expires_at)) return false;
    const expected = Buffer.from(row.code_hash, "hex");
    if (expected.length !== provided.length || !crypto.timingSafeEqual(provided, expected)) {
      db.prepare("UPDATE partner_login_codes SET attempts = attempts + 1 WHERE phone = ?").run(digits);
      return false;
    }
    db.prepare("DELETE FROM partner_login_codes WHERE phone = ?").run(digits);
    return true;
  });
}

type SessionPayload = { sub: string; iat: number; exp: number };

const sign = (body: string) => crypto.createHmac("sha256", keyFor("session")).update(body).digest("base64url");

/** iat is in milliseconds, to compare with the cut-off of a removed person. */
export function signPartnerSession(phone: string, now: Date = new Date()): string {
  const sub = partnerPhone10(phone);
  if (!sub) throw new Error("partner_phone_invalid");
  const payload: SessionPayload = {
    sub,
    iat: now.getTime(),
    exp: Math.floor(now.getTime() / 1000) + PARTNER_SESSION_TTL_SECONDS,
  };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${body}.${sign(body)}`;
}

/** The payload, only if the signature is ours and the shape is right. */
function readToken(token: string): SessionPayload | null {
  try {
    const [body, signature, ...rest] = token.split(".");
    if (!body || !signature || rest.length > 0) return null;
    // Compared as text: decoding would accept several spellings of one signature.
    const expected = Buffer.from(sign(body));
    const provided = Buffer.from(signature);
    if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) return null;
    const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Partial<SessionPayload> | null;
    if (typeof p?.sub !== "string" || partnerPhone10(p.sub) !== p.sub) return null;
    if (!Number.isFinite(p.iat) || !Number.isFinite(p.exp)) return null;
    return p as SessionPayload;
  } catch {
    return null;
  }
}

/** The phone this token proves: signed here, not expired, not before the number's cut-off. */
export function partnerPhoneFromToken(token: string, now: Date = new Date()): string | null {
  const payload = readToken(token);
  if (!payload || now.getTime() >= payload.exp * 1000) return null;
  runMigrations();
  const cut = getDb()
    .prepare("SELECT valid_after_ms FROM partner_session_cutoffs WHERE phone = ?")
    .get(payload.sub) as { valid_after_ms: number } | undefined;
  return !cut || payload.iat > cut.valid_after_ms ? payload.sub : null;
}

export function partnerPhone(req: Request): string | null {
  const cookie = req.headers.get("cookie") ?? "";
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${PARTNER_SESSION_COOKIE}=([^;]+)`));
  return match ? partnerPhoneFromToken(match[1]) : null;
}

export type PortalAccess =
  | { ok: true; phone: string; home: Partner; homes: { slug: string; name: string }[] }
  | { ok: false; reason: "signed_out" | "not_found" };

/** The only door of the portal. Call it on every page and route; nothing is remembered between calls. */
export function portalAccess(phone: string | null, slug: string, today: string): PortalAccess {
  const digits = phone ? partnerPhone10(phone) : null;
  const homes = digits ? homesForPhone(digits, today) : [];
  if (!digits || homes.length === 0) return { ok: false, reason: "signed_out" };
  const home = homes.find((h) => h.slug === slug);
  if (!home) return { ok: false, reason: "not_found" };
  return { ok: true, phone: digits, home, homes: homes.map((h) => ({ slug: h.slug as string, name: h.name })) };
}
