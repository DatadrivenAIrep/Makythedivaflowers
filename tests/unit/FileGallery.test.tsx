import { describe, it, expect, vi, afterEach } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "@/messages/es.json";
import FileGallery from "@/components/admin/events/FileGallery";
import FileUploader from "@/components/admin/events/FileUploader";
import { prepareEventPhoto, uploadEventFile } from "@/lib/client/event-upload";
import type { EventFile } from "@/lib/event-files";

vi.mock("@/lib/client/event-upload", async (original) => ({
  ...(await original<typeof import("@/lib/client/event-upload")>()),
  prepareEventPhoto: vi.fn(),
  uploadEventFile: vi.fn(),
}));

const sheetContext = vi.hoisted(() => ({ refreshFiles: vi.fn(async () => {}) }));
vi.mock("@/components/admin/events/EventSheetView", () => ({
  useEventSheet: () => ({ sheet: { id: "ev_1" }, refreshFiles: sheetContext.refreshFiles }),
}));

const file = (extra: Partial<EventFile>): EventFile => ({
  id: "ef_1", eventId: "ev_1", itemId: null, kind: "photo", token: "a".repeat(32), mime: "image/jpeg",
  bytes: 10, originalName: "arco.jpg", createdAt: "", ...extra,
});
const photo = file({});
const video = file({ id: "ef_2", kind: "video", mime: "video/quicktime", originalName: "baile.mov", token: "b".repeat(32) });
const plan = file({ id: "ef_3", kind: "floorplan", mime: "application/pdf", originalName: "plano.pdf", token: "c".repeat(32) });

const wrap = (ui: React.ReactNode) =>
  render(
    <NextIntlClientProvider locale="es" messages={esMessages as Record<string, unknown>}>{ui}</NextIntlClientProvider>,
  );

const press = async (name: string) => {
  await act(async () => { fireEvent.click(screen.getByRole("button", { name })); });
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("FileGallery", () => {
  it("lists floor plans first and shows a PDF as a download link", () => {
    wrap(<FileGallery files={[photo, plan]} />);
    expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("plano.pdf");
    expect(screen.getByRole("link", { name: "Descargar plano.pdf" }))
      .toHaveAttribute("href", `/api/admin/event-files/${plan.token}?download=1`);
    // Visible text and the card's full width: an icon alone leaves a target too narrow to tap.
    expect(screen.getByRole("link", { name: "Descargar plano.pdf" })).toHaveTextContent("Descargar");
    expect(screen.getByRole("link", { name: "Descargar plano.pdf" })).toHaveClass("w-full", "min-h-11");
    expect(screen.getByRole("img", { name: "arco.jpg" })).toHaveAttribute("loading", "lazy");
  });

  it("swaps a video the browser cannot play for a download link", () => {
    wrap(<FileGallery files={[video]} />);
    const player = document.querySelector("video")!;
    expect(player).toHaveAttribute("preload", "metadata");
    expect(player).toHaveAttribute("controls");
    fireEvent.error(player);
    expect(document.querySelector("video")).toBeNull();
    expect(screen.getByRole("link", { name: "Descargar video" }))
      .toHaveAttribute("href", `/api/admin/event-files/${video.token}?download=1`);
  });

  it("opens a photo full screen and closes it with the button or Escape", async () => {
    wrap(<FileGallery files={[photo]} />);
    await press("Ver arco.jpg");
    expect(screen.getByRole("dialog", { name: "arco.jpg" })).toHaveAttribute("aria-modal", "true");
    expect(screen.getByRole("button", { name: "Cerrar foto" })).toHaveFocus();
    await press("Cerrar foto");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Ver arco.jpg" })).toHaveFocus();
    await press("Ver arco.jpg");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("confirms before deleting, then refreshes after the server answers", async () => {
    const confirm = vi.fn().mockReturnValue(false);
    vi.stubGlobal("confirm", confirm);
    let answer: (r: Response) => void = () => {};
    const fetchMock = vi.fn(() => new Promise<Response>((resolve) => { answer = resolve; }));
    vi.stubGlobal("fetch", fetchMock);
    wrap(<FileGallery files={[photo]} />);
    await press("Borrar arco.jpg");
    expect(confirm).toHaveBeenCalledWith("¿Borrar «arco.jpg»? No se puede deshacer.");
    expect(fetchMock).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    await press("Borrar arco.jpg");
    expect(fetchMock).toHaveBeenCalledWith("/api/admin/events/ev_1/files/ef_1", { method: "DELETE" });
    expect(sheetContext.refreshFiles).not.toHaveBeenCalled();
    await act(async () => { answer(new Response(JSON.stringify({ deleted: true }))); });
    expect(sheetContext.refreshFiles).toHaveBeenCalledTimes(1);
  });

  it("warns when deleting fails", async () => {
    vi.stubGlobal("confirm", () => true);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 500 })));
    wrap(<FileGallery files={[photo]} />);
    await press("Borrar arco.jpg");
    expect(screen.getByRole("alert")).toHaveTextContent("No se pudo borrar el archivo");
    expect(sheetContext.refreshFiles).not.toHaveBeenCalled();
  });
});

describe("FileUploader", () => {
  const jpeg = new Blob(["j"], { type: "image/jpeg" });
  const pick = async (...chosen: File[]) => {
    await act(async () => { fireEvent.change(document.querySelector("input[type=file]")!, { target: { files: chosen } }); });
  };
  const named = (name: string, type: string, size = 1) => new File([new Uint8Array(size)], name, { type });

  it("uploads one at a time: images shrunk to JPEG, videos as they are", async () => {
    vi.mocked(prepareEventPhoto).mockResolvedValue({ ok: true, blob: jpeg });
    let finish: () => void = () => {};
    vi.mocked(uploadEventFile).mockImplementation(
      () => new Promise((resolve) => { finish = () => resolve({ ok: true, file: photo }); }),
    );
    wrap(<FileUploader itemId="ei_1" label="Fotos y videos" />);
    const clip = named("baile.mp4", "video/mp4");
    await pick(named("IMG_1.HEIC", "image/heic"), clip);
    expect(uploadEventFile).toHaveBeenCalledTimes(1);
    expect(uploadEventFile).toHaveBeenCalledWith(expect.objectContaining({
      eventId: "ev_1", itemId: "ei_1", kind: "photo", file: jpeg, originalName: "IMG_1.jpg",
    }));
    expect(screen.getByRole("progressbar", { name: "Subiendo IMG_1.HEIC" })).toBeInTheDocument();
    await act(async () => { finish(); });
    expect(uploadEventFile).toHaveBeenLastCalledWith(expect.objectContaining({ kind: "video", file: clip }));
    await act(async () => { finish(); });
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(sheetContext.refreshFiles).toHaveBeenCalledTimes(2);
  });

  it("sends a floor plan's PDF as it is", async () => {
    vi.mocked(uploadEventFile).mockResolvedValue({ ok: false, error: "already_completed" });
    wrap(<FileUploader floorplan label="Floor plan" />);
    const pdf = named("plano.pdf", "application/pdf");
    await pick(pdf);
    expect(prepareEventPhoto).not.toHaveBeenCalled();
    expect(uploadEventFile).toHaveBeenCalledWith(expect.objectContaining({ kind: "floorplan", file: pdf }));
    expect(sheetContext.refreshFiles).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("explains each refused file", async () => {
    vi.mocked(prepareEventPhoto).mockResolvedValue({ ok: false, error: "cannot_decode" });
    vi.mocked(uploadEventFile).mockResolvedValue({ ok: false, error: "storage_full" });
    wrap(<FileUploader label="Fotos y videos" />);
    await pick(named("a.heic", ""), named("notas.txt", "text/plain"), named("b.mp4", "video/mp4"));
    const alerts = screen.getAllByRole("alert").map((a) => a.textContent);
    expect(alerts).toEqual([
      "Esta foto es HEIC y este navegador no puede leerla. Súbela desde el iPhone o conviértela a JPG.",
      "Tipo de archivo no admitido.",
      "El espacio de archivos de eventos está lleno. Borra archivos de eventos viejos.",
    ]);
    expect(uploadEventFile).toHaveBeenCalledTimes(1);
    await press("Quitar notas.txt");
    expect(screen.getAllByRole("alert")).toHaveLength(2);
  });

  it("cancels the running upload and skips a waiting one", async () => {
    let signal: AbortSignal | undefined;
    vi.mocked(uploadEventFile).mockImplementation(
      (opts) => new Promise((resolve) => {
        signal = opts.signal;
        opts.signal!.addEventListener("abort", () => resolve({ ok: false, error: "cancelled" }));
      }),
    );
    wrap(<FileUploader label="Fotos y videos" />);
    await pick(named("a.mp4", "video/mp4"), named("b.mp4", "video/mp4"));
    await press("Cancelar b.mp4");
    await press("Cancelar a.mp4");
    expect(signal!.aborted).toBe(true);
    expect(uploadEventFile).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
