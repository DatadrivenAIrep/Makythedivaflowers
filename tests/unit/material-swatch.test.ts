import { describe, it, expect } from "vitest";
import { materialSwatch } from "@/lib/material-swatch";

const flower = (name: string, color: string | null = null) => materialSwatch({ kind: "flower", name, color });

describe("materialSwatch", () => {
  it("reads the colour in Spanish or English, with or without accents", () => {
    expect(flower("Hydrangea", "blanca")).toBe("#FFFFFF");
    expect(flower("Hydrangea", "White")).toBe("#FFFFFF");
    expect(flower("Rosa", "Borgoña")).toBe("#6B1B2E");
    expect(flower("Peonía", "hot pink")).toBe("#D0317B");
    expect(flower("Rosa", "rosa pálido")).toBe("#F1C9CC");
  });
  it("paints foliage green, and never takes the rose for its colour", () => {
    expect(flower("Eucalipto")).toBe("#8FA58C");
    expect(flower("Rosa")).toBeNull();
    expect(flower("Rosa", "color raro")).toBeNull();
  });
  it("reads a base's colour from its name", () => {
    expect(materialSwatch({ kind: "base", name: "Base dorada alta", color: null })).toBe("#C9A24B");
    expect(materialSwatch({ kind: "base", name: "Cilindro", color: null })).toBeNull();
    expect(materialSwatch({ kind: "base", name: "Base vino", color: null })).toBe("#6B1B2E");
  });
  it.each(["Base redonda", "Plataforma", "Corona", "Copa de vino", "Copa vino alta"])("sees no colour in «%s»", (name) => {
    expect(materialSwatch({ kind: "base", name, color: null })).toBeNull();
  });
});
