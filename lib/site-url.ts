/** The shop's public address, without a trailing slash. Safe on the client too. */
export function siteBaseUrl(): string {
  // `||` (not `??`) so an empty env var still falls back to the shop domain.
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://makythedivaflowers.com").replace(/\/+$/, "");
}
