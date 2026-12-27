import { it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import es from "@/messages/es.json";
import en from "@/messages/en.json";
import DaysBox from "@/components/admin/ui/DaysBox";

it.each([
  ["es", 0, "HOY"], ["es", 1, "en 1 día"], ["es", 3, "en 3 días"], ["en", 1, "in 1 day"], ["en", 3, "in 3 days"],
] as const)("%s: %d days reads %s", (locale, days, text) => {
  render(
    <NextIntlClientProvider locale={locale} messages={(locale === "es" ? es : en) as Record<string, unknown>}>
      <DaysBox days={days} />
    </NextIntlClientProvider>,
  );
  expect(screen.getByText(text)).toBeInTheDocument();
});
