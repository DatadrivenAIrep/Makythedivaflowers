import { describe, it, expect } from "vitest";
import { parseWidget } from "@/components/tv-showcase/useGoogleWidget";

// The labels and nesting of the live widget, without its generated class names.
const card = (author: string, text: string, rating = "5.0") => `
  <div><div>
    <div><a aria-label="View on Google" href="#"></a><div>
      <a aria-label="Review by ${author}" href="#"><span>${author}</span></a><div>17 days ago</div></div></div>
    <div><div role="img" aria-label="Rating: ${rating} out of 5"></div>${text}</div>
  </div></div>`;
function widget(cards: string, total = "(1,173)") {
  const root = document.createElement("div");
  root.innerHTML = `<div><div role="img" aria-label="Rating: 4.8 out of 5"><div>4.8</div></div><div>${total}</div></div><div>${cards}</div>`;
  return root;
}

describe("parseWidget", () => {
  it("reads the rating, the count and the reviews", () => {
    expect(parseWidget(widget(card("Ana Pérez", "<div>Absolutely stunning flowers!!!</div>") + card("Luis", "<div>The best flower shop in town</div>")))).toEqual({
      rating: 4.8,
      total: 1173,
      recent: [
        { author: "Ana Pérez", text: "Absolutely stunning flowers!!!" },
        { author: "Luis", text: "The best flower shop in town" },
      ],
    });
  });

  it("takes the whole text of a folded review, never the cut one", () => {
    const text = "This is my go to flower shop for all my special needs.";
    const folded = `<div><div>${text}</div><div>This is my go to flower…</div><button>Read more</button></div>`;
    expect(parseWidget(widget(card("Azariy", folded)))!.recent).toEqual([{ author: "Azariy", text }]);
  });

  it("leaves out reviews that do not fit, say too little or have fewer stars", () => {
    const cards = card("A", `<div>${"long ".repeat(60)}</div>`) + card("B", "<div>Nice</div>") + card("C", "<div>It was fine, nothing special really</div>", "3.0");
    expect(parseWidget(widget(cards))!.recent).toEqual([]);
  });

  it("gives up when the widget does not look as expected", () => {
    expect(parseWidget(document.createElement("div"))).toBeNull();
    expect(parseWidget(widget("", "no count"))).toBeNull();
  });
});
