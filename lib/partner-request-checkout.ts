// Stripe Checkout for what a funeral director put together. A session's address
// only goes out once that session is saved on a request still waiting: that is
// what keeps two taps, or a cancellation in between, from leaving a second one open.
import "server-only";
import type Stripe from "stripe";
import { SITE } from "@/data/site";
import { getDb } from "@/lib/db";
import { withTransaction } from "@/lib/db-tx";
import { settleRequest } from "@/lib/partner-request-paid";
import { requestUrl } from "@/lib/partner-request-sms";
import { RequestError, getRequest, payCutoff, type PartnerRequest } from "@/lib/partner-requests";
import { errorCode } from "@/lib/partner-sms";
import { stripe } from "@/lib/stripe-server";

/** `closed`: canceled, or past the delivery time. */
export type PayStep = { kind: "pay"; url: string } | { kind: "paid" } | { kind: "closed" };

/** Stripe completed the payment, but its order could not be saved yet: they must not pay again. */
export class UnconfirmedPayment extends RequestError {
  constructor() {
    super("stripe_unavailable");
  }
}

/** Someone is waiting on a phone. */
const STRIPE_OPTIONS = { timeout: 15_000, maxNetworkRetries: 1 };
/** Stripe allows 24 hours; one minute less, in case its clock is behind ours. */
const MAX_SECONDS = 24 * 60 * 60 - 60;
/** Stripe asks for 30 minutes at least; the extra one covers the trip there. */
const MIN_SECONDS = 31 * 60;
/** Each round means someone else moved the request meanwhile. */
const MAX_ROUNDS = 5;
/** How long a tap waits for another one's session: 15 seconds in all. */
const POLL_MS = 250;
const MAX_POLLS = 60;

type Saved = {
  status: "waiting" | "paid" | "canceled";
  stripe_session_id: string | null; stripe_expires_at: number | null; stripe_attempt: number;
};
type Attempt = { number: number; expiresAt: number };

function readSaved(requestId: string): Saved {
  return getDb()
    .prepare("SELECT status, stripe_session_id, stripe_expires_at, stripe_attempt FROM partner_requests WHERE id = ?")
    .get(requestId) as Saved;
}

function requireRequest(requestId: string, now?: Date): PartnerRequest {
  const request = getRequest(requestId, now);
  if (!request) throw new RequestError("not_found");
  return request;
}

/** Only a code: Stripe's message can carry the link. */
function logFailure(step: string, requestId: string, e: unknown): void {
  console.error(JSON.stringify({ event: "partner_request_stripe_failed", step, requestId, error: errorCode(e) }));
}

function unavailable(step: string, requestId: string, e: unknown): RequestError {
  logFailure(step, requestId, e);
  return new RequestError("stripe_unavailable");
}

/** Null when Stripe does not know it: nobody can pay it. Any other error proves nothing. */
async function retrieve(requestId: string, sessionId: string): Promise<Stripe.Checkout.Session | null> {
  try {
    return await stripe.checkout.sessions.retrieve(sessionId, {}, STRIPE_OPTIONS);
  } catch (e) {
    if (errorCode(e) === "resource_missing") {
      logFailure("retrieve", requestId, e);
      return null;
    }
    throw unavailable("retrieve", requestId, e);
  }
}

/** A finished session is a paid one, since only cards are taken. */
async function settle(requestId: string, session: Stripe.Checkout.Session, now?: Date): Promise<void> {
  try {
    if (await settleRequest(requestId, session, now) !== "not_paid") return;
    logFailure("settle", requestId, { code: "complete_not_paid" });
  } catch (e) {
    logFailure("settle", requestId, e);
  }
  throw new UnconfirmedPayment();
}

/** A tap that finds another one's attempt still without a session joins it. Null when the request moved on since `endedId` was read. */
function reserveAttempt(request: PartnerRequest, endedId: string | null, now: Date): Attempt | null {
  return withTransaction(() => {
    const saved = readSaved(request.id);
    if (saved.status !== "waiting" || saved.stripe_session_id !== endedId) return null;
    const nowSeconds = Math.floor(now.getTime() / 1000);
    if (!endedId && saved.stripe_expires_at && saved.stripe_expires_at > nowSeconds) {
      return { number: saved.stripe_attempt, expiresAt: saved.stripe_expires_at };
    }
    const cutoff = Math.floor(payCutoff(request).getTime() / 1000);
    const expiresAt = Math.max(Math.min(nowSeconds + MAX_SECONDS, cutoff), nowSeconds + MIN_SECONDS);
    const number = saved.stripe_attempt + 1;
    getDb()
      .prepare(
        `UPDATE partner_requests SET stripe_attempt = ?, stripe_session_id = NULL, stripe_expires_at = ?, updated_at = ?
          WHERE id = ?`,
      )
      .run(number, expiresAt, now.toISOString(), request.id);
    return { number, expiresAt };
  });
}

/** Everything here is frozen in the request: with one key, Stripe only takes identical parameters. */
function sessionParams(request: PartnerRequest, expiresAt: number): Stripe.Checkout.SessionCreateParams {
  const url = requestUrl(request.code);
  const metadata = { kind: "partner_request", requestId: request.id };
  return {
    mode: "payment",
    payment_method_types: ["card"],
    line_items: [{
      price_data: {
        currency: "usd", unit_amount: request.totals.totalCents, product_data: { name: SITE.merchantName },
      },
      quantity: 1,
    }],
    metadata,
    payment_intent_data: { metadata },
    locale: request.payer.locale,
    expires_at: expiresAt,
    success_url: `${url}?paid=1`,
    cancel_url: url,
  };
}

/**
 * The address to pay at; null when another tap or a cancellation got there
 * first; "busy" while another tap's call for this same attempt is still running.
 */
async function createSession(request: PartnerRequest, attempt: Attempt): Promise<{ url: string } | "busy" | null> {
  let session: Stripe.Checkout.Session;
  try {
    session = await stripe.checkout.sessions.create(
      sessionParams(request, attempt.expiresAt), { ...STRIPE_OPTIONS, idempotencyKey: `${request.id}:${attempt.number}` },
    );
    if (!session.url) throw Object.assign(new Error("no url"), { code: "session_without_url" });
  } catch (e) {
    if (errorCode(e) === "idempotency_key_in_use") return "busy";
    const failed = unavailable("create", request.id, e);
    // Only while nobody else finished this same attempt.
    const { changes } = getDb()
      .prepare(
        `UPDATE partner_requests SET stripe_expires_at = NULL
          WHERE id = ? AND stripe_attempt = ? AND stripe_session_id IS NULL AND status = 'waiting'`,
      )
      .run(request.id, attempt.number);
    if (Number(changes) === 0) return null;
    throw failed;
  }

  const { changes } = getDb()
    .prepare(
      `UPDATE partner_requests SET stripe_session_id = ?, stripe_expires_at = ?
        WHERE id = ? AND stripe_attempt = ? AND status = 'waiting'
          AND (stripe_session_id IS NULL OR stripe_session_id = ?)`,
    )
    .run(session.id, attempt.expiresAt, request.id, attempt.number, session.id);
  if (Number(changes) > 0) return { url: session.url };

  // Nobody was given this address, so failing to close it harms no one.
  await stripe.checkout.sessions.expire(session.id, {}, STRIPE_OPTIONS)
    .catch((e: unknown) => logFailure("expire_unused", request.id, e));
  return null;
}

/** True until the other tap saves its session or fails, or the request is paid or canceled. */
function stillCreating(requestId: string, attempt: Attempt): boolean {
  const saved = readSaved(requestId);
  return saved.status === "waiting" && saved.stripe_attempt === attempt.number
    && saved.stripe_session_id === null && saved.stripe_expires_at !== null;
}

/** Where the family's tap on Pay leads. The same open session for every tap. */
export async function openCheckout(requestId: string, now: Date = new Date()): Promise<PayStep> {
  let polls = 0;
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const request = requireRequest(requestId, now);
    if (request.state === "paid") return { kind: "paid" };
    const sessionId = readSaved(requestId).stripe_session_id;
    if (sessionId) {
      // Asked even when it is too late to pay: they may have paid just before.
      const session = await retrieve(requestId, sessionId);
      if (session?.status === "complete") {
        await settle(requestId, session, now);
        return { kind: "paid" };
      }
      if (session?.status === "open" && session.url && request.state === "waiting") {
        return { kind: "pay", url: session.url };
      }
    }
    if (request.state !== "waiting") return { kind: "closed" };
    const attempt = reserveAttempt(request, sessionId, now);
    if (!attempt) continue;
    const created = await createSession(request, attempt);
    if (created === "busy") {
      while (stillCreating(requestId, attempt)) {
        // The attempt stays as it is, so the next tap gets the same session.
        if (polls++ >= MAX_POLLS) throw unavailable("wait", requestId, { code: "idempotency_key_in_use" });
        await new Promise((done) => setTimeout(done, POLL_MS));
      }
    } else if (created) {
      return { kind: "pay", url: created.url };
    }
  }
  throw unavailable("open", requestId, { code: "too_many_rounds" });
}

/** Ends the saved session and says which one it was, null if there was none. */
async function closeCurrent(requestId: string): Promise<"paid" | { closedId: string | null }> {
  const { status, stripe_session_id: sessionId } = readSaved(requestId);
  if (status === "paid") return "paid";
  if (!sessionId) return { closedId: null };
  let session = await retrieve(requestId, sessionId);
  if (session?.status === "open") {
    try {
      session = await stripe.checkout.sessions.expire(sessionId, {}, STRIPE_OPTIONS);
    } catch (e) {
      // Stripe refuses when it was just paid.
      session = await retrieve(requestId, sessionId);
      if (session?.status === "open") throw unavailable("expire", requestId, e);
    }
  }
  if (session?.status !== "complete") return { closedId: sessionId };
  await settle(requestId, session);
  return "paid";
}

/** Closes the open session, if any. "paid" when the family paid first. */
export async function closeCheckout(requestId: string): Promise<"closed" | "paid"> {
  requireRequest(requestId);
  return await closeCurrent(requestId) === "paid" ? "paid" : "closed";
}

/** Never leaves a canceled request with a session that can still be paid. */
export async function cancelRequest(
  requestId: string,
  actor: string,
  now: Date = new Date(),
): Promise<"canceled" | "paid"> {
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const { state } = requireRequest(requestId, now);
    if (state === "paid" || state === "canceled") return state;
    const closed = await closeCurrent(requestId);
    if (closed === "paid") return "paid";
    const at = now.toISOString();
    // A session saved since then makes this miss. One still being created is
    // closed by createSession, which finds the request canceled.
    const { changes } = getDb()
      .prepare(
        `UPDATE partner_requests SET status = 'canceled', canceled_by = ?, canceled_at = ?, updated_at = ?
          WHERE id = ? AND status = 'waiting' AND (stripe_session_id IS NULL OR stripe_session_id = ?)`,
      )
      .run(actor, at, at, requestId, closed.closedId);
    if (Number(changes) > 0) return "canceled";
  }
  throw unavailable("cancel", requestId, { code: "too_many_rounds" });
}
