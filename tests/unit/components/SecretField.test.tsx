import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SecretField, { type SecretFieldLabels } from "@/components/admin/settings/SecretField";

const labels: SecretFieldLabels = {
  current: "Configurado:", notSet: "Sin configurar", unknown: "No se pudo leer", save: "Guardar", saving: "Guardando",
  delete: "Quitar", show: "Mostrar Auth Token", hide: "Ocultar Auth Token", confirmDelete: "¿Quitar Auth Token?",
};
const onSave = vi.fn(); const onDelete = vi.fn();
beforeEach(() => { onSave.mockReset().mockResolvedValue({ ok: true, saved: true, text: "Guardado" }); onDelete.mockReset().mockResolvedValue({ ok: true, saved: true, text: "Quitado" }); });
afterEach(() => vi.restoreAllMocks());

const view = (props: Partial<React.ComponentProps<typeof SecretField>> = {}) =>
  render(<SecretField label="Auth Token" placeholder="token" currentMasked="...6789" labels={labels} onSave={onSave} onDelete={onDelete} {...props} />);

it("removing a credential asks first", async () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  view();
  await userEvent.click(screen.getByRole("button", { name: "Quitar Auth Token" }));
  expect(confirm).toHaveBeenCalledWith("¿Quitar Auth Token?");
  expect(onDelete).not.toHaveBeenCalled();
  confirm.mockReturnValue(true);
  await userEvent.click(screen.getByRole("button", { name: "Quitar Auth Token" }));
  expect(onDelete).toHaveBeenCalledOnce();
  expect(await screen.findByRole("status")).toHaveTextContent("Quitado");
});

it("the box is named after its credential, and what is typed can be shown", async () => {
  view();
  expect(screen.getByLabelText("Auth Token")).toHaveAttribute("type", "password");
  await userEvent.click(screen.getByRole("button", { name: "Mostrar Auth Token" }));
  expect(screen.getByLabelText("Auth Token")).toHaveAttribute("type", "text");
  expect(screen.getByRole("button", { name: "Ocultar Auth Token" })).toBeInTheDocument();
});

it("a value that could not be read is not «not set»", () => {
  view({ currentMasked: undefined, failed: true });
  expect(screen.queryByText("Sin configurar")).toBeNull();
  expect(screen.getByText("No se pudo leer")).toBeInTheDocument();
});

it("keeps what was pasted when it was not saved, and says why until the next try", async () => {
  onSave.mockResolvedValue({ ok: false, saved: false, text: "No se pudo guardar" });
  view();
  await userEvent.type(screen.getByLabelText("Auth Token"), "abcdefghijkl");
  await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo guardar");
  expect(screen.getByLabelText("Auth Token")).toHaveValue("abcdefghijkl");
});

it("two quick presses save once", async () => {
  let release = () => {};
  onSave.mockImplementation(() => new Promise((r) => { release = () => r({ ok: true, saved: true, text: "Guardado" }); }));
  view();
  await userEvent.type(screen.getByLabelText("Auth Token"), "abcdefghijkl");
  await userEvent.dblClick(screen.getByRole("button", { name: "Guardar" }));
  expect(onSave).toHaveBeenCalledOnce();
  release();
  expect(await screen.findByRole("status")).toHaveTextContent("Guardado");
  expect(screen.getByLabelText("Auth Token")).toHaveValue("");
});
