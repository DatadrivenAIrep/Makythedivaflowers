import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import { ZipChecker } from "@/components/mothers-day/ZipChecker";

function renderChecker(locale: "en" | "es" = "en") {
  return render(
    <NextIntlClientProvider locale={locale} messages={locale === "es" ? es : en}>
      <ZipChecker locale={locale} />
    </NextIntlClientProvider>,
  );
}

const trackPass = vi.fn();
const trackFail = vi.fn();

vi.mock("@/lib/analytics", () => ({
  trackZipCheckPass: (args: any) => trackPass(args),
  trackZipCheckFail: (args: any) => trackFail(args),
}));

describe("ZipChecker", () => {
  beforeEach(() => {
    trackPass.mockClear();
    trackFail.mockClear();
  });

  it("shows the city name and fixed price for a named city ZIP", async () => {
    const u = userEvent.setup();
    renderChecker();
    await u.type(screen.getByPlaceholderText(/enter your zip/i), "11507");
    await u.click(screen.getByRole("button", { name: /check/i }));
    expect(screen.getByText(/delivery to albertson/i)).toBeInTheDocument();
    expect(screen.getByText("$10")).toBeInTheDocument();
    expect(trackPass).toHaveBeenCalledWith({ zip: "11507", zoneId: "albertson" });
  });

  it("shows a price range for ZIPs in the further zone", async () => {
    const u = userEvent.setup();
    renderChecker();
    await u.type(screen.getByPlaceholderText(/enter your zip/i), "11530");
    await u.click(screen.getByRole("button", { name: /check/i }));
    expect(screen.getByText(/\$25–\$30/)).toBeInTheDocument();
    expect(trackPass).toHaveBeenCalledWith({ zip: "11530", zoneId: "further" });
  });

  it("shows the rejection message for an out-of-zone ZIP", async () => {
    const u = userEvent.setup();
    renderChecker();
    await u.type(screen.getByPlaceholderText(/enter your zip/i), "90210");
    await u.click(screen.getByRole("button", { name: /check/i }));
    expect(screen.getByText(/we don't deliver to 90210/i)).toBeInTheDocument();
    expect(trackFail).toHaveBeenCalledWith({ zip: "90210" });
  });

  it("speaks Spanish on the Spanish page", async () => {
    const u = userEvent.setup();
    renderChecker("es");
    await u.type(screen.getByPlaceholderText("Escribe tu ZIP"), "11507");
    await u.click(screen.getByRole("button", { name: "Comprobar" }));
    expect(screen.getByText(/entrega en albertson/i)).toBeInTheDocument();
  });

  it("does not fire analytics for an invalid ZIP shape", async () => {
    const u = userEvent.setup();
    renderChecker();
    await u.type(screen.getByPlaceholderText(/enter your zip/i), "abc");
    await u.click(screen.getByRole("button", { name: /check/i }));
    expect(trackPass).not.toHaveBeenCalled();
    expect(trackFail).not.toHaveBeenCalled();
  });
});
