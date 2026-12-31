import { expect, type Page } from "@playwright/test";

const WIDTHS = [390, 1280];

/**
 * Nothing may stick out past the right edge, or past the edge of a box that
 * cuts it off. The page's own scroll width is not enough, since a clipping
 * parent hides the overflow (every checkout step sits in one), so every box is
 * measured. Left out: what a sideways scroller holds, pictures and
 * aria-hidden decoration a frame crops, and screen-reader-only text.
 */
export async function expectNoOverflow(page: Page, where: string) {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(() => page.evaluate(() => {
        const edge = document.documentElement.clientWidth;
        // A picture, or a wrapper with nothing in it but pictures.
        const isPicture = (el: Element) =>
          el.matches("img, video, picture") ||
          (!!el.querySelector("img, video") && !el.textContent?.trim() && !el.querySelector("input, select, textarea, button"));
        const sticksOut = (el: Element) => {
          let limit = edge;
          for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
            const { overflowX } = getComputedStyle(p);
            if (overflowX === "visible") continue;
            const { right, width: w, height: h } = p.getBoundingClientRect();
            // Screen-reader-only text: a 1px box that nobody sees.
            if (w <= 1 && h <= 1) return false;
            if ((overflowX === "auto" || overflowX === "scroll") && right <= edge + 1) return false;
            if (isPicture(el) && p.querySelector("img, video")) return false;
            // Decoration (glows, petals) is meant to be cropped by its frame.
            if (el.closest('[aria-hidden="true"]')) return false;
            limit = Math.min(limit, right);
          }
          return el.getBoundingClientRect().right > limit + 1;
        };
        const out = [...document.body.querySelectorAll("*")]
          .filter((el) => el.getBoundingClientRect().width > 0 && sticksOut(el))
          .map((el) => `${el.tagName}#${el.id}.${el.getAttribute("class")?.slice(0, 60)}`);
        if (document.documentElement.scrollWidth > edge) out.unshift(`page scrolls: ${document.documentElement.scrollWidth}`);
        return out.slice(0, 5);
      }), { message: `${where} at ${width}px` })
      .toEqual([]);
  }
  await page.setViewportSize({ width: 1280, height: 900 });
}
