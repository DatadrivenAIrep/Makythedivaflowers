import { useState } from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import FulfillmentBlock, { type FulfillmentState } from "@/components/admin/intake/FulfillmentBlock";

type Fake = {
  lang: string;
  onresult: ((e: unknown) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
let last: Fake | null = null;
class FakeRecognition implements Fake {
  lang = "";
  onresult: ((e: unknown) => void) | null = null;
  onend: (() => void) | null = null;
  constructor() {
    last = this;
  }
  start() {}
  stop() {
    this.onend?.();
  }
  abort() {}
}

const value: FulfillmentState = {
  method: "in-store",
  recipient: { name: "", phone: "" },
  address: { street1: "", city: "", state: "NY", zip: "", country: "US" },
  window: { date: "2099-01-01", slot: "midday" },
  cardMessage: "Feliz día.",
};

function wrap(ui: React.ReactNode) {
  return render(
    <NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>
      {ui}
    </NextIntlClientProvider>,
  );
}

afterEach(() => {
  delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
  last = null;
});

describe("FulfillmentBlock dictation", () => {
  it("hides the microphone when the browser cannot dictate", () => {
    wrap(<FulfillmentBlock value={value} onChange={() => {}} />);
    expect(screen.queryByRole("button", { name: "Dictar" })).toBeNull();
  });

  it("appends each dictated phrase to the card message, in the customer's language", () => {
    (window as unknown as Record<string, unknown>).webkitSpeechRecognition = FakeRecognition;
    const onChange = vi.fn();
    wrap(<FulfillmentBlock value={value} onChange={onChange} messageLocale="en" />);
    fireEvent.click(screen.getByRole("button", { name: "Dictar" }));
    expect(last!.lang).toBe("en-US");
    expect(screen.getByRole("button", { name: "Detener" })).toBeDefined();

    act(() => {
      last!.onresult!({ resultIndex: 0, results: { length: 1, 0: { isFinal: true, 0: { transcript: " con todo mi amor" } } } });
    });
    expect((onChange.mock.calls[0][0] as FulfillmentState).cardMessage).toBe("Feliz día. Con todo mi amor");

    fireEvent.click(screen.getByRole("button", { name: "Detener" }));
    expect(screen.getByRole("button", { name: "Dictar" })).toBeDefined();
  });

  it("a dictated phrase keeps what was typed meanwhile", () => {
    (window as unknown as Record<string, unknown>).webkitSpeechRecognition = FakeRecognition;
    function Live() {
      const [v, setV] = useState({ ...value, cardMessage: "Hola" });
      return <FulfillmentBlock value={v} onChange={(next) => setV({ ...next, cardMessage: next.cardMessage })} />;
    }
    wrap(<Live />);
    fireEvent.click(screen.getByRole("button", { name: "Dictar" }));
    const box = screen.getByLabelText("Mensaje en tarjeta");
    fireEvent.change(box, { target: { value: "Hola mamá" } });
    act(() => {
      last!.onresult!({ resultIndex: 0, results: { length: 1, 0: { isFinal: true, 0: { transcript: "te quiero" } } } });
    });
    expect(box).toHaveValue("Hola mamá te quiero");
  });
});
