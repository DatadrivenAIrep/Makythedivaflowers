// Stripe Checkout for the end-to-end tests, with its rules that matter here: a
// repeated key replays the first answer, is refused while the first call is still
// running, and does not take other parameters; a session lasts between 30 minutes
// and 24 hours, and only an open one can be paid or expired.
import { createHmac } from "node:crypto";
import http from "node:http";

export const STRIPE_PORT = Number(process.env.E2E_STRIPE_PORT ?? 3399);
/** The same as in playwright.config.ts. */
const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET ?? "whsec_e2e";
const ANSWER_MS = 150;

export type Session = {
  id: string; object: "checkout.session"; url: string | null; status: "open" | "complete" | "expired";
  payment_status: "unpaid" | "paid"; amount_total: number; payment_intent: string | null;
  customer_details: { email: string } | null; metadata: { kind: string; requestId: string };
  success_url: string; cancel_url: string; expires_at: number; locale: string; payment_method_types: string[];
};

export async function startFakeStripe(port = STRIPE_PORT) {
  const sessions: Session[] = [];
  const answers = new Map<string, { params: string; body: string | null }>();

  function create(p: URLSearchParams): Session {
    const id = `cs_test_${Date.now().toString(36)}_${sessions.length + 1}`;
    const session: Session = {
      id, object: "checkout.session", url: `http://127.0.0.1:${port}/pay/${id}`, status: "open", payment_status: "unpaid",
      amount_total: Number(p.get("line_items[0][price_data][unit_amount]")), payment_intent: null, customer_details: null,
      metadata: { kind: p.get("metadata[kind]") ?? "", requestId: p.get("metadata[requestId]") ?? "" },
      success_url: p.get("success_url") ?? "", cancel_url: p.get("cancel_url") ?? "",
      expires_at: Number(p.get("expires_at")), locale: p.get("locale") ?? "",
      payment_method_types: [p.get("payment_method_types[0]") ?? ""],
    };
    sessions.push(session);
    return session;
  }

  const server = http.createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    const json = (status: number, data: unknown) => {
      res.writeHead(status, { "content-type": "application/json" }).end(typeof data === "string" ? data : JSON.stringify(data));
    };
    const refuse = (status: number, code: string, type = "invalid_request_error") =>
      json(status, { error: { type, code, message: `fake: ${code}` } });
    const [, area, ...rest] = (req.url ?? "").split("?")[0].split("/");

    // Stripe's own page, where the family types the card.
    if (area === "pay") {
      const session = sessions.find((s) => s.id === rest[0]);
      if (!session || session.status !== "open") {
        res.writeHead(410).end("This session is over");
      } else if (req.method === "POST") {
        Object.assign(session, {
          status: "complete", payment_status: "paid", url: null, payment_intent: `pi_${session.id}`,
          customer_details: { email: "family@example.com" },
        });
        res.writeHead(303, { location: session.success_url }).end();
      } else {
        res.writeHead(200, { "content-type": "text/html" }).end(
          `<h1>Fake Stripe</h1><p>$${(session.amount_total / 100).toFixed(2)}</p><form method="post"><button>Pay with card</button></form>`,
        );
      }
      return;
    }

    const [resource, collection, id, action] = rest;
    if (area !== "v1" || resource !== "checkout" || collection !== "sessions") return refuse(404, "unknown_url");
    if (!id) {
      const key = String(req.headers["idempotency-key"]);
      const before = answers.get(key);
      if (before && before.params !== body) return refuse(400, "idempotency_error", "idempotency_error");
      if (before) return before.body ? json(200, before.body) : refuse(409, "idempotency_key_in_use");
      const params = new URLSearchParams(body);
      const minutes = (Number(params.get("expires_at")) - Date.now() / 1000) / 60;
      if (minutes < 30 || minutes > 24 * 60) return refuse(400, "expires_at_out_of_range");
      const answer: { params: string; body: string | null } = { params: body, body: null };
      answers.set(key, answer);
      await new Promise((done) => setTimeout(done, ANSWER_MS));
      answer.body = JSON.stringify(create(params));
      return json(200, answer.body);
    }
    const session = sessions.find((s) => s.id === id);
    if (!session) return refuse(404, "resource_missing");
    if (action === "expire") {
      if (session.status !== "open") return refuse(400, "session_not_open");
      Object.assign(session, { status: "expired", url: null });
    }
    json(200, session);
  });
  await new Promise<void>((ready, failed) => {
    server.once("error", failed);
    server.listen(port, "127.0.0.1", ready);
  });
  const close = () => new Promise<void>((done) => {
    server.close(() => done());
    server.closeAllConnections();
  });
  return { server, sessions, close };
}

/** What Stripe posts to the shop, signed the way it signs. */
export function signedEvent(type: string, object: unknown): { data: string; headers: Record<string, string> } {
  const data = JSON.stringify({ id: `evt_${Date.now()}`, object: "event", type, data: { object } });
  const at = Math.floor(Date.now() / 1000);
  const signature = createHmac("sha256", WEBHOOK_SECRET).update(`${at}.${data}`).digest("hex");
  return { data, headers: { "content-type": "application/json", "stripe-signature": `t=${at},v1=${signature}` } };
}
