import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import AdminLoginPage from "@/app/[locale]/admin/login/page";

const replace = vi.fn();
let search = "";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams(search),
}));
vi.mock("next-intl", () => ({ useTranslations: () => (k: string) => k, useLocale: () => "es" }));

const fetchMock = vi.fn();
beforeEach(() => { search = ""; replace.mockReset(); fetchMock.mockReset(); vi.stubGlobal("fetch", fetchMock); });
afterEach(() => vi.unstubAllGlobals());

function signIn() {
  render(<AdminLoginPage />);
  fireEvent.change(screen.getByLabelText("password_label"), { target: { value: "secret" } });
  fireEvent.click(screen.getByRole("button", { name: "submit" }));
}

describe("panel sign-in", () => {
  it("goes where the visitor was headed", async () => {
    search = "next=/es/admin/metrics";
    fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
    signIn();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/es/admin/metrics"));
    expect(fetchMock).toHaveBeenCalledWith("/api/admin/session", expect.objectContaining({
      method: "POST", body: JSON.stringify({ password: "secret" }),
    }));
  });

  it("goes to the new-order form when no destination was given", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
    signIn();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/es/admin/intake"));
  });

  it("announces a wrong password and stays", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 401 }));
    signIn();
    expect(await screen.findByRole("alert")).toHaveTextContent("error_invalid");
    expect(replace).not.toHaveBeenCalled();
  });

  it("announces a lost connection", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));
    signIn();
    expect(await screen.findByRole("alert")).toHaveTextContent("error_network");
  });

  it("won't send an empty password", () => {
    render(<AdminLoginPage />);
    expect(screen.getByRole("button", { name: "submit" })).toBeDisabled();
  });
});
