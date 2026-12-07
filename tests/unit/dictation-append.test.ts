import { describe, it, expect } from "vitest";
import { appendDictation } from "@/components/admin/intake/useDictation";

describe("appendDictation", () => {
  it("capitalizes the first phrase of an empty message", () => {
    expect(appendDictation("", " feliz cumpleaños mamá ", 500)).toBe("Feliz cumpleaños mamá");
  });

  it("joins a phrase to existing text with one space", () => {
    expect(appendDictation("Feliz cumpleaños", "con todo mi amor", 500)).toBe("Feliz cumpleaños con todo mi amor");
    expect(appendDictation("Feliz cumpleaños ", "con amor", 500)).toBe("Feliz cumpleaños con amor");
  });

  it("capitalizes after the end of a sentence", () => {
    expect(appendDictation("Te quiero.", "siempre tuyo", 500)).toBe("Te quiero. Siempre tuyo");
  });

  it("ignores empty phrases and never exceeds the limit", () => {
    expect(appendDictation("Hola", "   ", 500)).toBe("Hola");
    expect(appendDictation("Hola", "mundo entero", 8)).toBe("Hola mun");
  });
});
