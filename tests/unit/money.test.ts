import { it, expect } from "vitest";
import { money } from "@/components/admin/ui/money";

// -0: the refunds line negates its amount, zero included.
it.each([[0, "$0.00"], [-0, "$0.00"], [-500, "-$5.00"], [119315, "$1,193.15"]])("%d reads %s", (cents, text) => {
  expect(money(cents)).toBe(text);
});
