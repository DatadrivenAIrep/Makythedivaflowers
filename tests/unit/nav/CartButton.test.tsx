import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import es from "@/messages/es.json";
import { CartButton } from "@/components/nav/CartButton";
import { useCartStore } from "@/lib/cart-store";

function show(compact?: boolean) {
  render(
    <NextIntlClientProvider locale="es" messages={es}>
      <CartButton locale="es" compact={compact} />
    </NextIntlClientProvider>,
  );
  return screen.getByText(es.nav.cart);
}

const add = (qty: number) =>
  useCartStore.getState().add({ kind: "catalog", productId: "p", variantId: "v", qty, addOnIds: [] });

describe("CartButton on narrow phones", () => {
  beforeEach(() => useCartStore.getState().clear());
  afterEach(cleanup);

  it("keeps the word outside the header", () => {
    add(3);
    expect(show().className).not.toContain("hidden");
  });

  it("drops the word only on the narrowest phones while the cart is empty", () => {
    expect(show(true).className).toContain("max-[359px]:hidden");
  });

  it("lets the count replace the word on narrow phones, and still says it aloud", () => {
    add(3);
    expect(show(true).className).toContain("max-[399px]:hidden");
    expect(screen.getByRole("button", { name: `${es.nav.cart} (3)` })).toBeInTheDocument();
  });
});
