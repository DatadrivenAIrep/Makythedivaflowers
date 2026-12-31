import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { useState } from "react";
import { render, screen, fireEvent, waitFor, within, cleanup } from "@testing-library/react";

vi.mock("next-intl", () => ({
  useTranslations: () => (k: string, v?: Record<string, unknown>) => (v ? `${k} ${Object.values(v).join(" ")}` : k),
  useLocale: () => "es",
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(""),
}));

import ReferredByField from "@/components/admin/intake/ReferredByField";
import FuneralHomePicker from "@/components/admin/intake/FuneralHomePicker";
import FulfillmentBlock, { type FulfillmentState } from "@/components/admin/intake/FulfillmentBlock";
import IntakeForm from "@/components/admin/intake/IntakeForm";
import OrderEditForm from "@/components/admin/dashboard/OrderEditForm";
import type { Order } from "@/types/order";
import type { FuneralHome } from "@/lib/funeral-homes";
import type { DraftPayload } from "@/types/draft";
import { CATALOG, addCustomLine, press, saveButton, sent, stubServer, type } from "../helpers/intake-form";

const address = (street1: string, over: Record<string, string> = {}) =>
  ({ street1, city: "Roslyn", state: "NY", zip: "11577", country: "US" as const, ...over });
const PARTNER = { id: "fh_a", name: "Roslyn FH", phone: "5165550300", address: address("75 Mineola Ave"), partnerStatus: "active" };
const PAUSED = { id: "fh_p", name: "Paused FH", address: address("2 Old Rd"), partnerStatus: "paused" };
const PLAIN = { id: "fh_n", name: "Plain FH", address: address("3 Plain St"), partnerStatus: "none" };
const HOMES = [PARTNER, PAUSED, PLAIN];

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const homes = () => json({ homes: HOMES, recent: [{ address: address("9 Past Ave", { placeName: "Old Chapel" }), orderCount: 2, lastDate: "2027-01-01" }] });

beforeEach(() => vi.restoreAllMocks());
afterEach(cleanup);

const select = () => screen.getByLabelText("referred_by_label") as HTMLSelectElement;

describe("ReferredByField", () => {
  const list = HOMES as unknown as FuneralHome[];

  it("lista solo las asociadas activas", () => {
    render(<ReferredByField homes={list} value="" onChange={() => {}} />);
    expect(within(select()).getAllByRole("option").map((o) => o.textContent)).toEqual(["referred_by_none", "Roslyn FH"]);
  });

  it("limpia una funeraria que ya no está activa, y lo dice", () => {
    const onChange = vi.fn();
    const view = render(<ReferredByField homes={list} value="fh_p" onChange={onChange} />);
    expect(onChange).toHaveBeenCalledWith("");
    view.rerender(<ReferredByField homes={list} value="" onChange={onChange} />);
    expect(screen.getByRole("status").textContent).toBe("referred_by_dropped");
    view.rerender(<ReferredByField homes={list} value="fh_a" onChange={onChange} />);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("si la lista no cargó, no esconde ni borra lo marcado", () => {
    const onChange = vi.fn();
    render(<ReferredByField homes={null} value="fh_a" onChange={onChange} />);
    expect(select().value).toBe("fh_a");
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("FuneralHomePicker con asociadas", () => {
  it("llena el lugar solo para asociadas, sin botón de quitar", async () => {
    stubServer({ "/api/admin/funeral-homes": homes });
    const onPick = vi.fn();
    render(<FuneralHomePicker address={address("")} onPick={onPick} />);
    fireEvent.click(await screen.findByRole("button", { name: /Roslyn FH/ }));
    expect(onPick).toHaveBeenLastCalledWith({ ...PARTNER.address, placeName: "Roslyn FH" });
    fireEvent.click(screen.getByRole("button", { name: /^Plain FH/ }));
    expect(onPick).toHaveBeenLastCalledWith(PLAIN.address);

    expect(screen.queryByRole("button", { name: "funeral_home_remove Roslyn FH" })).toBeNull();
    expect(screen.queryByRole("button", { name: "funeral_home_remove Paused FH" })).toBeNull();
    expect(screen.getByRole("button", { name: "funeral_home_remove Plain FH" })).toBeDefined();
    expect(screen.getByRole("button", { name: /Old Chapel/ })).toBeDefined();
  });

  it("sugiere el referido solo para una activa y no lo marca solo", async () => {
    stubServer({ "/api/admin/funeral-homes": homes });
    const onRefer = vi.fn();
    const referral = { homeId: "", onRefer };
    const view = render(<FuneralHomePicker address={PAUSED.address} onPick={() => {}} referral={referral} />);
    await screen.findByRole("button", { name: /Roslyn FH/ });
    expect(screen.queryByRole("button", { name: /referred_by_suggest/ })).toBeNull();

    view.rerender(<FuneralHomePicker address={PARTNER.address} onPick={() => {}} referral={referral} />);
    expect(onRefer).not.toHaveBeenCalled();
    press("referred_by_suggest Roslyn FH");
    expect(onRefer).toHaveBeenCalledWith("fh_a");

    view.rerender(<FuneralHomePicker address={PARTNER.address} onPick={() => {}} referral={{ homeId: "fh_a", onRefer }} />);
    expect(screen.queryByRole("button", { name: /referred_by_suggest/ })).toBeNull();
  });

  it("explica por qué no se puede quitar una con historial", async () => {
    stubServer({
      "/api/admin/funeral-homes": (init) => (init?.method === "DELETE" ? json({ error: "has_partnership" }, 409) : homes()),
    });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<FuneralHomePicker address={address("")} onPick={() => {}} />);
    fireEvent.click(await screen.findByRole("button", { name: "funeral_home_remove Plain FH" }));
    expect((await screen.findByRole("alert")).textContent).toBe("funeral_home_has_partnership");
  });
});

function Block({ initial }: { initial: Partial<FulfillmentState> }) {
  const [value, setValue] = useState<FulfillmentState>({
    method: "delivery", recipient: { name: "", phone: "" }, address: address(""),
    window: { date: "2099-01-01", slot: "midday" }, cardMessage: "", funeral: true, ...initial,
  });
  return <FulfillmentBlock value={value} onChange={setValue} />;
}
const place = () => screen.getByLabelText("fulfillment_place_label") as HTMLInputElement;
const street = () => screen.getByLabelText("fulfillment_street1_placeholder") as HTMLInputElement;

describe("el nombre del lugar y la dirección", () => {
  it("elegir otra dirección borra o reemplaza el nombre del lugar anterior", async () => {
    stubServer({ "/api/admin/funeral-homes": homes });
    render(<Block initial={{}} />);
    fireEvent.click(await screen.findByRole("button", { name: /Roslyn FH/ }));
    expect(place().value).toBe("Roslyn FH");
    fireEvent.click(screen.getByRole("button", { name: /^Plain FH/ }));
    expect(place().value).toBe("");
    fireEvent.click(screen.getByRole("button", { name: /Old Chapel/ }));
    expect(place().value).toBe("Old Chapel");
  });

  it("una sugerencia de dirección reemplaza la dirección entera", async () => {
    stubServer({
      "/api/admin/customers/search": () => json({ results: [{ name: "Ana", address: address("40 Elm St") }] }),
      "/api/admin/places/autocomplete": () => json({ suggestions: [] }),
    });
    render(<Block initial={{ funeral: false, address: address("75 Mineola Ave", { placeName: "Roslyn FH", street2: "Room 2" }) }} />);
    fireEvent.mouseDown(await screen.findByRole("button", { name: /40 Elm St/ }));
    expect(street().value).toBe("40 Elm St");
    expect(place().value).toBe("");
    expect((screen.getByLabelText("fulfillment_street2_placeholder") as HTMLInputElement).value).toBe("");
  });

  it("escribir otra calle borra un lugar que venía elegido, no uno escrito a mano", () => {
    stubServer();
    render(<Block initial={{ funeral: false, address: address("75 Mineola Ave", { placeName: "Roslyn FH" }) }} />);
    fireEvent.change(street(), { target: { value: "9 Party Ln" } });
    expect(place().value).toBe("");

    fireEvent.change(place(), { target: { value: "St. Mary Chapel" } });
    fireEvent.change(street(), { target: { value: "9 Party Lane" } });
    expect(place().value).toBe("St. Mary Chapel");
  });

  it("corregir un error de la calle conserva el lugar; otro número o vaciarla lo borra", () => {
    stubServer();
    render(<Block initial={{ funeral: false, address: address("75 Minola Av", { placeName: "Roslyn FH" }) }} />);
    fireEvent.change(street(), { target: { value: "75 Mineola Ave" } });
    expect(place().value).toBe("Roslyn FH");
    fireEvent.change(street(), { target: { value: "" } });
    expect(place().value).toBe("");
  });

  it("las direcciones anteriores muestran su lugar", async () => {
    stubServer({
      "/api/admin/recipients/lookup": () => json({
        found: true,
        recipient: {
          name: "Lola", phone: "5165550199", orderCount: 1, senders: [], days: [],
          addresses: [{ address: address("5 Known St", { placeName: "North Hospital" }), orderCount: 1, lastDate: "2027-01-01" }],
        },
      }),
    });
    render(<Block initial={{ funeral: false, recipient: { name: "", phone: "5165550199" } }} />);
    expect(await screen.findByRole("radio", { name: /North Hospital/ })).toBeDefined();
  });
});

describe("sugerencia de Google y marca de lugar escrito a mano", () => {
  it("elegir una sugerencia de Google borra el lugar aunque el detalle falle", async () => {
    stubServer({
      "/api/admin/customers/search": () => json({ results: [] }),
      "/api/admin/places/autocomplete": () => json({ suggestions: [{ placeId: "p1", mainText: "75 Willis Ave", secondaryText: "Mineola, NY" }] }),
      "/api/admin/places/detail": () => json({ error: "down" }, 500),
    });
    render(<Block initial={{ funeral: false, address: address("75 Mineola Ave", { placeName: "Roslyn FH" }) }} />);
    fireEvent.mouseDown(await screen.findByRole("button", { name: /75 Willis Ave/ }));
    expect(street().value).toBe("75 Willis Ave");
    expect(place().value).toBe("");
  });

  it("una dirección reemplazada entera ya no cuenta como escrita a mano", () => {
    stubServer();
    let current: FulfillmentState = {
      method: "delivery", recipient: { name: "", phone: "" }, address: address("75 Mineola Ave"),
      window: { date: "2099-01-01", slot: "midday" }, cardMessage: "",
    };
    const onChange = vi.fn((v: FulfillmentState) => { current = v; });
    const ui = () => <FulfillmentBlock value={current} onChange={onChange} />;
    const view = render(ui());
    fireEvent.change(place(), { target: { value: "Casa Ruiz" } });
    view.rerender(ui());
    // A draft restored into the same form: same name, not typed this time.
    current = { ...current, address: address("9 Past Ave", { placeName: "Casa Ruiz" }) };
    view.rerender(ui());
    fireEvent.change(street(), { target: { value: "40 Past Ave" } });
    expect(current.address).not.toHaveProperty("placeName");
  });
});

describe("Referido por en Nueva orden", () => {
  function start() {
    stubServer({ "/api/admin/funeral-homes": homes });
    render(<IntakeForm products={CATALOG} />);
  }
  async function refer() {
    await screen.findByRole("option", { name: "Roslyn FH" });
    fireEvent.change(select(), { target: { value: "fh_a" } });
  }
  function fill() {
    press("channel_phone");
    type("customer_phone_placeholder", "5165550100");
    type("customer_name_placeholder", "Ana");
    type("fulfillment_recipient_phone_placeholder", "5165550199");
    type("fulfillment_recipient_name_placeholder", "Lola");
    addCustomLine();
  }

  it("va en la orden y en el borrador", async () => {
    start();
    fill();
    await refer();
    press("action_save_draft");
    await waitFor(() => expect(sent("/api/admin/orders/drafts", "POST")?.payload.referralHomeId).toBe("fh_a"));
    fireEvent.click(saveButton());
    await waitFor(() => expect(sent("/api/admin/orders", "POST")?.referralHomeId).toBe("fh_a"));
  });

  it("en un evento se esconde y se limpia", async () => {
    start();
    fill();
    await refer();
    press("channel_event");
    expect(screen.queryByLabelText("referred_by_label")).toBeNull();
    press("channel_phone");
    await screen.findByRole("option", { name: "Roslyn FH" });
    expect(select().value).toBe("");
  });

  it("a cuenta por cobrar no viaja la funeraria", async () => {
    stubServer({
      "/api/admin/funeral-homes": homes,
      "/api/admin/accounts/for-phone": () => json({ account: { id: "ha_1", name: "St. Mary" } }),
    });
    render(<IntakeForm products={CATALOG} />);
    await refer();
    fill();
    await waitFor(() => expect(screen.queryByLabelText("referred_by_label")).toBeNull());
    fireEvent.click(saveButton());
    await waitFor(() => expect(sent("/api/admin/orders", "POST")).toBeDefined());
    expect(sent("/api/admin/orders", "POST")).not.toHaveProperty("referralHomeId");
  });
});

describe("lugar al editar una orden", () => {
  const order = {
    id: "do_1", source: "phone", locale: "es",
    lines: [{ kind: "custom", title: "Corona", priceCents: 8000, qty: 1 }],
    fulfillment: { method: "delivery", recipient: { name: "Lola", phone: "5165550199" }, address: address("75 Mineola Ave", { placeName: "Roslyn FH" }), window: { date: "2099-01-01", slot: "midday" } },
    contact: { name: "Ana", phone: "5165550100" },
    totals: { subtotalCents: 8000, deliveryCents: 0, discountCents: 0, tipCents: 0, taxCents: 0, totalCents: 8000 },
  } as unknown as Order;

  it("un nombre demasiado largo se avisa y no se guarda", () => {
    stubServer();
    const onSave = vi.fn();
    render(<OrderEditForm order={order} busy={false} onCancel={() => {}} onSave={onSave} />);
    expect(place().value).toBe("Roslyn FH");
    fireEvent.change(place(), { target: { value: "x".repeat(81) } });
    press("save_changes");
    expect(screen.getByRole("alert").textContent).toBe("save_error.place_name_too_long");
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.change(place(), { target: { value: "" } });
    press("save_changes");
    expect(onSave.mock.calls[0][0].address).not.toHaveProperty("placeName");
  });
});

describe("la lista de funerarias es una sola", () => {
  const fill = () => {
    press("channel_phone");
    type("customer_phone_placeholder", "5165550100");
    type("customer_name_placeholder", "Ana");
    type("fulfillment_recipient_phone_placeholder", "5165550199");
    type("fulfillment_recipient_name_placeholder", "Lola");
    addCustomLine();
  };

  it("una activada con el formulario abierto, sugerida, queda marcada y viaja", async () => {
    let active = false;
    stubServer({
      "/api/admin/funeral-homes": () => json({ homes: [{ ...PARTNER, partnerStatus: active ? "active" : "none" }], recent: [] }),
    });
    render(<IntakeForm products={CATALOG} />);
    await screen.findByLabelText("referred_by_label");
    fill();
    active = true;
    fireEvent.click(screen.getByRole("checkbox", { name: "funeral_label" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Roslyn FH/ }));
    fireEvent.click(await screen.findByRole("button", { name: "referred_by_suggest Roslyn FH" }));
    await waitFor(() => expect(select().value).toBe("fh_a"));
    expect(screen.queryByText("referred_by_dropped")).toBeNull();
    fireEvent.click(saveButton());
    await waitFor(() => expect(sent("/api/admin/orders", "POST")?.referralHomeId).toBe("fh_a"));
  });

  async function restore(over: Partial<DraftPayload>) {
    const payload: DraftPayload = {
      version: 1, channel: "phone",
      customer: { name: "Ana", phone: "5165550100", email: "", messagingChannel: "sms" },
      fulfillment: { method: "pickup", recipient: { name: "Lola", phone: "5165550199" }, address: address(""), window: { date: "2099-01-01", slot: "midday" }, cardMessage: "" },
      lines: [{ kind: "custom", title: "Corona", priceCents: 8000, qty: 1 }],
      override: {}, giftCardCode: "", payment: { status: "pending" },
      referralHomeId: "fh_a",
      ...over,
    };
    const draft = { id: "dr_1", label: "Ana", itemCount: 1, totalCents: 8000, createdAt: "2027-01-01T10:00:00Z", updatedAt: "2027-01-01T10:00:00Z" };
    stubServer({
      "/api/admin/funeral-homes": homes,
      "/api/admin/orders/drafts": () => json({ drafts: [draft] }),
      "/api/admin/orders/drafts/dr_1": () => json({ draft: { ...draft, payload } }),
    });
    render(<IntakeForm products={CATALOG} />);
    press("drafts_button");
    fireEvent.click(await screen.findByRole("button", { name: "draft_resume" }));
    await waitFor(() => expect((screen.getByLabelText("fulfillment_recipient_name_placeholder") as HTMLInputElement).value).toBe("Lola"));
  }
  async function saved() {
    fireEvent.click(saveButton());
    await waitFor(() => expect(sent("/api/admin/orders", "POST")).toBeDefined());
    return sent("/api/admin/orders", "POST");
  }

  it("un borrador con una activa la conserva", async () => {
    await restore({});
    await screen.findByRole("option", { name: "Roslyn FH" });
    expect(await saved()).toHaveProperty("referralHomeId", "fh_a");
  });

  it.each([
    ["de evento", { channel: "event" as const }],
    ["a cuenta por cobrar", { payment: { status: "account" as const, accountId: "ha_1", accountName: "St. Mary" } }],
  ])("un borrador %s se restaura sin la funeraria", async (_, over) => {
    await restore(over);
    expect(screen.queryByLabelText("referred_by_label")).toBeNull();
    expect(await saved()).not.toHaveProperty("referralHomeId");
  });

  it("un borrador con una que ya no es asociada la limpia y lo dice", async () => {
    await restore({ referralHomeId: "fh_p" });
    expect(await screen.findByText("referred_by_dropped")).toHaveAttribute("role", "status");
    expect(select().value).toBe("");
    expect(await saved()).not.toHaveProperty("referralHomeId");
  });
});
