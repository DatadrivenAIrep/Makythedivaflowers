import { it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

vi.mock("next-intl", () => ({
  useTranslations: () => (k: string) => k,
  useLocale: () => "es",
}));
const nav = vi.hoisted(() => ({ replace: vi.fn(), params: "" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: nav.replace }),
  useSearchParams: () => new URLSearchParams(nav.params),
}));

import IntakeForm from "@/components/admin/intake/IntakeForm";
import { CATALOG, fillWholeOrder, saveButton, stubServer } from "../helpers/intake-form";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
beforeEach(() => { vi.restoreAllMocks(); nav.replace.mockReset(); nav.params = ""; });

it.each([
  [true, "/es/admin/intake?ok=do_1&referral=failed"],
  [undefined, "/es/admin/intake?ok=do_1"],
])("con referralFailed %s, la confirmación recibe %s", async (referralFailed, url) => {
  stubServer({ "/api/admin/orders": () => json({ orderId: "do_1", referralFailed }, 201) });
  render(<IntakeForm products={CATALOG} />);
  await fillWholeOrder("delivery");
  fireEvent.click(saveButton());
  await waitFor(() => expect(nav.replace).toHaveBeenCalledWith(url));
});

it("la confirmación dice que se marque desde la orden, sigue al reenviar el mensaje y se cierra con ella", async () => {
  stubServer({ "/api/admin/orders/do_1/last-message": () => json({ found: true, channel: "sms", toPhone: "1", status: "failed" }) });
  nav.params = "ok=do_1&referral=failed";
  render(<IntakeForm products={CATALOG} />);
  expect(screen.getByText("banner_saved")).toBeInTheDocument();
  expect(screen.getByText("banner_referral_failed")).toBeInTheDocument();
  fireEvent.click(await screen.findByRole("button", { name: "banner_retry" }));
  await waitFor(() => expect(nav.replace).toHaveBeenCalledWith(expect.stringMatching(/ok=do_1&referral=failed&r=\d+$/)));
  fireEvent.click(screen.getByRole("button", { name: "banner_dismiss" }));
  expect(screen.queryByText("banner_referral_failed")).toBeNull();
});

it("una orden normal no lo dice", () => {
  stubServer();
  nav.params = "ok=do_1";
  render(<IntakeForm products={CATALOG} />);
  expect(screen.getByText("banner_saved")).toBeInTheDocument();
  expect(screen.queryByText("banner_referral_failed")).toBeNull();
});
