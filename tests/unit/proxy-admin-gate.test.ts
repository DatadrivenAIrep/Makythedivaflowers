// @vitest-environment node
import { describe, it, expect, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";

vi.mock("next-intl/middleware", () => ({ default: () => () => NextResponse.next() }));

const { default: proxy, config } = await import("@/proxy");

const url = (path: string) => `https://shop.test${path}`;

describe("the admin needs a session under ANY first segment", () => {
  it.each([
    "/admin",
    "/en/admin",
    "/es/admin/events",
    "/x.y/admin",
    "/x.y/admin/pipeline",
    "/x.y/admin/events/abc/print",
    "/x.y/admin/login",
    "/apix/admin/pipeline",
    "/c/admin/pipeline",
    "/s/admin/customers",
    "/i/admin/customers",
    "/fr/admin/pipeline",
    "/en/%61dmin/pipeline",
  ])("%s redirects to the login", async (path) => {
    expect(unstable_doesMiddlewareMatch({ config, nextConfig: {}, url: url(path) })).toBe(true);
    const res = await proxy(new NextRequest(url(path)));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).pathname).toMatch(/^\/(en|es)\/admin\/login$/);
  });

  it.each(["/en/admin/login", "/es/admin/login", "/en/shop", "/en/product/admin-roses"])(
    "%s stays public",
    async (path) => {
      const res = await proxy(new NextRequest(url(path)));
      expect(res.headers.get("location")).toBeNull();
    },
  );

  it("still skips files and short links", () => {
    for (const path of ["/logo.png", "/images/rose.webp", "/c/Ab3dE5fG", "/s/ZYqxtnDE"]) {
      expect(unstable_doesMiddlewareMatch({ config, nextConfig: {}, url: url(path) })).toBe(false);
    }
  });
});
