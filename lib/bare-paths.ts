// Single source of truth for pages that run full-screen, without site chrome.

/** Admin, the shop TV (/vitrina) and the funeral homes' portal (/partners) render without the site chrome. */
export function isBarePath(pathname: string): boolean {
  return /^\/[^/]+\/(admin|vitrina|partners)(\/|$)/.test(pathname);
}

/** The shop TV slideshow, where nobody can click a banner. */
export function isShopTvPath(pathname: string): boolean {
  return /^\/[^/]+\/vitrina(\/|$)/.test(pathname);
}

/**
 * Pages without analytics or its cookie notice: the shop TV, and the funeral
 * homes' portal, whose screens name grieving families.
 */
export function isUntrackedPath(pathname: string): boolean {
  return isShopTvPath(pathname) || /^\/[^/]+\/partners(\/|$)/.test(pathname);
}
