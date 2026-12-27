import { it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ChipEditor from "@/components/admin/ui/ChipEditor";

function renderChips(ok = true) {
  const onAdd = vi.fn(async () => ok), onRemove = vi.fn(async () => ok);
  render(<ChipEditor label="Etiquetas" items={["boda", "vecina"]} addLabel="Añadir" placeholder="nueva" removeLabel={(i) => `Quitar ${i}`} onAdd={onAdd} onRemove={onRemove} />);
  const box = screen.getByRole("textbox", { name: "Etiquetas" });
  return { onAdd, onRemove, box };
}
const add = (box: HTMLElement, value: string) => { fireEvent.change(box, { target: { value } }); fireEvent.submit(box); };

it("each chip is removed by name", () => {
  const { onRemove } = renderChips();
  fireEvent.click(screen.getByRole("button", { name: "Quitar vecina" }));
  expect(onRemove).toHaveBeenCalledWith("vecina");
});

it("spaces alone add nothing", () => {
  const { onAdd, box } = renderChips();
  add(box, "   ");
  expect(onAdd).not.toHaveBeenCalled();
});

it.each([[true, ""], [false, "novia"]])("saved=%s leaves «%s» in the field", async (ok, left) => {
  const { onAdd, box } = renderChips(ok);
  add(box, "novia");
  await waitFor(() => expect(onAdd).toHaveBeenCalledWith("novia"));
  await waitFor(() => expect(box).toBeEnabled());
  expect(box).toHaveValue(left);
});
