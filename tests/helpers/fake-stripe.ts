// Checkout sessions held in memory, with Stripe's rules that matter here: the
// same idempotency key gives back the same session, and only an open one expires.
import { vi } from "vitest";

export type FakeSession = {
  id: string; url: string; status: "open" | "complete" | "expired"; payment_status: "unpaid" | "paid";
  amount_total: number; payment_intent: string | null; customer_details: { email: string } | null;
};
type Params = { line_items: { price_data: { unit_amount: number } }[] };

export function fakeStripe() {
  const sessions = new Map<string, FakeSession>();
  const byKey = new Map<string, { params: string; id: string }>();
  const find = (id: string) => {
    const s = sessions.get(id);
    if (!s) throw new Error("no such session");
    return s;
  };

  const create = async (params: Params, { idempotencyKey }: { idempotencyKey: string }) => {
    const known = byKey.get(idempotencyKey);
    if (known) {
      if (known.params !== JSON.stringify(params)) throw new Error("same key, other parameters");
      return { ...find(known.id) };
    }
    const id = `cs_${sessions.size + 1}`;
    byKey.set(idempotencyKey, { params: JSON.stringify(params), id });
    sessions.set(id, {
      id, url: `https://checkout.stripe.test/${id}`, status: "open", payment_status: "unpaid",
      amount_total: params.line_items[0].price_data.unit_amount, payment_intent: null, customer_details: null,
    });
    return { ...find(id) };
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
      mocks.create.mockReset().mockImplementation(create);
      mocks.retrieve.mockReset().mockImplementation(retrieve);
      mocks.expire.mockReset().mockImplementation(expire);
    },
  };
}
