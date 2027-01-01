import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, act } from "@testing-library/react";

const refreshSpy = vi.fn();

vi.mock("next-intl", () => ({
  useTranslations: () => (k: string) => k,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshSpy }),
}));
vi.mock("@/lib/cart-store", () => ({
  useCartStore: (sel: (s: { clear: () => void }) => unknown) => sel({ clear: () => {} }),
}));

import { ConfirmationPolling } from "@/components/checkout/ConfirmationPolling";

function stubFetch(body: { status: string; paymentStatus?: string }) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, json: async () => body })),
  );
}

describe("ConfirmationPolling", () => {
  beforeEach(() => {
    refreshSpy.mockClear();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    cleanup();
  });

  it("refreshes to the paid view once payment is confirmed while polling", async () => {
    // Payment lands (paymentStatus="paid") while fulfillment is still "pending":
    // the component must re-render the server page so `purchase` fires.
    stubFetch({ status: "pending", paymentStatus: "paid" });

    render(<ConfirmationPolling orderId="o1" initialStatus="pending" locale="en" />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });

    expect(refreshSpy).toHaveBeenCalled();
  });

  it("does not refresh and shows the failed state when payment fails", async () => {
    stubFetch({ status: "failed", paymentStatus: "pending" });

    render(<ConfirmationPolling orderId="o2" initialStatus="pending" locale="en" />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });

    expect(refreshSpy).not.toHaveBeenCalled();
    expect(screen.getByText("failed_label")).toBeInTheDocument();
  });

  describe("on an order whose first card was declined", () => {
    const open = () => render(<ConfirmationPolling orderId="o3" initialStatus="failed" locale="en" />);
    const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

    it("checks before saying the payment did not go through, and shows the paid view when it did", async () => {
      stubFetch({ status: "failed", paymentStatus: "pending" });
      open();
      expect(screen.getByText("processing_label")).toBeInTheDocument();
      await wait(2000);
      expect(screen.queryByText("failed_label")).toBeNull();

      stubFetch({ status: "pending", paymentStatus: "paid" });
      await wait(2000);
      expect(refreshSpy).toHaveBeenCalledTimes(1);
      expect(screen.getByText("paid_label")).toBeInTheDocument();
    });

    it("a real decline still ends in the failed message, with the way back to the checkout", async () => {
      stubFetch({ status: "failed", paymentStatus: "pending" });
      open();
      await wait(6000);
      expect(screen.getByText("failed_label")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "failed_cta" })).toHaveAttribute("href", "/en/checkout");
      expect(refreshSpy).not.toHaveBeenCalled();
    });
  });

  describe("behind the failed message", () => {
    const FAILED = { status: "failed", paymentStatus: "pending" };
    const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
    const asked = () => vi.mocked(fetch).mock.calls.length;
    /** The page as the buyer has it once it says the payment failed. */
    async function failed(initialStatus: "failed" | "pending" = "failed") {
      stubFetch(FAILED);
      const page = render(<ConfirmationPolling orderId="o4" initialStatus={initialStatus} locale="en" />);
      await wait(initialStatus === "failed" ? 6000 : 2000);
      expect(screen.getByText("failed_label")).toBeInTheDocument();
      stubFetch(FAILED);
      return page;
    }

    it.each(["failed", "pending"] as const)("a payment that lands later turns it into the paid page (arrived %s)", async (initial) => {
      await failed(initial);
      await wait(60_000);
      stubFetch({ status: "pending", paymentStatus: "paid" });
      await wait(5000);
      expect(screen.getByText("paid_label")).toBeInTheDocument();
      expect(screen.queryByText("failed_label")).toBeNull();
      await wait(60_000);
      expect(refreshSpy).toHaveBeenCalledTimes(1);
      expect(asked()).toBe(1);
    });

    it("asks every five seconds, for ten minutes, and the message stays", async () => {
      await failed();
      await wait(4999);
      expect(asked()).toBe(0);
      await wait(1);
      expect(asked()).toBe(1);
      await wait(10 * 60_000);
      expect(asked()).toBe(120);
      await wait(10 * 60_000);
      expect(asked()).toBe(120);
      expect(screen.getByText("failed_label")).toBeInTheDocument();
      expect(refreshSpy).not.toHaveBeenCalled();
    });

    it.each([
      ["still waiting", async () => ({ ok: true, json: async () => ({ status: "pending", paymentStatus: "pending" }) })],
      ["canceled", async () => ({ ok: true, json: async () => ({ status: "canceled", paymentStatus: "pending" }) })],
      ["an error", async () => ({ ok: false, json: async () => ({}) })],
      ["no network", async () => { throw new Error("offline"); }],
    ])("does not flicker when the answer is: %s", async (_, answer) => {
      const { container } = await failed();
      const before = container.innerHTML;
      const changes: MutationRecord[] = [];
      const watcher = new MutationObserver((m) => changes.push(...m));
      watcher.observe(container, { childList: true, subtree: true, characterData: true, attributes: true });
      vi.stubGlobal("fetch", vi.fn(answer));
      await wait(30_000);
      changes.push(...watcher.takeRecords());
      watcher.disconnect();
      expect(asked()).toBe(6);
      expect([container.innerHTML, changes]).toEqual([before, []]);
    });

    it("one request at a time, however slow the answer", async () => {
      await failed();
      let answer = (_: unknown) => {};
      vi.stubGlobal("fetch", vi.fn(() => new Promise((r) => { answer = r; })));
      await wait(60_000);
      expect(asked()).toBe(1);
      answer({ ok: true, json: async () => FAILED });
      await wait(5000);
      expect(asked()).toBe(2);
    });

    it("stops when the page is left, also with an answer on its way", async () => {
      const first = await failed();
      first.unmount();
      await wait(60_000);
      expect(asked()).toBe(0);

      const second = await failed();
      let answer = (_: unknown) => {};
      vi.stubGlobal("fetch", vi.fn(() => new Promise((r) => { answer = r; })));
      await wait(5000);
      second.unmount();
      answer({ ok: true, json: async () => ({ status: "pending", paymentStatus: "paid" }) });
      await wait(60_000);
      expect(asked()).toBe(1);
      expect(refreshSpy).not.toHaveBeenCalled();
    });

    it("tells a screen reader of the change without interrupting: one status region, from the start", async () => {
      stubFetch(FAILED);
      render(<ConfirmationPolling orderId="o5" initialStatus="failed" locale="en" />);
      const region = screen.getByRole("status");
      await wait(6000);
      expect(region).toHaveTextContent("failed_label");
      stubFetch({ status: "pending", paymentStatus: "paid" });
      await wait(5000);
      expect(region).toBeInTheDocument();
      expect(region).toHaveTextContent("paid_label");
    });
  });
});
