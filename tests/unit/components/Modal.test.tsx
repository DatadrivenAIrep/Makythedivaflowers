import { useRef } from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Modal from "@/components/admin/ui/Modal";

const base = { title: "Registrar pago", closeLabel: "Cerrar" };

describe("Modal", () => {
  it("is a labelled dialog", () => {
    render(<Modal {...base} onClose={() => {}}><p>body</p></Modal>);
    expect(screen.getByRole("dialog", { name: "Registrar pago" })).toBeInTheDocument();
  });
  it("closes on Escape and on a press outside, not on one inside", async () => {
    const onClose = vi.fn();
    render(<Modal {...base} onClose={onClose}><p>body</p></Modal>);
    await userEvent.click(screen.getByText("body"));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    const outside = screen.getByRole("dialog").previousElementSibling as HTMLElement;
    fireEvent.pointerDown(outside);
    fireEvent.click(outside);
    expect(onClose).toHaveBeenCalledTimes(2);
  });
  function Pay() {
    const amount = useRef<HTMLInputElement>(null);
    return <Modal {...base} initialFocus={amount} onClose={() => {}}><input aria-label="inner" ref={amount} /></Modal>;
  }
  it.each([
    ["the window itself", <Modal key="a" {...base} onClose={() => {}}><input aria-label="inner" /></Modal>, () => screen.getByRole("dialog")],
    ["the field it is told", <Pay key="b" />, () => screen.getByLabelText("inner")],
  ])("focus goes to %s, and back to the opener after closing", (_name, ui, target) => {
    const opener = document.body.appendChild(document.createElement("button"));
    opener.focus();
    const { rerender } = render(ui);
    expect(target()).toHaveFocus();
    screen.getByLabelText("inner").focus();
    rerender(<></>);
    return vi.waitFor(() => { expect(opener).toHaveFocus(); opener.remove(); });
  });
});
