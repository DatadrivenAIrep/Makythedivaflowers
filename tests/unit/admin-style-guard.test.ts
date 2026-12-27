import { readFileSync, readdirSync } from "node:fs";
import { it, expect } from "vitest";

/** Tailwind's factory palette. The panel has its own tones (`--admin-*` in styles/tokens.css). */
const FACTORY =
  /\b(?:bg|text|border|ring|from|to|divide|fill|stroke|outline)(?:-[lrtbxy])?-(?:red|rose|pink|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|stone|slate|gray|zinc)-\d{2,3}\b/g;

/** The whole panel, except what is not a panel screen: the shop's TV and the printed event sheet. */
const PANEL = ["components/admin", "app/[locale]/admin"]
  .flatMap((dir) => readdirSync(dir, { recursive: true, encoding: "utf8" }).map((f) => `${dir}/${f}`))
  .filter((f) => /\.tsx?$/.test(f) && !/\/admin\/tv\/|\/\[id\]\/print\//.test(f));

it.each(PANEL)("%s uses no factory colors", (file) => {
  expect(readFileSync(file, "utf8").match(FACTORY) ?? []).toEqual([]);
});

it.each(PANEL)("%s doesn't use the public site's card corners", (file) => {
  expect(readFileSync(file, "utf8")).not.toMatch(/rounded-bento/);
});

/** Plain `bg-bone` is the page's own color: a card painted with it would vanish. */
const BONE = /(?<![:\w-])bg-bone(?![\w/-])/g;
const ALLOWED: Record<string, number> = {
  "components/admin/tv/TvBoard.tsx": 1, // the shop TV, not part of the panel
  "components/admin/dashboard/DashboardShell.tsx": 1, // the page itself
  "components/admin/intake/IntakeForm.tsx": 1, // the page itself
};

it("no card uses the page's color", () => {
  const files = readdirSync("components/admin", { recursive: true, encoding: "utf8" })
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => `components/admin/${f}`);
  const found = Object.fromEntries(
    files.map((f) => [f, (readFileSync(f, "utf8").match(BONE) ?? []).length] as const).filter(([, n]) => n > 0),
  );
  expect(found).toEqual(ALLOWED);
});
