import { expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import ChannelColumns from "@/components/admin/metrics/ChannelColumns";
import type { ChannelBucket } from "@/lib/metrics/sales";

vi.mock("next-intl", () => ({ useTranslations: () => (k: string) => k }));

const day = (web: number): ChannelBucket => ({
  key: "2026-12-01", web, phone: 0, whatsapp: 0, "walk-in": 0, event: 0, "funeral-home": 0,
});
const draw = (web: number) => render(<ChannelColumns buckets={[day(web)]} shares={[]} granularity="day" locale="es" />);

it("without sales it says so instead of drawing an axis of zeros", () => {
  draw(0);
  expect(screen.getByText("chart_empty")).toBeInTheDocument();
  expect(screen.queryByText("$0")).toBeNull();
});
it("with sales it draws them", () => {
  draw(12000);
  expect(screen.queryByText("chart_empty")).toBeNull();
  expect(screen.getByRole("img")).toBeInTheDocument();
});
