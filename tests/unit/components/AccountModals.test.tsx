import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import EntryModal from "@/components/admin/accounts/EntryModal";
import NewAccountModal from "@/components/admin/accounts/NewAccountModal";
import PaymentModal from "@/components/admin/accounts/PaymentModal";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const onDone = vi.fn(), onClose = vi.fn();
let reply: () => Promise<Response>;
const fetchMock = vi.fn(() => reply());
beforeEach(() => {
  reply = async () => new Response("{}");
  [fetchMock, onDone, onClose, push].forEach((f) => f.mockClear());
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const wrap = (ui: React.ReactNode) =>
  render(<NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>{ui}</NextIntlClientProvider>);
const body = () => JSON.parse(String((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body));
const amount = () => screen.getByLabelText("Monto") as HTMLInputElement;
/** What Enter does: the button sits in the footer, tied by `form`, which user-event doesn't follow. */
const submit = () => fireEvent.submit(amount().form!);

describe("PaymentModal", () => {
  const open = () => wrap(<PaymentModal accountId="ha_1" onClose={onClose} onDone={onDone} />);

  it("opens ready to type the amount", () => { open(); expect(amount()).toHaveFocus(); });

  it("Enter twice records one payment", async () => {
    reply = () => new Promise(() => {});
    open();
    await userEvent.type(amount(), "50");
    submit(); submit();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([["12,50", 1250], ["1,250", 125000], ["1,250.50", 125050], ["$60", 6000]])("reads %s", async (typed, cents) => {
    open();
    await userEvent.type(amount(), typed);
    submit();
    expect(body()).toEqual({ amountCents: cents, method: "zelle" });
    await vi.waitFor(() => expect(onDone).toHaveBeenCalledOnce());
  });

  it.each(["1.2.3", "0", "abc"])("«%s» can't be recorded", async (typed) => {
    open();
    await userEvent.type(amount(), typed);
    submit();
    expect(screen.getByRole("button", { name: "Registrar pago" })).toBeDisabled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("the button says how much is about to be recorded", async () => {
    open();
    await userEvent.type(amount(), "12,50");
    expect(screen.getByRole("button", { name: "Registrar $12.50" })).toBeEnabled();
  });

  it("under way, it can't be closed half done", async () => {
    reply = () => new Promise(() => {});
    open();
    await userEvent.type(amount(), "50");
    submit();
    await userEvent.keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("Enter held down doesn't try again before the warning can be read", () => {
    open();
    expect(fireEvent.keyDown(amount(), { key: "Enter", repeat: true })).toBe(false);
    expect(fireEvent.keyDown(amount(), { key: "Enter" })).toBe(true);
  });

  it("without an answer, warns before paying twice", async () => {
    reply = async () => { throw new Error("offline"); };
    open();
    await userEvent.type(amount(), "50");
    submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("Revisa los movimientos antes de repetirlo");
    expect(amount()).toHaveValue("50");
    expect(onDone).not.toHaveBeenCalled();
  });
});

it("a credit reads amounts the same way", async () => {
  wrap(<EntryModal accountId="ha_1" onClose={onClose} onDone={onDone} />);
  await userEvent.type(amount(), "12,50");
  expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled(); // the note is still missing
  await userEvent.type(screen.getByLabelText("Nota"), "flores marchitas");
  await userEvent.dblClick(screen.getByRole("button", { name: "Guardar" }));
  expect(body()).toEqual({ kind: "credit", amountCents: 1250, note: "flores marchitas" });
});

it("without a connection, creating an account says so and keeps what was typed", async () => {
  reply = async () => { throw new Error("offline"); };
  wrap(<NewAccountModal locale="es" onClose={onClose} />);
  await userEvent.type(screen.getByLabelText("Nombre comercial"), "Hotel Willis");
  await userEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));
  expect(await screen.findByRole("alert")).toBeInTheDocument();
  expect(screen.getByLabelText("Nombre comercial")).toHaveValue("Hotel Willis");
  expect(push).not.toHaveBeenCalled();
});

it("Enter again while the new account opens doesn't create another", async () => {
  reply = async () => new Response(JSON.stringify({ account: { id: "ha_9" } }));
  wrap(<NewAccountModal locale="es" onClose={onClose} />);
  const name = screen.getByLabelText("Nombre comercial") as HTMLInputElement;
  await userEvent.type(name, "Hotel Willis");
  fireEvent.submit(name.form!);
  await vi.waitFor(() => expect(push).toHaveBeenCalledOnce());
  await new Promise((r) => setTimeout(r, 20));
  fireEvent.submit(name.form!);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
