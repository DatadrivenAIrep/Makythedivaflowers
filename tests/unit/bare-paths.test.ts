import { describe, it, expect } from "vitest";
import { isBarePath, isShopTvPath, isUntrackedPath } from "@/lib/bare-paths";

describe("isBarePath", () => {
  it.each(["/en/admin", "/es/admin/tv", "/en/vitrina", "/en/partners", "/en/partners/x"])("is true for %s", (p) => {
    expect(isBarePath(p)).toBe(true);
  });
  it.each(["/en/shop", "/en/vitrinas-de-boda", "/en/partnership", "/en"])("is false for %s", (p) => {
    expect(isBarePath(p)).toBe(false);
  });
});

describe("isShopTvPath", () => {
  it("is true for the shop TV and its sub-paths", () => {
    expect(isShopTvPath("/en/vitrina")).toBe(true);
    expect(isShopTvPath("/es/vitrina/x")).toBe(true);
  });
  it("is false for admin and look-alikes", () => {
    expect(isShopTvPath("/en/admin")).toBe(false);
    expect(isShopTvPath("/en/vitrinas-de-boda")).toBe(false);
  });
});

describe("isUntrackedPath", () => {
  it.each(["/en/vitrina", "/en/partners", "/es/partners/x/orders"])("is true for %s", (p) => {
    expect(isUntrackedPath(p)).toBe(true);
  });
  it.each(["/en", "/en/admin", "/en/partnership", "/en/funeral-homes/x"])("is false for %s", (p) => {
    expect(isUntrackedPath(p)).toBe(false);
  });
});
