import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import SettingsPage from "@/components/admin/settings/SettingsPage";

function wrap(ui: React.ReactNode) {
  return render(
    <NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>
      {ui}
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      new Response(
        JSON.stringify({
          google_places_api_key: "...ab12",
          twilio_account_sid: null,
          twilio_auth_token: null,
          twilio_phone_number: null,
          twilio_sms_enabled: "false",
          twilio_dry_run: "false",
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    ),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SettingsPage", () => {
  it("still renders the Google Places field after the SecretField refactor", async () => {
    wrap(<SettingsPage />);
    expect(await screen.findByText("Google Places API Key")).toBeDefined();
    // the masked current value comes back from the mocked GET
    expect(await screen.findByText("...ab12")).toBeDefined();
  });

  const es = esMessages.admin_settings;
  const good = { google_places_api_key: null, google_review_url: "https://g.page/r/x/review", twilio_sms_enabled: "false", twilio_dry_run: "false" };
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

  it.each([
    ["no connection", async () => { throw new Error("offline"); }],
    ["a server error", async () => json({}, 500)],
  ])("%s: nothing reads as «not set», and the review link can't be saved empty", async (_, answer) => {
    vi.stubGlobal("fetch", vi.fn(answer));
    wrap(<SettingsPage />);
    expect(await screen.findAllByRole("alert")).not.toHaveLength(0);
    expect(screen.queryByText(es.places_not_set)).toBeNull();
    expect(screen.getByRole("button", { name: es.review_url_save })).toBeDisabled();
  });

  it("the settings can be asked for again", async () => {
    let up = false;
    vi.stubGlobal("fetch", vi.fn(async () => (up ? json(good) : json({}, 500))));
    wrap(<SettingsPage />);
    const again = await screen.findAllByRole("button", { name: "Reintentar" });
    up = true;
    for (const button of again) await userEvent.click(button);
    expect(await screen.findByDisplayValue("https://g.page/r/x/review")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: es.review_url_save })).toBeEnabled();
  });

  it("a key that was saved is never called unsaved because the page could not refresh", async () => {
    let saved = false;
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === "PUT") { saved = true; return json({ ok: true }); }
      return saved ? json({}, 500) : json(good);
    }));
    wrap(<SettingsPage />);
    await screen.findByDisplayValue(good.google_review_url);
    await userEvent.type(screen.getByLabelText(es.places_label), "AIzaSy1234567890");
    await userEvent.click(screen.getByRole("button", { name: es.places_save }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Se guardó, pero la pantalla no se pudo actualizar");
    expect(screen.queryByText(es.places_error)).toBeNull();
  });
});
