import { it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import FilterMenu from "@/components/admin/ui/FilterMenu";

const props = {
  label: "Pago",
  options: [{ id: "pending", label: "Pendiente" }, { id: "paid", label: "Pagado" }, { id: "refunded", label: "Reembolsado" }],
  onChange: vi.fn(),
  clearLabel: "Quitar Pago",
};
beforeEach(() => props.onChange.mockClear());

it.each([[undefined, "Pago"], [["paid"], "Pago: Pagado"], [["paid", "pending"], "Pago: 2"]])("%j is named %s", (selected, name) => {
  render(<FilterMenu {...props} selected={selected} />);
  expect(screen.getByRole("button", { name }).getAttribute("aria-expanded")).toBe("false");
});

it("applies on each tick, stays open, and drops to undefined when empty", () => {
  render(<FilterMenu {...props} selected={["paid"]} />);
  fireEvent.click(screen.getByRole("button", { name: "Pago: Pagado" }));
  expect(screen.getByRole("checkbox", { name: "Pagado" })).toBeChecked();
  fireEvent.click(screen.getByRole("checkbox", { name: "Pendiente" }));
  expect(props.onChange).toHaveBeenLastCalledWith(["paid", "pending"]);
  fireEvent.click(screen.getByRole("checkbox", { name: "Pagado" }));
  expect(props.onChange).toHaveBeenLastCalledWith(undefined);
  expect(screen.getByRole("group", { name: "Pago" })).toBeInTheDocument();
});

it("Escape closes it and gives the focus back; a press outside closes it", () => {
  render(<FilterMenu {...props} selected={undefined} />);
  const button = screen.getByRole("button", { name: "Pago" });
  fireEvent.click(button);
  expect(screen.getAllByRole("checkbox")).toHaveLength(3);
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("checkbox")).toBeNull();
  expect(button).toHaveFocus();
  fireEvent.click(button);
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole("checkbox")).toBeNull();
});
