import { describe, it, expect } from "vitest";
import { safePartnerNext } from "@/lib/partner-next";

describe("safePartnerNext", () => {
  it.each([
    "/en/partners/roslyn-heights", "/es/partners/roslyn-heights",
    "/en/partners/a1/orders", "/es/partners/a1/reports", "/en/partners/a1/link", "/es/partners/a1/new", "/es/partners/a1/messages",
  ])("acepta %s", (next) => {
    expect(safePartnerNext(next)).toBe(next);
  });

  it.each([
    null, undefined, "", "https://x.com", "//x.com", "/\\x.com", "/en/admin", "/en/partners", "/en/partners/",
    "/en/partners/../admin", "/en/partners/a%2f..%2fadmin", "/en/partners/a/admin", "/en/partners/a/new/x", "/en/partners/a/new?step=review", "/en/partners/a/orders/x",
    "/en/partners/a/", "/fr/partners/a", "/en/partners/a?x=1", "/en/partners/a#x", "/en/partners/a\n",
    " /en/partners/a", "/en/partners/a//x.com", "javascript:alert(1)",
  ])("rechaza %j", (next) => {
    expect(safePartnerNext(next)).toBeNull();
  });
});
