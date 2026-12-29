import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CheckoutShell } from "@/components/checkout/CheckoutShell";

const { push, cartState, uiState, cartOf } = vi.hoisted(() => {
  const cartOf = (productId: string) => [{ kind: "catalog" as const, productId, variantId: "standard", addOnIds: [] as string[], qty: 1 }];
  return ({
  cartOf,
  push: vi.fn(),
  cartState: {
    lines: cartOf("p-sym-royal-01"),
    clear: vi.fn(),
    cardMessage: "",
  },
  uiState: { closeDrawer: vi.fn() },
  });
});

vi.mock("next-intl", () => ({ useTranslations: () => (k: string) => k, useLocale: () => "en" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/cart-store", () => ({ useCartStore: (sel: (s: typeof cartState) => unknown) => sel(cartState) }));
vi.mock("@/lib/ui-store", () => ({ useUIStore: (sel: (s: typeof uiState) => unknown) => sel(uiState) }));
vi.mock("@/lib/stripe-client", () => ({ getStripeClient: () => Promise.resolve(null) }));
vi.mock("@stripe/react-stripe-js", async () => {
  const React = await import("react");
  return {
    Elements: ({ children }: { children: React.ReactNode }) => React.createElement(React.Fragment, null, children),
    PaymentElement: () => React.createElement("div", { "data-testid": "payment-element" }),
    useStripe: () => ({ confirmPayment: vi.fn() }),
    useElements: () => ({}),
  };
});
vi.mock("framer-motion", async () => {
  const React = await import("react");
  const tags = new Map<string | symbol, React.ComponentType<{ children?: React.ReactNode }>>();
  return {
    AnimatePresence: ({ children }: { children: React.ReactNode }) => React.createElement(React.Fragment, null, children),
    useReducedMotion: () => true,
    motion: new Proxy({} as Record<string | symbol, unknown>, {
      get: (_target, tag) => {
        if (!tags.has(tag)) {
          tags.set(tag, ({ children }: { children?: React.ReactNode }) => React.createElement("div", null, children));
        }
        return tags.get(tag);
      },
    }),
  };
});

const HOME = {
  name: "Roslyn Heights Funeral Home",
  phone: "5165550300",
  address: { street1: "75 Mineola Ave", city: "Roslyn Heights", state: "NY", zip: "11577", country: "US" },
};

const answer = (body: unknown, ok = true) => ({ ok, json: async () => body }) as Response;
/** The referral lookup, held until the test lets it answer. */
let arrive: (res: Response) => void;
let fail: (e: Error) => void;
const fetchMock = vi.fn();

beforeEach(() => {
  cartState.lines = cartOf("p-sym-royal-01");
  const referral = new Promise<Response>((resolve, reject) => { arrive = resolve; fail = reject; });
  fetchMock.mockReset();
  fetchMock.mockImplementation((url: string) =>
    url === "/api/referral" ? referral : Promise.resolve(answer({ clientSecret: "cs_1", orderId: "do_1" })),
  );
  vi.stubGlobal("fetch", fetchMock);
  try { sessionStorage.clear(); } catch { /* jsdom without storage */ }
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function field(id: string): HTMLInputElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`no field #${id} in the document`);
  return el as HTMLInputElement;
}

async function reachDeliveryStep(user: ReturnType<typeof userEvent.setup>) {
  await user.type(field("ck-name"), "Robyn Buyer");
  await user.type(field("ck-email"), "buyer@example.com");
  await user.type(field("ck-phone"), "5165551234");
  await user.click(screen.getByRole("button", { name: "continue" }));
  await screen.findByText("fulfillment_pickup");
}

/** Lets the lookup answer and its state settle. */
async function referralAnswers(home: unknown = HOME) {
  const { act } = await import("@testing-library/react");
  await act(async () => { arrive(answer({ home })); });
}

async function sentForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(field("ck-rname"), "John Smith");
  fireEvent.change(field("ck-date"), { target: { value: "2099-01-01" } });
  await user.click(screen.getByRole("button", { name: "continue" }));
  await screen.findByTestId("payment-element");
  const call = fetchMock.mock.calls.find(([u]) => u === "/api/checkout/intent")!;
  return JSON.parse((call[1] as { body: string }).body);
}

describe("CheckoutShell for a referred shopper", () => {
  it("precarga lugar, dirección y teléfono, y pide «En memoria de»", async () => {
    const user = userEvent.setup();
    render(<CheckoutShell locale="en" />);
    await referralAnswers();
    await reachDeliveryStep(user);

    expect(field("ck-place").value).toBe(HOME.name);
    expect(field("ck-street1").value).toBe("75 Mineola Ave");
    expect(field("ck-city").value).toBe("Roslyn Heights");
    expect(field("ck-zip").value).toBe("11577");
    expect(field("ck-rphone").value).toBe(HOME.phone);
    expect(screen.getByText("in_memory_of")).toBeInTheDocument();
    expect(screen.queryByText("recipient_name")).toBeNull();
    expect(screen.queryByText("—")).toBeNull();

    const body = await sentForm(user);
    expect(body.form.delivery.address).toMatchObject({ placeName: HOME.name, zip: "11577" });
    expect(body).not.toHaveProperty("referralHomeId");
  });

  it.each([
    ["ck-street1", "1 Own St"],
    ["ck-rphone", "5165559999"],
  ])("no pisa nada si ya se escribió %s", async (id, typed) => {
    const user = userEvent.setup();
    render(<CheckoutShell locale="en" />);
    await reachDeliveryStep(user);
    await user.type(field(id), typed);
    await referralAnswers();

    expect(field(id).value).toBe(typed);
    expect(field("ck-city").value).toBe("");
    expect(field("ck-place").value).toBe("");
    expect(screen.getByText("recipient_name")).toBeInTheDocument();
    expect(screen.queryByText("in_memory_of")).toBeNull();
    expect(screen.getByRole("button", { name: "deliver_to_home" })).toBeInTheDocument();
  });

  it("si ya eligió recoger, no lo devuelve a entrega", async () => {
    const user = userEvent.setup();
    render(<CheckoutShell locale="en" />);
    await reachDeliveryStep(user);
    await user.click(screen.getByText("fulfillment_pickup"));
    await referralAnswers();

    expect(document.getElementById("ck-street1")).toBeNull();
    await user.click(screen.getByText("fulfillment_delivery"));
    expect(field("ck-street1").value).toBe("");
  });

  it("otro número de casa quita todo lo que puso la precarga y vuelve el destinatario normal", async () => {
    const user = userEvent.setup();
    render(<CheckoutShell locale="en" />);
    await referralAnswers({ ...HOME, address: { ...HOME.address, street2: "Suite 2" } });
    await reachDeliveryStep(user);
    expect(field("ck-street2").value).toBe("Suite 2");
    await user.type(field("ck-rname"), "Rosa Alvarez");
    await user.clear(field("ck-street1"));
    await user.type(field("ck-street1"), "9 Party Ln");

    for (const id of ["ck-place", "ck-rphone", "ck-street2", "ck-city", "ck-zip", "ck-rname"]) {
      expect(field(id).value, id).toBe("");
    }
    expect(screen.getByText("recipient_name")).toBeInTheDocument();
    expect(screen.queryByText("in_memory_of")).toBeNull();

    await user.type(field("ck-rphone"), "5165557777");
    await user.type(field("ck-city"), "Mineola");
    await user.type(field("ck-zip"), "11501");
    const body = await sentForm(user);
    expect(body.form.delivery.recipient).toEqual({ name: "John Smith", phone: "5165557777" });
    expect(body.form.delivery.address).toMatchObject({ street1: "9 Party Ln", city: "Mineola", zip: "11501" });
    expect(body.form.delivery.address.placeName || undefined).toBeUndefined();
  });

  it("otro número de casa no borra lo que escribió el comprador", async () => {
    const user = userEvent.setup();
    render(<CheckoutShell locale="en" />);
    await referralAnswers();
    await reachDeliveryStep(user);
    for (const [id, typed] of [["ck-place", "St. Mary Chapel"], ["ck-rphone", "5165559999"], ["ck-city", "Mineola"], ["ck-zip", "11501"]]) {
      await user.clear(field(id));
      await user.type(field(id), typed);
    }
    await user.clear(field("ck-street1"));
    await user.type(field("ck-street1"), "9 Party Ln");

    expect(field("ck-place").value).toBe("St. Mary Chapel");
    expect(field("ck-rphone").value).toBe("5165559999");
    expect(field("ck-city").value).toBe("Mineola");
    expect(field("ck-zip").value).toBe("11501");
  });

  it("otro ZIP completo es otra dirección; a medio escribir todavía no", async () => {
    const user = userEvent.setup();
    render(<CheckoutShell locale="en" />);
    await referralAnswers();
    await reachDeliveryStep(user);
    await user.type(field("ck-rname"), "Rosa Alvarez");
    await user.type(field("ck-zip"), "{Backspace}");
    expect(screen.getByText("in_memory_of")).toBeInTheDocument();
    await user.type(field("ck-zip"), "9");
    expect(screen.getByText("recipient_name")).toBeInTheDocument();
    expect(field("ck-rname").value).toBe("");
    await user.type(field("ck-zip"), "{Backspace}7");
    expect(field("ck-rname").value).toBe("Rosa Alvarez");
  });

  it("recoger pregunta por quien recoge, y ningún nombre pasa de un sentido al otro", async () => {
    const user = userEvent.setup();
    render(<CheckoutShell locale="en" />);
    await referralAnswers();
    await reachDeliveryStep(user);
    await user.type(field("ck-rname"), "Rosa Alvarez");
    await user.click(screen.getByText("fulfillment_pickup"));
    expect(screen.getByText("recipient_name")).toBeInTheDocument();
    expect(field("ck-rname").value).toBe("");
    expect(screen.queryByRole("button", { name: "deliver_to_home" })).toBeNull();
    await user.type(field("ck-rname"), "Robyn Buyer");
    await user.click(screen.getByText("fulfillment_delivery"));
    expect(screen.getByText("in_memory_of")).toBeInTheDocument();
    expect(field("ck-rname").value).toBe("Rosa Alvarez");

    await user.click(screen.getByText("fulfillment_pickup"));
    expect(field("ck-rname").value).toBe("Robyn Buyer");
    await user.type(field("ck-rphone"), "5165551234");
    await user.clear(field("ck-rname"));
    const body = await sentForm(user);
    expect(body.form.delivery.method).toBe("pickup");
    expect(body.form.delivery.recipient).toEqual({ name: "John Smith", phone: "5165551234" });
  });

  it("un nombre ya escrito como destinatario no se convierte en «En memoria de»", async () => {
    const user = userEvent.setup();
    render(<CheckoutShell locale="en" />);
    await reachDeliveryStep(user);
    await user.type(field("ck-rname"), "Maria Lopez");
    await referralAnswers();

    expect(field("ck-rname").value).toBe("Maria Lopez");
    expect(screen.getByText("recipient_name")).toBeInTheDocument();
    expect(field("ck-street1").value).toBe("");
    expect(screen.getByRole("button", { name: "deliver_to_home" })).toBeInTheDocument();
  });

  describe("con un pedido que no es de condolencias", () => {
    beforeEach(() => { cartState.lines = cartOf("p-arr-m01"); });

    it("no precarga nada y deja las etiquetas de siempre", async () => {
      const user = userEvent.setup();
      render(<CheckoutShell locale="en" />);
      await referralAnswers();
      await reachDeliveryStep(user);
      for (const id of ["ck-street1", "ck-city", "ck-zip", "ck-rphone"]) expect(field(id).value, id).toBe("");
      expect(document.getElementById("ck-place")).toBeNull();
      expect(screen.getByText("recipient_name")).toBeInTheDocument();
      expect(screen.queryByText("in_memory_of")).toBeNull();
    });

    it("el botón llena lo mismo, y el nombre ya escrito no se vuelve el del difunto", async () => {
      const user = userEvent.setup();
      render(<CheckoutShell locale="en" />);
      await referralAnswers();
      await reachDeliveryStep(user);
      await user.type(field("ck-rname"), "Maria Lopez");
      await user.click(screen.getByRole("button", { name: "deliver_to_home" }));

      expect(field("ck-place").value).toBe(HOME.name);
      expect(field("ck-street1").value).toBe("75 Mineola Ave");
      expect(field("ck-city").value).toBe("Roslyn Heights");
      expect(field("ck-zip").value).toBe("11577");
      expect(field("ck-rphone").value).toBe(HOME.phone);
      expect(screen.getByText("in_memory_of")).toBeInTheDocument();
      expect(field("ck-rname").value).toBe("");
      expect(screen.queryByRole("button", { name: "deliver_to_home" })).toBeNull();
      const body = await sentForm(user);
      expect(body.form.delivery.recipient.name).toBe("John Smith");
    });

    it("el botón no pisa el teléfono que ya se escribió", async () => {
      const user = userEvent.setup();
      render(<CheckoutShell locale="en" />);
      await referralAnswers();
      await reachDeliveryStep(user);
      await user.type(field("ck-rphone"), "5165559999");
      await user.click(screen.getByRole("button", { name: "deliver_to_home" }));
      expect(field("ck-rphone").value).toBe("5165559999");
    });
  });

  it("un lugar escrito por el comprador se queda al corregir la calle", async () => {
    const user = userEvent.setup();
    render(<CheckoutShell locale="en" />);
    await referralAnswers();
    await reachDeliveryStep(user);
    await user.clear(field("ck-place"));
    await user.type(field("ck-place"), "St. Mary Chapel");
    await user.type(field("ck-street1"), " North");

    expect(field("ck-place").value).toBe("St. Mary Chapel");
  });

  it("corregir una letra de la calle no borra el lugar", async () => {
    const user = userEvent.setup();
    render(<CheckoutShell locale="en" />);
    await referralAnswers();
    await reachDeliveryStep(user);
    await user.type(field("ck-street1"), "{Backspace}{Backspace}{Backspace}Avenue");

    expect(field("ck-street1").value).toBe("75 Mineola Avenue");
    expect(field("ck-place").value).toBe(HOME.name);
  });

  it("al pasar a recoger se quita el teléfono de la funeraria, y al volver regresa", async () => {
    const user = userEvent.setup();
    render(<CheckoutShell locale="en" />);
    await referralAnswers();
    await reachDeliveryStep(user);
    await user.click(screen.getByText("fulfillment_pickup"));
    expect(field("ck-rphone").value).toBe("");
    await user.click(screen.getByText("fulfillment_delivery"));
    expect(field("ck-rphone").value).toBe(HOME.phone);
  });

  it("al pasar a recoger respeta un teléfono cambiado por el comprador", async () => {
    const user = userEvent.setup();
    render(<CheckoutShell locale="en" />);
    await referralAnswers();
    await reachDeliveryStep(user);
    await user.clear(field("ck-rphone"));
    await user.type(field("ck-rphone"), "5165559999");
    await user.click(screen.getByText("fulfillment_pickup"));
    expect(field("ck-rphone").value).toBe("5165559999");
  });

  it("la precarga quita los errores ya mostrados en lo que llena", async () => {
    const user = userEvent.setup();
    render(<CheckoutShell locale="en" />);
    await reachDeliveryStep(user);
    await user.click(screen.getByRole("button", { name: "continue" }));
    expect(await screen.findByText("errors.street_required")).toBeInTheDocument();
    await referralAnswers();

    for (const error of ["street_required", "city_required", "zip_invalid", "phone_too_short"]) {
      expect(screen.queryByText(`errors.${error}`)).toBeNull();
    }
  });

  it("un lugar demasiado largo se avisa y no avanza", async () => {
    const user = userEvent.setup();
    render(<CheckoutShell locale="en" />);
    await referralAnswers();
    await reachDeliveryStep(user);
    fireEvent.change(field("ck-place"), { target: { value: "x".repeat(81) } });
    await user.type(field("ck-rname"), "John Smith");
    await user.click(screen.getByRole("button", { name: "continue" }));

    expect(await screen.findByText("errors.place_name_too_long")).toBeInTheDocument();
    expect(fetchMock.mock.calls.filter(([u]) => u === "/api/checkout/intent")).toHaveLength(0);
  });

  it("sin funeraria o si la consulta falla, la compra queda como hoy", async () => {
    const user = userEvent.setup();
    render(<CheckoutShell locale="en" />);
    const { act } = await import("@testing-library/react");
    await act(async () => { fail(new Error("offline")); });
    await reachDeliveryStep(user);

    await waitFor(() => expect(screen.getByText("recipient_name")).toBeInTheDocument());
    expect(document.getElementById("ck-place")).toBeNull();
    expect(field("ck-street1").value).toBe("");
    expect(screen.queryByRole("button", { name: "deliver_to_home" })).toBeNull();
  });
});
