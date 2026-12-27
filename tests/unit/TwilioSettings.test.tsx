import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { act, render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import TwilioSettings from "@/components/admin/settings/TwilioSettings";

function wrap(ui: React.ReactNode) {
  return render(
    <NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>
      {ui}
    </NextIntlClientProvider>,
  );
}

function stubConfig(over: Record<string, unknown> = {}) {
  const cfg = {
    google_places_api_key: null,
    twilio_account_sid: null,
    twilio_auth_token: null,
    twilio_phone_number: null,
    twilio_sms_enabled: "false",
    twilio_dry_run: "false",
    twilio_account_sid_is_setting: false,
    twilio_auth_token_is_setting: false,
    ...over,
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: { method?: string }) => {
      if (init?.method === "PUT" || init?.method === "POST") {
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      return new Response(JSON.stringify(cfg), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }),
  );
}

afterEach(() => vi.unstubAllGlobals());

const FULL_CREDS = {
  twilio_account_sid: "...2345",
  twilio_auth_token: "...6789",
  twilio_phone_number: "+15165551234",
};

describe("TwilioSettings", () => {
  it("shows the SIMULACIÓN banner when dry-run is on and SMS is live", async () => {
    stubConfig({ twilio_sms_enabled: "true", twilio_dry_run: "true", ...FULL_CREDS });
    wrap(<TwilioSettings />);
    expect(await screen.findByText(/MODO PRUEBA/)).toBeDefined();
  });

  it("shows the EN VIVO banner when SMS is live and dry-run is off", async () => {
    stubConfig({ twilio_sms_enabled: "true", twilio_dry_run: "false", ...FULL_CREDS });
    wrap(<TwilioSettings />);
    expect(await screen.findByText(/EN VIVO/)).toBeDefined();
  });

  it("shows the off banner when SMS is disabled", async () => {
    stubConfig({ twilio_sms_enabled: "false" });
    wrap(<TwilioSettings />);
    expect(await screen.findByText(/SMS apagado/)).toBeDefined();
  });

  it("posts to the test endpoint when the test button is clicked", async () => {
    stubConfig({ twilio_sms_enabled: "true" });
    wrap(<TwilioSettings />);
    const btn = await screen.findByText("Enviar SMS de prueba");
    fireEvent.click(btn);
    // fetch was called with the test endpoint at least once
    const calls = (globalThis.fetch as unknown as { mock: { calls: unknown[][] } }).mock.calls;
    expect(calls.some((c) => String(c[0]).includes("/twilio-test"))).toBe(true);
  });

  it("shows the missing-credentials banner when SMS is live but a credential is missing", async () => {
    stubConfig({
      twilio_sms_enabled: "true",
      twilio_dry_run: "false",
      twilio_account_sid: "...2345" /* token/phone still null */,
    });
    wrap(<TwilioSettings />);
    expect(await screen.findByText(/Faltan credenciales/)).toBeDefined();
  });

  it("hides the Quitar button and shows the env-source note when the value comes from env, not a setting", async () => {
    stubConfig({
      twilio_account_sid: "...2345",
      twilio_account_sid_is_setting: false,
    });
    wrap(<TwilioSettings />);
    await screen.findByText("...2345");
    expect(screen.queryByText("Quitar")).toBeNull();
    expect(await screen.findByText("definido en el servidor")).toBeDefined();
  });

  const LIVE = { twilio_sms_enabled: "true", twilio_dry_run: "true", ...FULL_CREDS };
  const calls = (method: string) => vi.mocked(fetch).mock.calls.filter(([, init]) => init?.method === method);

  /** The page loads; from then on, each method answers with the status given. */
  async function page(after: { put?: number; get?: number; post?: () => Promise<Response> }) {
    stubConfig(LIVE);
    const first = vi.mocked(fetch).getMockImplementation()!;
    wrap(<TwilioSettings />);
    await screen.findByRole("switch", { name: "SMS en vivo" });
    vi.mocked(fetch).mockImplementation(async (url, init) => {
      const status = init?.method === "PUT" ? after.put : init?.method === "POST" ? undefined : after.get;
      if (init?.method === "POST" && after.post) return after.post();
      return status && status !== 200 ? new Response("{}", { status }) : first(url, init);
    });
  }
  const live = () => screen.getByRole("switch", { name: "SMS en vivo" });

  it("saved, but the reload failed: never says it was not saved", async () => {
    await page({ put: 200, get: 500 });
    await userEvent.click(live());
    expect(await screen.findByRole("alert")).toHaveTextContent("Se guardó, pero la pantalla no se pudo actualizar");
    expect(screen.queryByText(esMessages.admin_settings.twilio_error)).toBeNull();
    expect(live()).toHaveAttribute("aria-checked", "false");
  });

  it("a switch that failed stays where it was, and says so", async () => {
    await page({ put: 500 });
    await userEvent.click(live());
    expect(await screen.findByRole("alert")).toHaveTextContent(esMessages.admin_settings.twilio_error);
    expect(live()).toHaveAttribute("aria-checked", "true");
  });

  it("two quick presses on a switch save once", async () => {
    await page({});
    await act(async () => { fireEvent.click(live()); fireEvent.click(live()); });
    expect(calls("PUT")).toHaveLength(1);
  });

  it("two quick presses on the test send one text", async () => {
    let release = () => {};
    await page({ post: () => new Promise((r) => { release = () => r(new Response(JSON.stringify({ ok: true }))); }) });
    await userEvent.dblClick(screen.getByRole("button", { name: "Enviar SMS de prueba" }));
    release();
    await screen.findByText("Enviado");
    expect(calls("POST")).toHaveLength(1);
  });

  it("a test with no answer doesn't say it was not sent", async () => {
    await page({ post: async () => { throw new Error("offline"); } });
    await userEvent.click(screen.getByRole("button", { name: "Enviar SMS de prueba" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("puede que el mensaje sí haya salido");
  });

  it("a number that is not valid says so in its own field", async () => {
    await page({});
    const box = screen.getByLabelText("Número de Twilio");
    await userEvent.type(box, "516 555");
    await userEvent.click(screen.getByRole("button", { name: "Guardar número" }));
    expect(box).toHaveAccessibleDescription("Usa formato +1XXXXXXXXXX.");
    expect(calls("PUT")).toHaveLength(0);
  });

  it("settings that could not be read say so, and can be asked for again", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 500 })));
    wrap(<TwilioSettings />);
    const again = await screen.findByRole("button", { name: "Reintentar" });
    expect(screen.queryByText(/SMS apagado/)).toBeNull();
    stubConfig(LIVE);
    await userEvent.click(again);
    expect(await screen.findByText(/MODO PRUEBA/)).toBeInTheDocument();
  });
});
