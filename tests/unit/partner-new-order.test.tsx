import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import { NewOrder } from "@/components/partners/order/NewOrder";
import { PortalShell } from "@/components/partners/PortalShell";
import { draftFromRepeat, emptyDraft, readDraft, requestBody, saveDraft } from "@/lib/partner-order-draft";
import type { CatalogItem } from "@/lib/partner-request-view";
import { requestInputSchema } from "@/schemas/partner-request";
import { ADDRESS, HEART, PEACE, fakeApi, portalRequest, totalsOf } from "../helpers/portal-api";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", async () => (await import("../helpers/portal-api")).navigation(router));

/** Two people of the same funeral home, as the server names them. */
const DORA = "duena-dora";
const BETO = "duena-beto";
type Locale = "en" | "es";
let api: ReturnType<typeof fakeApi>;
let user: ReturnType<typeof userEvent.setup>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-05T15:00:00.000Z") });
  Object.values(router).forEach((f) => f.mockReset());
  api = fakeApi();
  api.on("quote", { status: 200, body: totalsOf(36_500) });
  api.on("create", { status: 201, body: { request: portalRequest() } });
  vi.stubGlobal("fetch", api.fetch);
  vi.stubGlobal("scrollTo", vi.fn());
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/en/partners/alfa/new");
  user = userEvent.setup();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function open({ locale = "en" as Locale, owner = DORA, items = [HEART, PEACE] as CatalogItem[] } = {}) {
  const view = render(
    <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : es}>
      <NewOrder locale={locale} slug="alfa" owner={owner} address={ADDRESS} initial={{ items }} loadedAt={new Date().toISOString()} />
    </NextIntlClientProvider>,
  );
  await screen.findByRole("heading", { level: 1 });
  return view;
}
const click = (name: string | RegExp) => user.click(screen.getByRole("button", { name }));
const title = () => screen.getByRole("heading", { level: 1 });
const field = (label: string | RegExp) => screen.getByLabelText(label) as HTMLInputElement;
const consent = () => screen.getByRole("checkbox") as HTMLInputElement;
const sendButton = () => screen.getByRole("button", { name: /Send link to the family|Sending/ });
const back = () => act(async () => {
  const moved = new Promise((r) => window.addEventListener("popstate", r, { once: true }));
  window.history.back();
  await moved;
});

async function flowers() {
  await click("Choose: Beloved Heart");
  await click("Continue");
}
async function delivery(date = "2027-01-08", time = "14:00") {
  await user.type(field(/^In memory of/), "Rosa Ejemplo");
  await user.type(field(/^Day/), date);
  await user.type(field(/^Time/), time);
  await user.type(field(/^Card message/), "With love");
  await click("Continue");
}
async function payer() {
  await user.type(field(/^Name of the person who pays/), "Pablo Ejemplo");
  await user.type(field(/^Their mobile/), "516 555 0120");
  await user.click(consent());
  await click("Review the order");
}
async function toReview() {
  await open();
  await flowers();
  await delivery();
  await payer();
  await screen.findByText("$365.00");
}

describe("elegir las flores", () => {
  it("suma arreglos y tamaños, y dice cuántos y cuánto van", async () => {
    await open();
    expect(screen.getByText("1 of 3")).toBeInTheDocument();
    await click("Choose: Beloved Heart");
    expect(screen.getByRole("button", { name: "One more: Beloved Heart" })).toHaveFocus();
    await click("One more: Beloved Heart");
    await click("Choose: Celestial Peace, Grand");
    expect(screen.getByText("3 arrangements · $895 + delivery and tax")).toBeInTheDocument();
    await click("One less: Beloved Heart");
    await click("Remove: Beloved Heart");
    expect(screen.getByText("1 arrangement · $245 + delivery and tax")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Choose: Beloved Heart" })).toHaveFocus();
  });

  it("sin elegir nada no sigue y lo dice", async () => {
    await open();
    await click("Continue");
    expect(title()).toHaveTextContent("Flowers");
    expect(screen.getByRole("alert")).toHaveTextContent("Choose at least one arrangement to continue.");
  });

  it("hasta 10 arreglos distintos y 20 de cada uno", async () => {
    const items = Array.from({ length: 11 }, (_, i) => ({ ...HEART, productId: `p${i}`, name: { en: `Piece ${i}`, es: `Pieza ${i}` } }));
    saveDraft("alfa", DORA, { ...emptyDraft(ADDRESS, "en"), lines: items.slice(0, 10).map((p) => ({ productId: p.productId, variantId: "one", qty: 20 })) });
    await open({ items });
    expect(screen.getByRole("button", { name: "Choose: Piece 10" })).toHaveAttribute("aria-disabled", "true");
    await click("Choose: Piece 10");
    await click("One more: Piece 0");
    expect(readDraft("alfa", DORA)!.lines).toHaveLength(10);
    expect(readDraft("alfa", DORA)!.lines[0].qty).toBe(20);
    expect(screen.getByText(/up to 10 different arrangements/)).toBeInTheDocument();
  });
});

describe("la entrega y quien paga", () => {
  it("cada paso pone el foco en su título, y la dirección ya viene puesta", async () => {
    await open();
    await flowers();
    expect(title()).toHaveTextContent("Delivery and card");
    expect(title()).toHaveFocus();
    expect(screen.getByText("75 Mineola Ave")).toBeInTheDocument();
    await delivery();
    expect(title()).toHaveTextContent("Who pays");
    expect(title()).toHaveFocus();
  });

  it("lo que falta se dice junto a su campo, y el foco va al primero", async () => {
    await open();
    await flowers();
    await click("Continue");
    expect(title()).toHaveTextContent("Delivery and card");
    const name = field(/^In memory of/);
    expect(name).toHaveFocus();
    expect(name).toBeInvalid();
    expect(name).toHaveAccessibleDescription(/Write the full name\./);
    expect(field(/^Day/)).toHaveAccessibleDescription(/Choose the day\./);
    expect(field(/^Time/)).toHaveAccessibleDescription(/Choose the time\./);
    await user.type(name, "Rosa Ejemplo");
    expect(name).toBeValid();
  });

  it.each([
    ["2027-01-04", "14:00", "That day has already passed. Choose another."],
    ["2027-01-05", "09:59", "That time has already passed. Choose a later one."],
    ["2027-07-05", "14:00", "That is more than six months away. Check the year."],
  ])("no acepta %s a las %s", async (date, time, why) => {
    await open();
    await flowers();
    await delivery(date, time);
    expect(title()).toHaveTextContent("Delivery and card");
    expect(screen.getByText(why)).toBeInTheDocument();
  });

  it("otro lugar: fuera de la zona no sigue, y se puede volver a la dirección de la casa", async () => {
    await open();
    await flowers();
    await click("Deliver somewhere else");
    await user.clear(field(/^ZIP/));
    await user.type(field(/^ZIP/), "90210");
    await delivery();
    expect(field(/^ZIP/)).toHaveFocus();
    expect(field(/^ZIP/)).toHaveAccessibleDescription(/We do not deliver to this ZIP code/);
    await click("Use our address");
    await click("Continue");
    expect(title()).toHaveTextContent("Who pays");
  });

  it("para hoy pide llamar, con las palabras y el botón", async () => {
    await open({ locale: "es" });
    await click("Elegir: Corazón Amado");
    await click("Seguir");
    expect(document.body).not.toHaveTextContent("Para hoy");
    await user.type(field(/^Día/), "2027-01-05");
    expect(screen.getByText("Para hoy, llámanos también: 516 484 3456")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Llamar ahora" })).toHaveAttribute("href", "tel:+15164843456");
  });

  it("la casilla viene sin marcar; sin ella no se envía, y el foco va a ella con su mensaje", async () => {
    await open();
    await flowers();
    await delivery();
    await user.type(field(/^Name of the person who pays/), "Pablo Ejemplo");
    await user.type(field(/^Their mobile/), "5165550120");
    expect(consent()).not.toBeChecked();
    expect(consent()).toHaveAccessibleName("Pablo Ejemplo agreed to receive a text message about this order");
    await click("Review the order");
    expect(title()).toHaveTextContent("Who pays");
    expect(consent()).toHaveFocus();
    expect(consent()).toHaveAccessibleDescription(/Ask the person first/);
    expect(api.calls("create")).toHaveLength(0);
  });

  it("cambiar a quién se le escribe desmarca la casilla: el permiso era de otra persona", async () => {
    await open();
    await flowers();
    await delivery();
    await user.type(field(/^Name of the person who pays/), "Pablo Ejemplo");
    await user.click(consent());
    await user.type(field(/^Their mobile/), "5");
    expect(consent()).not.toBeChecked();
  });

  it("un celular mal escrito no pasa", async () => {
    await open();
    await flowers();
    await delivery();
    await user.type(field(/^Name of the person who pays/), "Pablo Ejemplo");
    await user.type(field(/^Their mobile/), "+44 516 555 0120");
    await user.click(consent());
    await click("Review the order");
    expect(field(/^Their mobile/)).toHaveFocus();
    expect(field(/^Their mobile/)).toHaveAccessibleDescription(/10-digit/);
  });
});

describe("no perder lo escrito", () => {
  it("atrás del navegador, volver y recargar", async () => {
    await open();
    await flowers();
    await delivery();
    await user.type(field(/^Name of the person who pays/), "Pablo");
    await back();
    expect(title()).toHaveTextContent("Delivery and card");
    expect(field(/^In memory of/)).toHaveValue("Rosa Ejemplo");
    await click("Back");
    expect(title()).toHaveTextContent("Flowers");
    await click("Continue");
    await click("Continue");
    expect(field(/^Name of the person who pays/)).toHaveValue("Pablo");
    cleanup();
    await open();
    expect(title()).toHaveTextContent("Who pays");
    expect(field(/^Name of the person who pays/)).toHaveValue("Pablo");
  });

  it("al volver desde el acceso, sin el paso en la dirección, sigue donde iba; y se puede empezar de nuevo", async () => {
    await open();
    await flowers();
    await delivery();
    cleanup();
    window.history.replaceState(null, "", "/en/partners/alfa/new");
    await open();
    expect(title()).toHaveTextContent("Who pays");
    expect(screen.getByText("We kept what you had already filled in.")).toBeInTheDocument();
    await click("Start over");
    expect(title()).toHaveTextContent("Flowers");
    expect(readDraft("alfa", DORA)).toBeNull();
    expect(screen.queryByRole("button", { name: "Start over" })).toBeNull();
  });

  it("un paso de la dirección que aún no toca no se abre", async () => {
    window.history.replaceState(null, "", "/en/partners/alfa/new?step=review");
    await open();
    expect(title()).toHaveTextContent("Flowers");
    expect(api.calls("quote")).toHaveLength(0);
  });

  it("salir borra los borradores", async () => {
    saveDraft("alfa", DORA, { ...emptyDraft(ADDRESS, "en"), recipientName: "Rosa Ejemplo" });
    saveDraft("beta", DORA, { ...emptyDraft(ADDRESS, "en"), recipientName: "Rosa Ejemplo" });
    window.sessionStorage.setItem("otra-cosa", "x");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true }));
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <PortalShell unread={{ count: 0, at: "" }} locale="en" home={{ slug: "alfa", name: "Alfa" }} homes={[]}>x</PortalShell>
      </NextIntlClientProvider>,
    );
    await click("Sign out");
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/en/partners"));
    expect(Object.keys(window.sessionStorage)).toEqual(["otra-cosa"]);
  });
});

describe("revisar y enviar", () => {
  it("el total que se muestra, y el que se envía, son los del servidor", async () => {
    api.on("quote", { status: 200, body: totalsOf(98_765) });
    await open();
    await flowers();
    await delivery();
    await payer();
    expect(await screen.findByText("$987.65")).toBeInTheDocument();
    expect(api.calls("quote")[0].body).toEqual({ quote: true, lines: [{ productId: "heart", variantId: "one", qty: 1 }], zip: "11577" });
    await user.click(sendButton());
    await screen.findByRole("heading", { name: "We sent the link to Pablo Ejemplo" });
    const { body } = api.calls("create")[0];
    expect(requestInputSchema.parse(body)).toEqual(body);
    expect(body).toMatchObject({
      recipientName: "Rosa Ejemplo", date: "2027-01-08", time: "14:00", cardMessage: "With love", consent: true,
      address: { placeName: "Alfa Funeral Home", street1: "75 Mineola Ave", city: "Roslyn Heights", state: "NY", zip: "11577", country: "US" },
      payerName: "Pablo Ejemplo", payerPhone: "516 555 0120", payerLocale: "en", expectedTotalCents: 98_765,
    });
  });

  it("sin el total del servidor no se puede enviar; se puede pedir otra vez", async () => {
    api.on("quote", "offline", { status: 200, body: totalsOf(36_500) });
    await open();
    await flowers();
    await delivery();
    await payer();
    expect(await screen.findByText("We could not get the total. Check your connection.")).toBeInTheDocument();
    await user.click(sendButton());
    expect(api.calls("create")).toHaveLength(0);
    await click("Try again");
    expect(await screen.findByText("$365.00")).toBeInTheDocument();
  });

  it("un doble toque hace una sola llamada, y al enviar se borra el borrador", async () => {
    let arrive = (_: { status: number; body: unknown }) => {};
    api.on("create", new Promise((r) => { arrive = r; }));
    await toReview();
    await user.dblClick(sendButton());
    expect(api.calls("create")).toHaveLength(1);
    expect(sendButton()).toHaveTextContent("Sending…");
    await act(async () => arrive({ status: 201, body: { request: portalRequest() } }));
    expect(await screen.findByRole("heading", { name: "We sent the link to Pablo Ejemplo" })).toHaveFocus();
    expect(readDraft("alfa", DORA)).toBeNull();
    expect(window.sessionStorage).toHaveLength(0);
  });

  it.each([["sin señal", "offline"], ["fallo del servidor", { status: 502, body: "x" }]] as const)(
    "%s: conserva todo, no dice que falló ni que salió, y reintenta con la misma clave", async (_name, answer) => {
      api.on("create", answer, { status: 200, body: { request: portalRequest() } });
      await toReview();
      await user.click(sendButton());
      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent("We do not know if this order went out.");
      expect(alert).toHaveFocus();
      expect(readDraft("alfa", DORA)).toMatchObject({ recipientName: "Rosa Ejemplo", payerPhone: "516 555 0120" });
      await user.click(sendButton());
      await screen.findByRole("heading", { name: "We sent the link to Pablo Ejemplo" });
      const [first, second] = api.calls("create").map((c) => c.body!);
      expect(second).toEqual(first);
    },
  );

  it("si el navegador no puede hacer la clave, lo dice y la pantalla no queda bloqueada", async () => {
    await toReview();
    const noKey = vi.spyOn(crypto, "randomUUID").mockImplementationOnce(() => { throw new TypeError("not a function"); });
    await user.click(sendButton());
    expect(await screen.findByRole("alert")).toHaveTextContent("nothing was sent");
    expect(api.calls("create")).toHaveLength(0);
    expect(sendButton()).toHaveTextContent("Send link to the family");
    noKey.mockRestore();
    await user.click(sendButton());
    await screen.findByRole("heading", { name: /We sent the link/ });
  });

  it("la misma clave también después de recargar la página", async () => {
    api.on("create", "offline", { status: 200, body: { request: portalRequest() } });
    await toReview();
    await user.click(sendButton());
    await screen.findByRole("alert");
    cleanup();
    await open();
    expect(await screen.findByText(/We do not know if this order went out/)).toBeInTheDocument();
    await screen.findByText("$365.00");
    await user.click(sendButton());
    await screen.findByRole("heading", { name: /We sent the link/ });
    const [first, second] = api.calls("create").map((c) => c.body!.clientKey);
    expect(second).toBe(first);
  });

  it("si cambia algo tras no saber si salió: otra clave, y avisa que mire la lista antes", async () => {
    api.on("create", "offline", { status: 201, body: { request: portalRequest() } });
    await toReview();
    await user.click(sendButton());
    await screen.findByRole("alert");
    await click("Change: Card message");
    await user.type(field(/^Card message/), "!");
    await click("Continue");
    expect(title()).toHaveTextContent("Review the order");
    expect(screen.getByText(/earlier version of this order may have gone out/)).toBeInTheDocument();
    await screen.findByText("$365.00");
    await user.click(sendButton());
    await screen.findByRole("heading", { name: /We sent the link/ });
    const [first, second] = api.calls("create").map((c) => c.body!.clientKey);
    expect(second).not.toBe(first);
  });

  it("precio cambiado: vuelve a cotizar, muestra el nuevo total y espera otra confirmación", async () => {
    api.on("quote", { status: 200, body: totalsOf(36_500) }, { status: 200, body: totalsOf(40_000) });
    api.on("create", { status: 409, body: { error: "price_changed" } }, { status: 201, body: { request: portalRequest() } });
    await toReview();
    await user.click(sendButton());
    expect(await screen.findByText("The price changed and nothing was sent. The total was $365.00 and is now $400.00. If that is all right, send the link.")).toBeInTheDocument();
    expect(api.calls("create")).toHaveLength(1);
    await user.click(sendButton());
    await screen.findByRole("heading", { name: /We sent the link/ });
    expect(api.calls("create").map((c) => c.body!.expectedTotalCents)).toEqual([36_500, 40_000]);
  });

  it.each([
    [409, "not_active", /agreement is not active/], [409, "zip_not_in_zone", /do not deliver to that ZIP/],
    [409, "product_unavailable", /no longer for sale/], [409, "past_time", /delivery time has already passed/],
    [409, "phone_invalid", /cannot text that mobile/], [409, "too_many", /today's limit/],
    [429, "rate_limited", /First check whether this one is already under “Waiting for payment”/], [400, "invalid_body", /nothing was sent/],
  ])("%s %s dice qué hacer", async (status, error, text) => {
    api.on("create", { status, body: { error } });
    await toReview();
    await user.click(sendButton());
    expect(await screen.findByRole("alert")).toHaveTextContent(text);
    expect(readDraft("alfa", DORA)!.recipientName).toBe("Rosa Ejemplo");
  });

  it("si la hora pasó mientras revisaba, no llama al servidor", async () => {
    await toReview();
    vi.setSystemTime(new Date("2027-01-08T19:00:00.000Z"));
    await user.click(sendButton());
    expect(await screen.findByRole("alert")).toHaveTextContent("The delivery time has already passed.");
    expect(api.calls("create")).toHaveLength(0);
  });

  it("sesión vencida: va al acceso con la vuelta y el borrador sigue; sin acceso, se borra", async () => {
    api.on("create", { status: 401, body: { error: "signed_out" } });
    await toReview();
    await user.click(sendButton());
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith(`/en/partners?next=${encodeURIComponent("/en/partners/alfa/new")}`));
    expect(readDraft("alfa", DORA)!.recipientName).toBe("Rosa Ejemplo");
    api.on("create", { status: 404, body: { error: "not_found" } });
    await user.click(sendButton());
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/en/partners"));
    expect(readDraft("alfa", DORA)).toBeNull();
  });
});

describe("de quién es el pedido a medias", () => {
  it("un compañero en la misma pestaña empieza de cero, y el de ella sigue ahí", async () => {
    api.on("create", { status: 401, body: { error: "signed_out" } });
    await toReview();
    await user.click(sendButton());
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    cleanup();
    window.history.replaceState(null, "", "/en/partners/alfa/new");
    await open({ owner: BETO });
    expect(title()).toHaveTextContent("Flowers");
    expect(screen.queryByRole("button", { name: "Start over" })).toBeNull();
    await flowers();
    expect(field(/^In memory of/)).toHaveValue("");
    await user.type(field(/^In memory of/), "Otra Persona");
    cleanup();
    window.history.replaceState(null, "", "/en/partners/alfa/new");
    await open();
    expect(title()).toHaveTextContent("Review the order");
    expect(screen.getByText("Rosa Ejemplo")).toBeInTheDocument();
    expect(screen.queryByText("Otra Persona")).toBeNull();
  });

  it("uno guardado antes de saber de quién era se borra sin mostrarse", async () => {
    const old = JSON.stringify({ ...emptyDraft(ADDRESS, "en"), recipientName: "Rosa Ejemplo" });
    for (const slug of ["alfa", "beta"]) window.sessionStorage.setItem(`maky-portal-order-1:${slug}`, old);
    await open();
    expect(screen.queryByRole("button", { name: "Start over" })).toBeNull();
    expect(JSON.stringify({ ...window.sessionStorage })).not.toContain("Rosa");
  });
});

describe("mientras se envía, y después de una duda", () => {
  type Reply = { status: number; body: unknown };
  /** A create that answers when the test says. */
  const pending = () => {
    let arrive = (_: Reply) => {};
    api.on("create", new Promise<Reply>((r) => { arrive = r; }));
    return (reply: Reply) => act(async () => arrive(reply));
  };
  const made = { status: 201, body: { request: portalRequest() } };

  it("no se puede editar, ni volver, ni empezar de nuevo; tampoco con Atrás del navegador", async () => {
    const arrive = pending();
    await toReview();
    cleanup();
    await open();
    await screen.findByText("$365.00");
    await user.click(sendButton());
    expect(screen.getByText("One moment: we are sending the order. You can change it when this finishes.")).toBeInTheDocument();
    for (const name of ["Change: Card message", "Change: Flowers", "Back", "Start over"]) {
      expect(screen.getByRole("button", { name })).toHaveAttribute("aria-disabled", "true");
      await click(name);
      expect(title()).toHaveTextContent("Review the order");
    }
    await back();
    expect(title()).toHaveTextContent("Review the order");
    expect(window.location.search).toBe("?step=review");
    expect(readDraft("alfa", DORA)!.recipientName).toBe("Rosa Ejemplo");
    await arrive(made);
    expect(await screen.findByRole("heading", { name: /We sent the link/ })).toBeInTheDocument();
  });

  it("si el envío es rechazado se puede volver a editar", async () => {
    const arrive = pending();
    await toReview();
    await user.click(sendButton());
    await arrive({ status: 409, body: { error: "phone_invalid" } });
    await click("Change: Card message");
    expect(title()).toHaveTextContent("Delivery and card");
  });

  it("editado en otra pantalla mientras salía: el cambio queda, y dice que la versión anterior salió", async () => {
    const arrive = pending();
    await toReview();
    await user.click(sendButton());
    cleanup();
    await open();
    await click("Change: Card message");
    await user.type(field(/^Card message/), "!");
    await arrive(made);
    expect(readDraft("alfa", DORA)).toMatchObject({ cardMessage: "With love!", earlier: "sent", attempt: null });
    await user.type(field(/^Card message/), "!");
    await click("Continue");
    expect(await screen.findByText(/earlier version of this order was made and is waiting for payment/)).toBeInTheDocument();
    expect(readDraft("alfa", DORA)!.cardMessage).toBe("With love!!");
  });

  it("la duda sobre una versión anterior sigue aunque rechacen la nueva", async () => {
    api.on("create", "offline", { status: 409, body: { error: "phone_invalid" } });
    await toReview();
    await user.click(sendButton());
    await screen.findByRole("alert");
    await click("Change: Card message");
    await user.type(field(/^Card message/), "!");
    await click("Continue");
    await screen.findByText("$365.00");
    await user.click(sendButton());
    expect(await screen.findByRole("alert")).toHaveTextContent(/cannot text that mobile/);
    expect(screen.getByText(/earlier version of this order may have gone out/)).toBeInTheDocument();
    cleanup();
    await open();
    expect(screen.getByText(/earlier version of this order may have gone out/)).toBeInTheDocument();
  });

  it("«no se enviará dos veces» solo se promete si el pedido sigue igual", async () => {
    api.on("create", "offline");
    api.on("catalog", { status: 200, body: { items: [HEART] } });
    saveDraft("alfa", DORA, {
      ...emptyDraft(ADDRESS, "en"), step: "review", recipientName: "Rosa Ejemplo", date: "2027-01-08", time: "14:00",
      payerName: "Pablo Ejemplo", payerPhone: "5165550120", consent: true,
      lines: [{ productId: "heart", variantId: "one", qty: 1 }, { productId: "peace", variantId: "small", qty: 1 }],
    });
    await open();
    await screen.findByText("$365.00");
    await user.click(sendButton());
    await screen.findByText(/it will not be sent twice/);
    await act(async () => { window.dispatchEvent(new Event("online")); });
    await screen.findByText(/no longer for sale, so we left it out/);
    expect(screen.queryByText(/it will not be sent twice/)).toBeNull();
    expect(screen.getByText(/earlier version of this order may have gone out/)).toBeInTheDocument();
  });

  it.each([
    ["rechazada", { status: 409, body: { error: "product_unavailable" } }, /no longer for sale/],
    ["sin señal", "offline", /The price changed and nothing was sent\.$/],
  ] as const)("precio cambiado y nueva cotización %s: se dice, y ya no dice que calcula", async (_name, answer, text) => {
    api.on("quote", { status: 200, body: totalsOf(36_500) }, answer);
    api.on("create", { status: 409, body: { error: "price_changed" } });
    await toReview();
    await user.click(sendButton());
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(text));
    expect(screen.queryByText(/We are getting the new total/)).toBeNull();
  });

  it("en el resumen todo va con centavos", async () => {
    await toReview();
    for (const amount of ["$325.00", "$15.00", "$25.00", "$365.00"]) expect(screen.getByText(amount)).toBeInTheDocument();
  });

  it("la dirección y la pantalla dicen el mismo paso", async () => {
    saveDraft("alfa", DORA, { ...emptyDraft(ADDRESS, "en"), step: "delivery", lines: [{ productId: "heart", variantId: "one", qty: 1 }] });
    await open();
    expect(title()).toHaveTextContent("Delivery and card");
    expect(window.location.search).toBe("?step=delivery");
    cleanup();
    window.history.replaceState(null, "", "/en/partners/alfa/new?step=review");
    await open();
    expect(title()).toHaveTextContent("Delivery and card");
    expect(window.location.search).toBe("?step=delivery");
  });
});

describe("después de enviar", () => {
  const sentWith = async (over: Parameters<typeof portalRequest>[0]) => {
    api.on("create", { status: 201, body: { request: portalRequest(over) } });
    await toReview();
    await user.click(sendButton());
    await waitFor(() => expect(title()).not.toHaveTextContent("Review the order"));
  };
  const buttons = () => within(screen.getByTestId("order-sent")).getAllByRole("button").map((b) => b.textContent);

  it.each(["blocked", "failed", "not_sent"] as const)("%s: lo dice en el título y copiar el link es lo primero", async (outcome) => {
    await sentWith({ send: { outcome, resendsLeft: 3, canResendAt: null } });
    expect(title()).toHaveTextContent("We could not send the message");
    expect(buttons()[0]).toBe("Copy link");
    expect(screen.getByRole("button", { name: "Copy link" })).toHaveAttribute("data-primary", "true");
    await click("Copy link");
    expect(await screen.findByText("Link copied.")).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe("https://example.com/p/AbCdEfGh");
  });

  it("sin confirmar no dice ni que salió ni que falló", async () => {
    await sentWith({ send: { outcome: "unconfirmed", resendsLeft: 3, canResendAt: null } });
    expect(screen.getByTestId("order-sent")).toHaveTextContent(/It may have arrived/);
    expect(screen.getByTestId("order-sent")).not.toHaveTextContent(/We sent|could not send|failed/);
  });

  it("si la original ya no espera pago, no la presenta como enviada ni da un link", async () => {
    await sentWith({ state: "canceled", payUrl: null });
    expect(title()).toHaveTextContent("This order was already sent");
    expect(screen.queryByRole("button", { name: "Copy link" })).toBeNull();
  });

  it("otro pedido empieza vacío", async () => {
    await sentWith({});
    await click("Another order");
    expect(title()).toHaveTextContent("Flowers");
    expect(screen.getByText("Nothing chosen yet.")).toBeInTheDocument();
  });
});

describe("repetir", () => {
  it("llena todo menos el día, la hora y el permiso, y dice que quitó lo que ya no se vende", async () => {
    saveDraft("alfa", DORA, draftFromRepeat(portalRequest().repeat));
    await open();
    expect(screen.getByText(/copy of the earlier order/)).toBeInTheDocument();
    expect(screen.getByText(/One of the arrangements is no longer for sale/)).toBeInTheDocument();
    expect(screen.getByText("2 arrangements · $650 + delivery and tax")).toBeInTheDocument();
    await click("Continue");
    expect(field(/^In memory of/)).toHaveValue("Rosa Ejemplo");
    expect(field(/^Day/)).toHaveValue("");
    expect(field(/^Time/)).toHaveValue("");
    await user.type(field(/^Day/), "2027-01-09");
    await user.type(field(/^Time/), "10:00");
    await click("Continue");
    expect(field(/^Their mobile/)).toHaveValue("5165550120");
    expect(consent()).not.toBeChecked();
    await user.click(consent());
    await click("Review the order");
    await screen.findByText("$365.00");
    await user.click(sendButton());
    await screen.findByRole("heading", { name: /We sent the link/ });
    expect(api.calls("create")[0].body!.lines).toEqual([{ productId: "heart", variantId: "one", qty: 2 }]);
  });
});

it("requestBody deja fuera el mensaje y el piso vacíos", () => {
  const draft = { ...emptyDraft(ADDRESS, "en"), recipientName: " Rosa ", cardMessage: "  " };
  const body = requestBody(draft, []);
  expect(body.recipientName).toBe("Rosa");
  expect("cardMessage" in body || "street2" in body.address).toBe(false);
});
