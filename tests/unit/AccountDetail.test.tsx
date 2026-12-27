import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import AccountDetail from "@/components/admin/accounts/AccountDetail";
import type { AccountDetailData } from "@/lib/house-account-detail";
import { NO_EXEMPTION } from "@/types/tax-exempt";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }) }));

const data: AccountDetailData = {
  account: {
    id: "ha_1", name: "Hotel Roslyn", billingName: "Ana", billingPhone: "5165550100", billingEmail: "ap@hotel.com", locale: "es",
    cadence: "monthly", issueDay: 1, termsDays: 15, reminderPlan: [{ offsetDays: -3, channel: "sms" }], statementChannel: "both",
    status: "active", taxExemption: NO_EXEMPTION, createdAt: "2026-09-01T12:00:00Z", updatedAt: "2026-09-01T12:00:00Z",
  },
  balanceCents: 7000,
  statements: [{
    id: "hst_1", accountId: "ha_1", number: "ST-1001", code: "AbCdEfGh", periodStart: "2026-09-01", periodEnd: "2026-09-30",
    issuedAt: "2026-10-01T13:00:00Z", dueDate: "2026-10-16", openingCents: 0, chargesCents: 8000, creditsCents: 0, paymentsCents: 1000,
    closingCents: 7000, settledCents: 0, status: "open", lines: [], createdAt: "2026-10-01T13:00:00Z", dueCents: 7000,
  }],
  entries: [
    { id: "e1", accountId: "ha_1", kind: "charge", amountCents: 8000, orderId: "o1", statementId: "hst_1", actor: "maky", createdAt: "2026-09-10T12:00:00Z", runningCents: 8000 },
    { id: "e2", accountId: "ha_1", kind: "payment", amountCents: -1000, method: "zelle", statementId: "hst_1", actor: "maky", createdAt: "2026-09-25T12:00:00Z", runningCents: 7000 },
  ],
  contacts: [],
  sends: [{ id: "s1", accountId: "ha_1", statementId: "hst_1", kind: "reminder", stepIndex: 0, channel: "sms", scheduledFor: "2026-10-13", status: "scheduled", createdAt: "2026-10-01T13:00:00Z" }],
};

function wrap(ui: React.ReactNode) {
  return render(<NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>{ui}</NextIntlClientProvider>);
}

describe("AccountDetail", () => {
  it("renders header, sections, statement, ledger and queue rows", () => {
    wrap(<AccountDetail locale="es" initial={data} />);
    expect(screen.getByRole("heading", { name: "Hotel Roslyn" })).toBeDefined();
    expect(screen.getAllByText("$70.00").length).toBeGreaterThan(0);
    for (const title of ["Convenio", "Estados de cuenta", "Movimientos", "Contactos", "Cola de envíos"]) {
      expect(screen.getByText(title)).toBeDefined();
    }
    expect(screen.getByText("ST-1001")).toBeDefined();
    expect(screen.getByText("Pago · Zelle")).toBeDefined();
    expect(screen.getByText("Sin contactos vinculados. Las personas vinculadas se preseleccionan en el intake.")).toBeDefined();
    expect(screen.getByText("Programado")).toBeDefined();
    expect(screen.getByRole("button", { name: "Registrar pago" })).toBeDefined();
  });

  it("keeps the terms collapsed to a summary until Editar is clicked", () => {
    wrap(<AccountDetail locale="es" initial={data} />);
    expect(screen.getByText(/Mensual, día 1 · 15 días de plazo · Estado por SMS \+ email · 1 recordatorio · Ana · 5165550100 · ap@hotel.com/)).toBeDefined();
    expect(screen.queryByText("Nombre comercial")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Editar" }));
    expect(screen.getByText("Nombre comercial")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByText("Nombre comercial")).toBeNull();
  });

  it("labels the queued reminder relative to the due date under Próximos", () => {
    wrap(<AccountDetail locale="es" initial={data} />);
    expect(screen.getByText("Próximos")).toBeDefined();
    expect(screen.getByText(/3 días antes del vencimiento · ST-1001/)).toBeDefined();
  });

  describe("issuing a statement", () => {
    const issuedStatement = { ...data.statements[0], id: "hst_2", number: "ST-1002", code: "ZyXwVuTs" };
    const queuedRow = { id: "q1", accountId: "ha_1", statementId: "hst_2", kind: "statement" as const, stepIndex: 0, channel: "both" as const, scheduledFor: "2026-10-04", status: "scheduled" as const, createdAt: "2026-10-03T13:00:00Z" };
    const afterIssue: AccountDetailData = { ...data, statements: [issuedStatement, ...data.statements], sends: [queuedRow, ...data.sends] };
    const calls: Array<{ method: string; url: string; body: unknown }> = [];

    const noQueue: AccountDetailData = { ...afterIssue, sends: data.sends };
    function mockFetch(patchResponse: unknown = { send: { ...queuedRow, status: "sent" } }, opts: { after?: AccountDetailData; patchFails?: boolean; manual?: unknown } = {}) {
      const after = opts.after ?? afterIssue;
      calls.length = 0;
      vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
        const method = init?.method ?? "GET";
        calls.push({ method, url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
        const ok = (json: unknown) => ({ ok: true, status: 200, json: async () => json });
        if (method === "GET") return ok(after);
        if (url.endsWith("/statements") && method === "POST") return ok({ statement: { id: "hst_2", number: "ST-1002" } });
        if (url.endsWith("/send") && method === "POST") return ok({ send: opts.manual ?? { status: "sent" } });
        if (opts.patchFails) return { ok: false, status: 500, json: async () => ({ error: "boom" }) };
        return ok(patchResponse);
      }));
    }
    const writes = () => calls.filter((c) => c.method !== "GET");
    async function issue() {
      fireEvent.click(screen.getByRole("button", { name: "Emitir estado ahora" }));
      await screen.findByText(/emitido y agregado a la cola de envíos/);
    }
    afterEach(() => vi.unstubAllGlobals());

    it("sends the already queued row (one PATCH sendNow, no manual POST)", async () => {
      mockFetch();
      wrap(<AccountDetail locale="es" initial={data} />);
      await issue();
      fireEvent.click(screen.getByRole("button", { name: "Enviar ahora" }));
      await screen.findByText("Enviado.");
      const w = writes().filter((c) => !c.url.endsWith("/statements"));
      expect(w).toEqual([{ method: "PATCH", url: "/api/admin/accounts/sends/q1", body: { sendNow: true } }]);
    });

    it("says how it went where the notice was, not under the last statement", async () => {
      mockFetch();
      wrap(<AccountDetail locale="es" initial={data} />);
      await issue();
      fireEvent.click(screen.getByRole("button", { name: "Enviar ahora" }));
      const said = await screen.findByText("Enviado.");
      expect(screen.getByRole("region", { name: "Estados de cuenta" })).not.toContainElement(said);
    });

    it("an old reading that arrives late doesn't make it send a second copy", async () => {
      mockFetch();
      const answer = vi.mocked(fetch).getMockImplementation()!;
      let late = (_: Response) => {};
      vi.mocked(fetch).mockImplementationOnce(() => new Promise((r) => { late = r; }));
      wrap(<AccountDetail locale="es" initial={data} />);
      fireEvent.click(screen.getByRole("button", { name: "Registrar pago" }));
      fireEvent.click(screen.getByRole("button", { name: "Cancelar" })); // reads again, slowly
      vi.mocked(fetch).mockImplementation(answer);
      await issue();
      late(new Response(JSON.stringify(data))); // from before the statement was issued
      await new Promise((r) => setTimeout(r, 20));
      fireEvent.click(screen.getByRole("button", { name: "Enviar ahora" }));
      await screen.findByText("Enviado.");
      expect(writes().filter((c) => !c.url.endsWith("/statements"))).toEqual([{ method: "PATCH", url: "/api/admin/accounts/sends/q1", body: { sendNow: true } }]);
    });

    it("sends manually on a different channel, then skips the queued row", async () => {
      mockFetch();
      wrap(<AccountDetail locale="es" initial={data} />);
      await issue();
      const prompt = screen.getByText(/emitido y agregado a la cola de envíos/).parentElement as HTMLElement;
      fireEvent.change(prompt.querySelector("select") as HTMLSelectElement, { target: { value: "sms" } });
      fireEvent.click(screen.getByRole("button", { name: "Enviar ahora" }));
      await screen.findByText("Enviado.");
      const w = writes().filter((c) => !c.url.endsWith("/statements"));
      expect(w).toEqual([
        { method: "POST", url: "/api/admin/accounts/statements/hst_2/send", body: { channel: "sms" } },
        { method: "PATCH", url: "/api/admin/accounts/sends/q1", body: { skip: true } },
      ]);
    });

    it("sends once with no PATCH when no queued row exists for the statement", async () => {
      mockFetch(undefined, { after: noQueue });
      wrap(<AccountDetail locale="es" initial={data} />);
      await issue();
      fireEvent.click(screen.getByRole("button", { name: "Enviar ahora" }));
      await screen.findByText("Enviado.");
      const w = writes().filter((c) => !c.url.endsWith("/statements"));
      expect(w).toEqual([{ method: "POST", url: "/api/admin/accounts/statements/hst_2/send", body: { channel: "both" } }]);
    });

    it("warns when the manual send went out but the queued copy could not be skipped", async () => {
      mockFetch(undefined, { patchFails: true });
      wrap(<AccountDetail locale="es" initial={data} />);
      await issue();
      const prompt = screen.getByText(/emitido y agregado a la cola de envíos/).parentElement as HTMLElement;
      fireEvent.change(prompt.querySelector("select") as HTMLSelectElement, { target: { value: "sms" } });
      fireEvent.click(screen.getByRole("button", { name: "Enviar ahora" }));
      await screen.findByText(/No se pudo quitar la copia que estaba en cola/);
      expect(screen.queryByText("Enviado.")).toBeNull();
    });

    async function sendBySms() {
      await issue();
      const prompt = screen.getByText(/emitido y agregado a la cola de envíos/).parentElement as HTMLElement;
      fireEvent.change(prompt.querySelector("select") as HTMLSelectElement, { target: { value: "sms" } });
      fireEvent.click(screen.getByRole("button", { name: "Enviar ahora" }));
      return screen.findByRole("alert");
    }
    const skips = () => writes().filter((c) => (c.body as { skip?: boolean } | undefined)?.skip);

    it("a manual send that did not go out leaves the queued copy alone", async () => {
      mockFetch(undefined, { manual: { status: "skipped", error: "opt-out SMS" } });
      wrap(<AccountDetail locale="es" initial={data} />);
      expect(await sendBySms()).toHaveTextContent("No se envió: opt-out SMS");
      expect(skips()).toHaveLength(0);
    });

    it("a manual send that went out by one channel removes the queued copy, and says which one didn't", async () => {
      mockFetch(undefined, { manual: { status: "sent", smsSid: "SM1", error: "email: x" } });
      wrap(<AccountDetail locale="es" initial={data} />);
      expect(await sendBySms()).toHaveTextContent("Salió por SMS, pero no por email");
      expect(skips()).toHaveLength(1);
    });

    it("treats a 200 whose send failed as a failure", async () => {
      mockFetch({ send: { ...queuedRow, status: "failed", error: "Twilio 21211" } });
      wrap(<AccountDetail locale="es" initial={data} />);
      await issue();
      fireEvent.click(screen.getByRole("button", { name: "Enviar ahora" }));
      await waitFor(() => expect(screen.getByText("El envío falló: Twilio 21211")).toBeDefined());
      expect(screen.queryByText("Enviado.")).toBeNull();
    });
  });

  describe("when the server issues nothing", () => {
    function mockNothingIssued(current: AccountDetailData) {
      vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => {
        const body = (init?.method ?? "GET") === "GET" ? current : { statement: null };
        return { ok: true, status: 200, json: async () => body };
      }));
    }
    afterEach(() => vi.unstubAllGlobals());

    it("explains that a statement already closed today", async () => {
      const closedToday: AccountDetailData = { ...data, statements: [{ ...data.statements[0], periodEnd: "2999-12-31" }] };
      mockNothingIssued(closedToday);
      wrap(<AccountDetail locale="es" initial={closedToday} />);
      fireEvent.click(screen.getByRole("button", { name: "Emitir estado ahora" }));
      await screen.findByText("Ya se emitió un estado hoy. Los movimientos nuevos entran en el próximo.");
    });

    it("says there is nothing to issue when the last statement closed earlier", async () => {
      mockNothingIssued(data);
      wrap(<AccountDetail locale="es" initial={data} />);
      fireEvent.click(screen.getByRole("button", { name: "Emitir estado ahora" }));
      await screen.findByText("Nada que emitir: sin movimientos ni saldo pendiente.");
    });
  });

  describe("what happened shows where it was pressed", () => {
    afterEach(() => vi.unstubAllGlobals());
    const statements = () => within(screen.getByRole("region", { name: "Estados de cuenta" }));
    const queue = () => within(screen.getByRole("region", { name: "Cola de envíos" }));
    /** `reread` false: whatever is written goes through, but the account can't be read again. */
    function server(reread = true) {
      vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => {
        if ((init?.method ?? "GET") === "GET") return reread ? new Response(JSON.stringify(data)) : new Response("{}", { status: 500 });
        return new Response(JSON.stringify({ send: { status: "sent" } }));
      }));
    }

    it("a statement's result, in its own section", async () => {
      server();
      wrap(<AccountDetail locale="es" initial={data} />);
      await userEvent.click(statements().getByRole("button", { name: "Enviar ST-1001" }));
      expect(await statements().findByRole("status")).toHaveTextContent("Enviado.");
      expect(queue().queryByRole("status")).toBeNull();
    });

    it("the queue's, in the queue", async () => {
      server();
      wrap(<AccountDetail locale="es" initial={data} />);
      await userEvent.click(queue().getByRole("button", { name: "Enviar ya" }));
      expect(await queue().findByRole("status")).toHaveTextContent("Enviado.");
    });

    it("a queued send with no way to reach them never says it was sent", async () => {
      server();
      vi.mocked(fetch).mockImplementationOnce(async () => new Response(JSON.stringify({ send: { status: "skipped", error: "sin teléfono" } })));
      wrap(<AccountDetail locale="es" initial={data} />);
      await userEvent.click(queue().getByRole("button", { name: "Enviar ya" }));
      expect(await queue().findByRole("alert")).toHaveTextContent("No se envió: sin teléfono");
    });

    it("a send without an answer says to check before repeating", async () => {
      server();
      vi.mocked(fetch).mockImplementationOnce(async () => { throw new Error("offline"); });
      wrap(<AccountDetail locale="es" initial={data} />);
      await userEvent.click(statements().getByRole("button", { name: "Enviar ST-1001" }));
      expect(await statements().findByRole("alert")).toHaveTextContent("Revisa la cola de envíos antes de repetir");
    });

    it("a send the server's front door cut off says to check too, but a refusal doesn't", async () => {
      server();
      wrap(<AccountDetail locale="es" initial={data} />);
      vi.mocked(fetch).mockImplementationOnce(async () => new Response("<html>504</html>", { status: 504 }));
      await userEvent.click(statements().getByRole("button", { name: "Enviar ST-1001" }));
      expect(await statements().findByRole("alert")).toHaveTextContent("Revisa la cola de envíos antes de repetir");
      vi.mocked(fetch).mockImplementationOnce(async () => new Response(JSON.stringify({ error: "send_failed", send: { error: "Twilio 21211" } }), { status: 502 }));
      await userEvent.click(statements().getByRole("button", { name: "Enviar ST-1001" }));
      await waitFor(() => expect(statements().getByRole("alert")).toHaveTextContent("El envío falló: Twilio 21211"));
    });

    it("a payment recorded while the reload fails is not lost: says to reload", async () => {
      server(false);
      wrap(<AccountDetail locale="es" initial={data} />);
      await userEvent.click(screen.getByRole("button", { name: "Registrar pago" }));
      await userEvent.type(screen.getByLabelText("Monto"), "50");
      await userEvent.click(screen.getByRole("button", { name: "Registrar $50.00" }));
      expect(await screen.findByRole("alert")).toHaveTextContent("Se guardó, pero la pantalla no se pudo actualizar");
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("leaving the payment window without a connection never says something was saved", async () => {
      vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
      wrap(<AccountDetail locale="es" initial={data} />);
      await userEvent.click(screen.getByRole("button", { name: "Registrar pago" }));
      await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
      expect(await screen.findByRole("alert")).toHaveTextContent("Lo que ves puede ser anterior");
      expect(screen.queryByText(/Se guardó/)).toBeNull();
    });

    it("a result comes before the list, where a long one can't push it out of sight", async () => {
      server();
      wrap(<AccountDetail locale="es" initial={data} />);
      await userEvent.click(queue().getByRole("button", { name: "Enviar ya" }));
      const said = await queue().findByRole("status");
      expect(said.compareDocumentPosition(queue().getAllByRole("list")[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it("a link that could not be copied says so", async () => {
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: vi.fn().mockRejectedValue(new Error()) } });
      wrap(<AccountDetail locale="es" initial={data} />);
      fireEvent.click(screen.getByRole("button", { name: "Copiar link ST-1001" }));
      expect(await statements().findByRole("alert")).toHaveTextContent("No se pudo copiar el link");
    });
  });
});
