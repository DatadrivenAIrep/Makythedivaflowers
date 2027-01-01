// Stands in for the portal's data routes and for the browser's address in the screens' tests.
import { vi } from "vitest";
import type { CatalogItem, PortalRequest } from "@/lib/partner-request-view";

export const HEART: CatalogItem = {
  productId: "heart", name: { en: "Beloved Heart", es: "Corazón Amado" }, image: "/products/heart.jpg",
  variants: [{ id: "one", label: { en: "Standing", es: "De pie" }, priceCents: 32_500 }],
};
export const PEACE: CatalogItem = {
  productId: "peace", name: { en: "Celestial Peace", es: "Paz Celestial" }, image: "/products/peace.jpg",
  variants: [
    { id: "small", label: { en: "Classic", es: "Clásico" }, priceCents: 12_000 },
    { id: "large", label: { en: "Grand", es: "Grande" }, priceCents: 24_500 },
  ],
};
export const ADDRESS = { placeName: "Alfa Funeral Home", street1: "75 Mineola Ave", street2: "", city: "Roslyn Heights", zip: "11577" };
export const totalsOf = (totalCents: number) => ({
  subtotalCents: totalCents - 4_000, deliveryCents: 1_500, discountCents: 0, tipCents: 0, taxCents: 2_500, totalCents,
});

export function portalRequest(over: Partial<PortalRequest> = {}): PortalRequest {
  return {
    code: "AbCdEfGh", titles: [{ en: "Beloved Heart", es: "Corazón Amado", qty: 1 }], totalCents: 36_500,
    recipientName: "Rosa Ejemplo", dueDate: "2027-01-08", dueTime: "14:00",
    payerName: "Pablo Ejemplo", payerPhone: "5165550120", state: "waiting",
    send: { outcome: "sent", resendsLeft: 3, canResendAt: null },
    payUrl: "https://example.com/p/AbCdEfGh", sentAt: "2027-01-05T15:00:00.000Z", sentBy: "Dora Ejemplo",
    repeat: {
      lines: [{ productId: "heart", variantId: "one", qty: 2 }, { productId: "gone", variantId: "x", qty: 1 }],
      recipientName: "Rosa Ejemplo", address: { ...ADDRESS, state: "NY", country: "US" }, cardMessage: "Con cariño",
      payerLocale: "es", payerName: "Pablo Ejemplo", payerPhone: "5165550120",
    },
    ...over,
  };
}

type Answer = { status: number; body: unknown } | "offline" | Promise<{ status: number; body: unknown }>;
type Call = { url: string; method: string; body: Record<string, unknown> | null };

/** Each kind of call answers from its own list; the last answer stays. */
export function fakeApi() {
  const calls: Call[] = [];
  const answers: Record<string, Answer[]> = {};
  const kindOf = ({ url, method, body }: Call) =>
    url.endsWith("/catalog") ? "catalog"
    : url.endsWith("/resend") ? "resend"
    : url.endsWith("/cancel") ? "cancel"
    : url.endsWith("/read") ? "read"
    : method === "GET" ? "list"
    : body && "quote" in body ? "quote" : "create";
  const fetch = vi.fn(async (url: string, init: RequestInit = {}) => {
    const call = { url, method: init.method ?? "GET", body: init.body ? JSON.parse(init.body as string) : null };
    calls.push(call);
    const list = answers[kindOf(call)] ?? [];
    const answer = await (list.length > 1 ? list.shift() : list[0]);
    if (!answer || answer === "offline") throw new TypeError("Failed to fetch");
    return new Response(JSON.stringify(answer.body), { status: answer.status });
  });
  return {
    fetch,
    on: (kind: string, ...list: Answer[]) => { answers[kind] = list; },
    calls: (kind: string) => calls.filter((c) => kindOf(c) === kind),
  };
}

/** next/navigation over the real history of jsdom: pushState and Back move the screen, as Next does. */
export async function navigation(router: object) {
  const { useSyncExternalStore } = await import("react");
  const listeners = new Set<() => void>();
  const tell = () => listeners.forEach((f) => f());
  for (const method of ["pushState", "replaceState"] as const) {
    const real = window.history[method].bind(window.history);
    window.history[method] = (...args) => { real(...args); tell(); };
  }
  window.addEventListener("popstate", tell);
  const subscribe = (f: () => void) => { listeners.add(f); return () => listeners.delete(f); };
  return {
    useRouter: () => router,
    usePathname: () => useSyncExternalStore(subscribe, () => window.location.pathname),
    useSearchParams: () => new URLSearchParams(useSyncExternalStore(subscribe, () => window.location.search)),
  };
}
