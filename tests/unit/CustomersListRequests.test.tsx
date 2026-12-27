import { it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act, within, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import CustomersList from "@/components/admin/customers/CustomersList";
import type { CustomerListResult } from "@/lib/customer-storage";

const customer = (name: string) => ({
  id: name, name, phone: "5165550001", tags: [], orderCount: 1,
  metrics: { ltvCents: 100, orderCount: 1, segment: "new", lastOrderAt: null },
});
const page = (...names: string[]) => ({
  customers: names.map(customer), nextCursor: null,
  stats: { total: 2, newThisMonth: 1, repeatRatePct: 0, atRiskCount: 0, lapsedCount: 0 },
}) as unknown as CustomerListResult;

let waiting: Map<string, (r: Response | Error) => void>;
let calls: string[];
beforeEach(() => {
  waiting = new Map(); calls = [];
  vi.stubGlobal("fetch", vi.fn((url: string) => {
    const query = url.split("?")[1];
    calls.push(query);
    return new Promise<Response>((ok, no) => waiting.set(query, (r) => (r instanceof Error ? no(r) : ok(r))));
  }));
});
afterEach(() => vi.unstubAllGlobals());

function renderList(nextCursor: string | null = null) {
  render(
    <NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>
      <CustomersList locale="es" initial={{ ...page("Ana Flores"), nextCursor }} allTags={["boda"]} />
    </NextIntlClientProvider>,
  );
}
async function search(q: string) {
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: q } });
  await waitFor(() => expect(calls).toContain(`q=${q}`));
}
const answer = (query: string, body: CustomerListResult | Error) => act(async () => {
  waiting.get(query)!(body instanceof Error ? body : Response.json(body));
  await new Promise((r) => setTimeout(r, 10));
});
const names = () => screen.getAllByRole("link").map((a) => a.textContent);

it("the list on screen is always the last search", async () => {
  renderList();
  await search("an"); await search("bob");
  await answer("q=bob", page("Bob Marchetti")); await answer("q=an", page("Ana Flores"));
  expect(names()).toEqual(["Bob Marchetti"]);
});

it("two taps on «Cargar más» bring the next page once", async () => {
  renderList("c2");
  const more = screen.getByRole("button", { name: "Cargar más" });
  fireEvent.click(more); fireEvent.click(more);
  expect(calls).toEqual(["cursor=c2"]);
  await answer("cursor=c2", page("Bob Marchetti"));
  expect(names()).toEqual(["Ana Flores", "Bob Marchetti"]);
});

it("a next page that arrives after a new search is dropped", async () => {
  renderList("c2");
  fireEvent.click(screen.getByRole("button", { name: "Cargar más" }));
  await search("zoe"); await answer("q=zoe", page("Zoe Lin")); await answer("cursor=c2", page("Bob Marchetti"));
  expect(names()).toEqual(["Zoe Lin"]);
});

it("a failed search says so and can be retried", async () => {
  renderList();
  await search("bob"); await answer("q=bob", new TypeError("offline"));
  fireEvent.click(within(screen.getByRole("alert")).getByRole("button", { name: "Reintentar" }));
  await answer("q=bob", page("Bob Marchetti"));
  expect(screen.queryByRole("alert")).toBeNull();
  expect(names()).toEqual(["Bob Marchetti"]);
});

it("a failed next page keeps the list and lets staff try that page again", async () => {
  renderList("c2");
  fireEvent.click(screen.getByRole("button", { name: "Cargar más" }));
  await answer("cursor=c2", new TypeError("offline"));
  expect(names()).toEqual(["Ana Flores"]);
  fireEvent.click(screen.getByRole("button", { name: "Cargar más" }));
  await answer("cursor=c2", page("Bob Marchetti"));
  expect(names()).toEqual(["Ana Flores", "Bob Marchetti"]);
  expect(screen.queryByRole("alert")).toBeNull();
});

it("the filters have names", () => {
  renderList();
  expect(screen.getByRole("searchbox", { name: "Buscar por nombre, teléfono o email…" })).toBeInTheDocument();
  expect(screen.getByRole("combobox", { name: "Etiqueta" })).toBeInTheDocument();
  expect(within(screen.getByRole("group", { name: "Segmento" })).getAllByRole("button", { pressed: true })).toHaveLength(1);
});

it("while a search is on its way, «Cargar más» can't bring another list's page", async () => {
  renderList("c2");
  const more = () => screen.getByRole("button", { name: "Cargar más" });
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zoe" } });
  expect(more()).toBeDisabled();
  await search("zoe");
  fireEvent.click(more());
  expect(calls).toEqual(["q=zoe"]);
  await answer("q=zoe", { ...page("Zoe Lin"), nextCursor: "c9" });
  expect(names()).toEqual(["Zoe Lin"]);
  fireEvent.click(more());
  expect(calls).toEqual(["q=zoe", "q=zoe&cursor=c9"]);
});

it("after a failed search, only that search can be tried again", async () => {
  renderList("c2");
  await search("bob"); await answer("q=bob", new TypeError("offline"));
  expect(screen.getByRole("button", { name: "Cargar más" })).toBeDisabled();
  expect(screen.getByRole("alert")).toBeInTheDocument();
});
