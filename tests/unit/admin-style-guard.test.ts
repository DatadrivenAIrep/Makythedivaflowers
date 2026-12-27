import { readFileSync } from "node:fs";
import { it, expect } from "vitest";

/** Tailwind's factory palette. The panel has its own tones (`--admin-*` in styles/tokens.css). */
const FACTORY =
  /\b(?:bg|text|border|ring|from|to|divide|fill|stroke|outline)(?:-[lrtbxy])?-(?:red|rose|pink|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|stone|slate|gray|zinc)-\d{2,3}\b/g;

/** Files already redesigned; grows with each delivery. */
const REDESIGNED = ["components/admin/dashboard/AdminButton.tsx"];

it.each(REDESIGNED)("%s uses no factory colors", (file) => {
  expect(readFileSync(file, "utf8").match(FACTORY) ?? []).toEqual([]);
});
