// @vitest-environment node
import { it, expect, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";

vi.mock("next-intl/middleware", () => ({ default: () => () => NextResponse.next() }));

const { default: proxy, config } = await import("@/proxy");

const url = (path: string) => `https://shop.test${path}`;
const runs = (path: string) => unstable_doesMiddlewareMatch({ config, nextConfig: {}, url: url(path) });

it.each(["/f/roslyn", "/f/roslyn/qr", "/f/no-existe"])("%s no pasa por el middleware de idioma", (path) => {
  expect(runs(path)).toBe(false);
});

it.each(["/flower-delivery", "/en/flower-delivery", "/en/funeral-homes/roslyn"])("%s sí pasa", (path) => {
  expect(runs(path)).toBe(true);
});

it.each(["/f/admin", "/f/admin/pipeline"])("%s no abre el panel", async (path) => {
  expect(runs(path)).toBe(true);
  const res = await proxy(new NextRequest(url(path)));
  expect(new URL(res.headers.get("location")!).pathname).toBe("/en/admin/login");
});
