import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { useState } from "react";
import SidePanel from "@/components/admin/ui/SidePanel";
import Modal from "@/components/admin/ui/Modal";
import OrderDetailDrawer from "@/components/admin/dashboard/OrderDetailDrawer";

vi.mock("next-intl", () => ({ useTranslations: () => (k: string) => k, useLocale: () => "es" }));
vi.mock("@/lib/client/prepare-delivery-photo", () => ({
  prepareDeliveryPhoto: async () => ({ blob: new Blob(["x"], { type: "image/jpeg" }), width: 4, height: 3 }),
}));

const escape = () => fireEvent.keyDown(document, { key: "Escape" });
/** The frame starts listening for outside presses one tick after it opens. */
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

describe.each([["SidePanel", SidePanel], ["Modal", Modal]] as const)("%s", (_name, Frame) => {
  it("is a dialog named by its title, and takes the focus when it opens", () => {
    render(<Frame title="Entregar" closeLabel="Cerrar" onClose={() => {}}><button>Uno</button></Frame>);
    expect(screen.getByRole("dialog", { name: "Entregar" })).toContainElement(document.activeElement as HTMLElement);
  });

  it.each([
    ["Escape", escape],
    ["a press outside", () => fireEvent.pointerDown(document.body)],
    ["the X", () => fireEvent.click(screen.getByRole("button", { name: "Cerrar" }))],
  ])("closes once with %s, and not at all while something is under way", async (_how, dismiss) => {
    const onClose = vi.fn();
    const { rerender } = render(<Frame title="T" closeLabel="Cerrar" onClose={onClose} dismissible={false}>x</Frame>);
    await settle();
    dismiss();
    expect(onClose).not.toHaveBeenCalled();
    rerender(<Frame title="T" closeLabel="Cerrar" onClose={onClose}>x</Frame>);
    dismiss();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("gives the focus back to whatever opened it", async () => {
    function Page() {
      const [open, setOpen] = useState(false);
      return <>
        <button onClick={() => setOpen(true)}>Abrir</button>
        {open && <Frame title="T" closeLabel="Cerrar" onClose={() => setOpen(false)}>x</Frame>}
      </>;
    }
    render(<Page />);
    const opener = screen.getByRole("button", { name: "Abrir" });
    opener.focus();
    fireEvent.click(opener);
    escape();
    await waitFor(() => expect(opener).toHaveFocus());
  });
});

describe("the delivery sheet over the order detail", () => {
  const order = {
    id: "o1", source: "phone", locale: "es", lines: [],
    fulfillment: { method: "delivery", recipient: { name: "Maria Lopez", phone: "5165550100" },
      address: { street1: "1 A", city: "Albertson", state: "NY", zip: "11507", country: "US" },
      window: { date: "2026-05-30", slot: "midday" } },
    contact: { phone: "5165550100" },
    totals: { subtotalCents: 0, deliveryCents: 0, discountCents: 0, tipCents: 0, taxCents: 0, totalCents: 0 },
    status: "out-for-delivery", paymentStatus: "paid",
    createdAt: "2026-05-25T10:00:00Z", updatedAt: "2026-05-25T10:00:00Z",
  };
  let finishUpload: (r: Response) => void;

  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(global, "fetch").mockImplementation((input) => {
      if (String(input).endsWith("/delivery-photo")) return new Promise((resolve) => { finishUpload = resolve; });
      return Promise.resolve(Response.json({ order, customer: null, messages: [] }));
    });
  });
  afterEach(() => vi.restoreAllMocks());

  async function openSheet() {
    const onClose = vi.fn();
    render(<OrderDetailDrawer orderId="o1" onClose={onClose} onChanged={() => {}} />);
    fireEvent.click(await screen.findByRole("button", { name: "delivered" }));
    expect(screen.getByRole("dialog", { name: "title" })).toBeInTheDocument();
    return onClose;
  }

  it("Escape closes the sheet first, and only then the detail", async () => {
    const onClose = await openSheet();
    escape();
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "title" })).toBeNull());
    expect(onClose).not.toHaveBeenCalled();
    escape();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("nothing closes while the photo is going up", async () => {
    const onClose = await openSheet();
    fireEvent.change(screen.getByTestId("deliver-photo-input"), { target: { files: [new File(["x"], "p.jpg")] } });
    fireEvent.click(await screen.findByRole("button", { name: "confirm" }));
    await screen.findByText("uploading");
    escape();
    fireEvent.pointerDown(document.body);
    expect(screen.getByRole("dialog", { name: "title" })).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    await act(async () => { finishUpload(new Response("{}", { status: 500 })); });
  });
});
