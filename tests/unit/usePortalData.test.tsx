import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { usePortalData } from "@/components/partners/usePortalData";

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/es/partners/a/orders" }));

const URL_A = "/api/partners/a/summary";
const T0 = "2027-01-05T15:00:00.000Z";
const MINUTE = 60_000;
const answer = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body });
const fetchMock = vi.fn();

let visibility: DocumentVisibilityState;
async function setVisible(state: DocumentVisibilityState) {
  visibility = state;
  await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
}
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(T0));
  visibility = "visible";
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
  router.replace.mockReset();
  router.refresh.mockReset();
  fetchMock.mockReset().mockImplementation(async () => answer({ n: 2 }));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const open = (url = URL_A, initial = { n: 1 }, loadedAt = T0) =>
  renderHook((p: { url: string; initial: { n: number }; loadedAt: string }) => usePortalData(p.url, p.initial, p.loadedAt), {
    initialProps: { url, initial, loadedAt },
  });

/** A request that answers when told to. */
function slow() {
  let release = (_: unknown) => {};
  fetchMock.mockImplementationOnce(() => new Promise((r) => { release = r; }));
  return (body: unknown, status = 200) => act(async () => { release(answer(body, status)); });
}

describe("usePortalData", () => {
  it("empieza con lo que trajo la página y vuelve a pedirlo cada 60 s", async () => {
    const { result } = open();
    expect(result.current).toMatchObject({ data: { n: 1 }, updatedAt: new Date(T0), stale: false });
    await wait(MINUTE - 1);
    expect(fetchMock).not.toHaveBeenCalled();
    await wait(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(URL_A);
    expect(result.current).toMatchObject({ data: { n: 2 }, updatedAt: new Date("2027-01-05T15:01:00.000Z"), stale: false });
    await wait(MINUTE);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("oculta no pide nada; al volver pide de inmediato", async () => {
    open();
    await setVisible("hidden");
    await wait(10 * MINUTE);
    expect(fetchMock).not.toHaveBeenCalled();
    await setVisible("visible");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([[4, false], [6, true]])("al volver tras %i minutos, mientras contesta, las cifras viejas salen marcadas: %s", async (minutes, marked) => {
    const { result } = open();
    await setVisible("hidden");
    await wait(minutes * MINUTE);
    expect(result.current.stale).toBe(false);
    const answerNow = slow();
    await setVisible("visible");
    expect(result.current).toMatchObject({ data: { n: 1 }, updatedAt: new Date(T0), stale: marked });
    await answerNow({ n: 3 });
    expect(result.current).toMatchObject({ data: { n: 3 }, stale: false });
  });

  it("al recuperar la conexión pide de inmediato", async () => {
    open();
    await act(async () => { window.dispatchEvent(new Event("online")); });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("una página guardada por el navegador, con cifras viejas, se actualiza al abrirla", async () => {
    vi.setSystemTime(new Date("2027-01-05T15:20:00.000Z"));
    const { result } = open();
    await wait(0);
    expect(result.current.data).toEqual({ n: 2 });
  });

  it.each([
    ["sin conexión", () => Promise.reject(new TypeError("Failed to fetch"))],
    ["fallo de la tienda", async () => answer(null, 500)],
    ["respuesta que no es JSON", async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError("x"); } })],
  ])("%s: conserva los datos y su hora, lo marca, y se repone solo", async (_, outcome) => {
    const { result } = open();
    fetchMock.mockImplementationOnce(outcome);
    await wait(MINUTE);
    expect(result.current).toMatchObject({ data: { n: 1 }, updatedAt: new Date(T0), stale: true });
    await wait(MINUTE);
    expect(result.current).toMatchObject({ data: { n: 2 }, stale: false });
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("una petición que nunca contesta termina marcando las cifras como viejas", async () => {
    const { result } = open();
    fetchMock.mockImplementationOnce((_url, init: RequestInit) => new Promise((_ok, fail) => {
      init.signal!.addEventListener("abort", () => fail(new DOMException("x", "AbortError")));
    }));
    await wait(MINUTE + 30_000);
    expect(result.current.stale).toBe(true);
  });

  it("401 lleva al acceso y recuerda la página; 404 lleva a la entrada", async () => {
    open();
    fetchMock.mockResolvedValueOnce(answer({ error: "signed_out" }, 401));
    await wait(MINUTE);
    expect(router.replace).toHaveBeenLastCalledWith("/es/partners?next=%2Fes%2Fpartners%2Fa%2Forders");
    expect(router.refresh).toHaveBeenCalled();
    fetchMock.mockResolvedValueOnce(answer({ error: "not_found" }, 404));
    await wait(MINUTE);
    expect(router.replace).toHaveBeenLastCalledWith("/es/partners");
  });

  it("una respuesta lenta anterior no pisa una más nueva, ni la marca como vieja", async () => {
    const { result } = open();
    const first = slow();
    await act(async () => { result.current.refresh(); });
    await act(async () => { result.current.refresh(); });
    expect(result.current.data).toEqual({ n: 2 });
    await first({ n: 99 });
    expect(result.current).toMatchObject({ data: { n: 2 }, stale: false });

    const failing = slow();
    await act(async () => { result.current.refresh(); });
    await act(async () => { result.current.refresh(); });
    await failing(null, 401);
    expect(result.current.stale).toBe(false);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("al cambiar de dirección muestra enseguida lo nuevo y descarta lo que venía de la anterior", async () => {
    const { result, rerender } = open();
    const old = slow();
    await act(async () => { result.current.refresh(); });
    rerender({ url: `${URL_A}?month=2027-01`, initial: { n: 7 }, loadedAt: T0 });
    expect(result.current.data).toEqual({ n: 7 });
    await old({ n: 99 });
    expect(result.current.data).toEqual({ n: 7 });
    await wait(MINUTE);
    expect(fetchMock.mock.lastCall![0]).toBe(`${URL_A}?month=2027-01`);
  });

  it("al salir de la página deja de pedir y no mueve a nadie", async () => {
    const { result, unmount } = open();
    const late = slow();
    await act(async () => { result.current.refresh(); });
    unmount();
    await late(null, 401);
    await wait(5 * MINUTE);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(router.replace).not.toHaveBeenCalled();
  });
});
