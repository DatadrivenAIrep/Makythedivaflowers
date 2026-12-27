/** One row of a list to pick from: past addresses, saved funeral homes. */
export const optionRow = (selected: boolean) =>
  `flex min-h-11 w-full items-center gap-3 rounded-xl border bg-white px-3 py-2 text-left transition-colors ${
    selected ? "border-ink shadow-sm" : "border-ink/15 hover:border-ink"
  }`;
