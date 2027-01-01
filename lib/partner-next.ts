const PORTAL_PAGE = /^\/(?:en|es)\/partners\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\/(?:new|orders|reports|link|messages))?$/;

/** Only a page of the portal, exactly as written; null for anything else. */
export function safePartnerNext(next: string | null | undefined): string | null {
  return next && PORTAL_PAGE.test(next) ? next : null;
}
