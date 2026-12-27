import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import es from "@/messages/es.json";
import en from "@/messages/en.json";
import CartLines from "@/components/admin/intake/CartLines";
import type { CartLine } from "@/types/order";
import { PRODUCTS } from "@/data/products";

const wrap = (ui: React.ReactNode, locale: "es" | "en" = "es") =>
  render(<NextIntlClientProvider locale={locale} messages={locale === "es" ? es : en}>{ui}</NextIntlClientProvider>);

describe("CartLines", () => {
  it("renders a custom line with its total and removes it", () => {
    const lines: CartLine[] = [{ kind: "custom", title: "Arreglo", priceCents: 10000, qty: 2 }];
    const onChange = vi.fn();
    wrap(<CartLines lines={lines} onChangeLines={onChange} />);
    expect(screen.getByText("Arreglo")).toBeInTheDocument();
    expect(screen.getByText("$200.00")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Quitar Arreglo" }));
    expect(onChange).toHaveBeenCalledWith([]);
  });

  it("shows which size a multi-size catalog line was added at", () => {
    const lines: CartLine[] = [
      { kind: "catalog", productId: "p-bou-b3-15", variantId: "grand", addOnIds: [], qty: 1 },
    ];
    wrap(<CartLines lines={lines} onChangeLines={() => {}} />);
    expect(screen.getByText(/El Ramo de Talita/)).toBeInTheDocument();
    expect(screen.getByText(/Grande/)).toBeInTheDocument();
    const cents = PRODUCTS.find((p) => p.id === "p-bou-b3-15")!
      .variants.find((v) => v.id === "grand")!.priceCents;
    expect(screen.getByText(`$${(cents / 100).toFixed(2)}`)).toBeInTheDocument();
  });

  it("shows an empty state with no lines", () => {
    wrap(<CartLines lines={[]} onChangeLines={() => {}} />);
    expect(screen.getByText(/Sin productos/)).toBeInTheDocument();
  });

  it("each line is removed by name", () => {
    const line = (title: string): CartLine => ({ kind: "custom", title, priceCents: 5000, qty: 1 });
    const onChange = vi.fn();
    wrap(<CartLines lines={[line("Arreglo"), line("Corona")]} onChangeLines={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Quitar Corona" }));
    expect(onChange).toHaveBeenCalledWith([line("Arreglo")]);
  });

  it("the empty text follows the panel's language", () => {
    wrap(<CartLines lines={[]} onChangeLines={() => {}} />, "en");
    expect(screen.getByText("No products yet")).toBeInTheDocument();
  });
});
