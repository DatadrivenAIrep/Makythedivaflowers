// Checkout sessions held in memory, with Stripe's rules that matter here: a
// repeated idempotency key replays the first answer as it was, or is refused
// while the first is still running, and only an open session expires.
import { vi } from "vitest";

export type FakeSession = {
  id: string; url: string; status: "open" | "complete" | "expired"; payment_status: "unpaid" | "paid";
  amount_total: number; payment_intent: string | null; customer_details: { email: string } | null;
};
type Params = { line_items: { price_data: { unit_amount: number } }[] };

export const stripeError = (code: string) => Object.assign(new Error(`stripe: ${code}`), { code });

export function fakeStripe() {
  const sessions = new Map<string, FakeSession>();
  const byKey = new Map<string, { params: string; answer: FakeSession }>();
  const running = new Set<string>();
  let hold: (() => Promise<void>) | null = null;
  const find = (id: string) => {
    const s = sessions.get(id);
    if (!s) throw stripeError("resource_missing");
    return s;
  };

  const create = async (params: Params, { idempotencyKey }: { idempotencyKey: string }) => {
    const known = byKey.get(idempotencyKey);
    if (known) {
      if (known.params !== JSON.stringify(params)) throw new Error("same key, other parameters");
      return { ...known.answer };
    }
    if (running.has(idempotencyKey)) throw stripeError("idempotency_key_in_use");
    running.add(idempotencyKey);
    const wait = hold ?? (() => new Promise<void>((done) => { setImmediate(done); }));
    hold = null;
    await wait().finally(() => running.delete(idempotencyKey));
    const id = `cs_${sessions.size + 1}`;
    const session: FakeSession = {
      id, url: `https://checkout.stripe.test/${id}`, status: "open", payment_status: "unpaid",
      amount_total: params.line_items[0].price_data.unit_amount, payment_intent: null, customer_details: null,
    };
    sessions.set(id, session);
    byKey.set(idempotencyKey, { params: JSON.stringify(params), answer: { ...session } });
    return { ...session };
  };
  const retrieve = async (id: string) => ({ ...find(id) });
  const expire = async (id: string) => {
    const s = find(id);
    if (s.status !== "open") throw new Error("only open sessions can be expired");
    s.status = "expired";
    return { ...s };
  };
  const mocks = { create: vi.fn(create), retrieve: vi.fn(retrieve), expire: vi.fn(expire) };

  return {
    ...mocks,
    real: { create, retrieve, expire },
    sessions,
    /** The next create stays running at Stripe until `wait` ends; if it rejects, that is the answer. */
    holdNext(wait: () => Promise<void>) { hold = wait; },
    /** As with another account's keys. */
    forget: (id: string) => sessions.delete(id),
    pay(id: string) {
      Object.assign(find(id), {
        status: "complete", payment_status: "paid", payment_intent: `pi_${id}`,
        customer_details: { email: "pablo@example.com" },
      });
    },
    open: () => [...sessions.values()].filter((s) => s.status === "open").map((s) => s.id),
    reset() {
      sessions.clear();
      byKey.clear();
      running.clear();
      hold = null;
      mocks.create.mockReset().mockImplementation(create);
      mocks.retrieve.mockReset().mockImplementation(retrieve);
      mocks.expire.mockReset().mockImplementation(expire);
    },
  };
}
