import { describe, it, expect } from "vitest";
import { ADMIN_SECTIONS, currentSection } from "@/components/admin/dashboard/admin-sections";

const ids = (place: "tab" | "more") => ADMIN_SECTIONS.filter((s) => s.place === place).map((s) => s.id);

describe("admin sections", () => {
  it("keeps seven sections in sight and the rest under «Más», in order", () => {
    expect(ids("tab")).toEqual(["bandeja", "loyalty", "runSheet", "ledger", "messages", "customers", "metrics"]);
    expect(ids("more")).toEqual([
      "cashClose", "accounts", "funeralHomes", "giftCards", "promos", "occasions", "pipeline", "events", "campaigns",
    ]);
  });

  it.each([
    ["/es/admin/dashboard", "bandeja"],
    ["/en/admin/dashboard/", "bandeja"],
    ["/en/admin/dashboard/ledger", "ledger"],
    ["/es/admin/dashboard/run-sheet", "runSheet"],
    ["/es/admin/dashboard/cierre", "cashClose"],
    ["/es/admin/customers/c1", "customers"],
    ["/es/admin/funeral-homes/fh_1", "funeralHomes"],
    ["/es/admin/events/materials", "events"],
    ["/es/admin/settings", "settings"],
    ["/es/admin/products", "settings"],
    ["/es/admin/otra", null],
  ])("%s → %s", (pathname, id) => {
    expect(currentSection(pathname)).toBe(id);
  });
});
