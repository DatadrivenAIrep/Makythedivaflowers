import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";
import Choices from "@/components/admin/ui/Choices";

const onChange = vi.fn();
beforeEach(() => onChange.mockReset());

describe("Choices", () => {
  it("a disabled option can't be chosen and says why", () => {
    render(<Choices label="Contacto" options={[{ id: "sms", label: "SMS" }, { id: "email", label: "Email", disabled: true, hint: "Falta email" }]} value="sms" onChange={onChange} />);
    const email = screen.getByRole("button", { name: "Email" });
    expect(email).toBeDisabled();
    expect(email).toHaveAttribute("title", "Falta email");
    fireEvent.click(email);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("as radio, exactly one is checked", () => {
    render(<Choices as="radio" label="Idioma" options={[{ id: "en", label: "English" }, { id: "es", label: "Español" }]} value="es" onChange={onChange} />);
    const radios = within(screen.getByRole("radiogroup", { name: "Idioma" })).getAllByRole("radio");
    expect(radios.map((r) => r.getAttribute("aria-checked"))).toEqual(["false", "true"]);
  });
});
