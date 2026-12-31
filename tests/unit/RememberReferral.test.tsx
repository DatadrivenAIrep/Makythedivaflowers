import { afterEach, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { RememberReferral } from "@/components/sympathy/RememberReferral";

afterEach(() => vi.unstubAllGlobals());

it("al abrirse manda una sola petición, sin caché, y no muestra nada", () => {
  const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetchMock);
  const { container, rerender } = render(<RememberReferral slug="roslyn" />);
  rerender(<RememberReferral slug="roslyn" />);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock).toHaveBeenCalledWith("/api/referral", expect.objectContaining({
    method: "POST", cache: "no-store", keepalive: true, body: JSON.stringify({ slug: "roslyn" }),
  }));
  expect(container).toBeEmptyDOMElement();
});

it("si falla, nadie se entera", async () => {
  const unhandled = vi.fn();
  process.on("unhandledRejection", unhandled);
  vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
  const { container } = render(<RememberReferral slug="roslyn" />);
  await new Promise((r) => setTimeout(r, 20));
  process.off("unhandledRejection", unhandled);
  expect(unhandled).not.toHaveBeenCalled();
  expect(container).toBeEmptyDOMElement();
});
