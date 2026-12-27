import { it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Switch from "@/components/admin/ui/Switch";

const props = { label: "WELCOME10", onText: "Activo", offText: "Apagado" };

it("says its state in words and asks for the other one", async () => {
  const onChange = vi.fn();
  const { rerender } = render(<Switch {...props} checked onChange={onChange} />);
  expect(screen.getByText("Activo")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("switch", { name: "WELCOME10" }));
  expect(onChange).toHaveBeenCalledWith(false);
  expect(screen.getByRole("switch")).toBeChecked(); // only what it is told
  rerender(<Switch {...props} checked={false} onChange={onChange} />);
  expect(screen.getByText("Apagado")).toBeInTheDocument();
});

it("while it saves it does not answer, but keeps the focus", async () => {
  const onChange = vi.fn();
  render(<Switch {...props} checked busy onChange={onChange} />);
  await userEvent.click(screen.getByRole("switch"));
  expect(onChange).not.toHaveBeenCalled();
  expect(screen.getByRole("switch")).toHaveFocus();
});
