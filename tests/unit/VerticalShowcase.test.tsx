import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, fireEvent } from "@testing-library/react";
import VitrinaScreen from "@/components/tv-showcase/VitrinaScreen";
import VerticalShowcase, { FILM_LIMIT_MS, VERTICAL_SLIDE_MS } from "@/components/tv-showcase/VerticalShowcase";
import { PRODUCTS } from "@/data/products";
import { buildVerticalShowcase, type VerticalTvSlide } from "@/lib/vitrina-vertical";

const slides: VerticalTvSlide[] = buildVerticalShowcase(PRODUCTS, {
  visibility: new Map(), sales: new Map(), now: new Date("2027-01-15T17:00:00Z"),
}).map((s) => ({ ...s, qr: s.url && "data:image/svg+xml;base64,AAAA" }));

const current = () => screen.getAllByTestId("vertical-slide").find((el) => el.dataset.role === "current")!;

let play: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.useFakeTimers();
  play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("VerticalShowcase", () => {
  it("renders every kind of slide with something to read", () => {
    for (const slide of slides) {
      const { unmount } = render(<VerticalShowcase slides={[slide]} />);
      expect(current().textContent!.length, slide.key).toBeGreaterThan(20);
      unmount();
    }
  });

  it("mounts three slides and advances every VERTICAL_SLIDE_MS", () => {
    render(<VerticalShowcase slides={slides.slice(0, 5)} />);
    expect(screen.getAllByTestId("vertical-slide")).toHaveLength(3);
    expect(current().dataset.kind).toBe("hero");
    act(() => { vi.advanceTimersByTime(VERTICAL_SLIDE_MS); });
    expect(current().dataset.kind).toBe("club");
  });

  it("lets a film run to its end before moving on", () => {
    const film = slides.find((s) => s.kind === "film")!;
    render(<VerticalShowcase slides={[film, slides[1], slides[2]]} />);
    expect(play).toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(VERTICAL_SLIDE_MS * 2); });
    expect(current().dataset.kind).toBe("film");
    fireEvent.ended(current().querySelector("video")!);
    expect(current().dataset.kind).toBe("club");
  });

  it("plays a background video only while its slide shows", () => {
    const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockReturnValue(undefined);
    const delivery = slides.find((s) => s.kind === "delivery")!;
    render(<VerticalShowcase slides={[slides[0], delivery, slides[1], slides[2]]} />);
    expect(play).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(VERTICAL_SLIDE_MS); });
    expect(play).toHaveBeenCalledTimes(1);
    pause.mockClear();
    act(() => { vi.advanceTimersByTime(VERTICAL_SLIDE_MS); });
    act(() => { vi.advanceTimersByTime(2000); });
    expect(pause).toHaveBeenCalled();
  });

  it("reads the Google widget inside its shadow root, then removes it", () => {
    const maky = slides.find((s) => s.kind === "maky")!;
    const { container } = render(<VerticalShowcase slides={[maky]} />);
    const mount = container.querySelector("[class^=elfsight-app]")!;
    mount.innerHTML = "<div></div>";
    mount.firstElementChild!.attachShadow({ mode: "open" }).innerHTML =
      '<div><div role="img" aria-label="Rating: 4.9 out of 5"></div><div>(180)</div></div>'
      + '<div><div><a aria-label="Review by Ana"><span>Ana</span></a><div role="img" aria-label="Rating: 5.0 out of 5"></div><p>Absolutely stunning flowers!!!</p></div></div>';
    act(() => { vi.advanceTimersByTime(1000); });
    expect(current().textContent).toContain("180 reviews");
    expect(container.querySelector("[class^=elfsight-app]")).toBeNull();
    localStorage.clear();
  });

  it("removes the widget when it cannot be read", () => {
    const { container } = render(<VerticalShowcase slides={slides.slice(0, 1)} />);
    act(() => { vi.advanceTimersByTime(40_000); });
    expect(container.querySelector("[class^=elfsight-app]")).toBeNull();
  });

  it("moves on from a film that never plays", () => {
    const film = slides.find((s) => s.kind === "film")!;
    render(<VerticalShowcase slides={[film, slides[1], slides[2]]} />);
    act(() => { vi.advanceTimersByTime(FILM_LIMIT_MS); });
    expect(current().dataset.kind).toBe("club");
  });

  it("shows the logo when there is nothing to show", () => {
    render(<VerticalShowcase slides={[]} />);
    expect(screen.getByAltText("Maky the Diva Flowers")).toBeInTheDocument();
  });
});

describe("VitrinaScreen", () => {
  const orientation = (portrait: boolean) =>
    vi.stubGlobal("matchMedia", () => ({ matches: portrait, addEventListener: () => {}, removeEventListener: () => {} }));

  it("gives a portrait monitor the vertical loop", () => {
    orientation(true);
    render(<VitrinaScreen tv={[]} vertical={slides.slice(0, 3)} />);
    expect(screen.getAllByTestId("vertical-slide").length).toBeGreaterThan(0);
  });

  it("keeps the TV slideshow on a landscape screen, and on browsers without matchMedia", () => {
    orientation(false);
    const { unmount } = render(<VitrinaScreen tv={[]} vertical={slides.slice(0, 3)} />);
    expect(screen.queryAllByTestId("vertical-slide")).toHaveLength(0);
    unmount();
    vi.stubGlobal("matchMedia", undefined);
    render(<VitrinaScreen tv={[]} vertical={slides.slice(0, 3)} />);
    expect(screen.queryAllByTestId("vertical-slide")).toHaveLength(0);
  });
});
