export type AdminSectionId =
  | "bandeja" | "loyalty" | "runSheet" | "ledger" | "messages" | "customers" | "metrics"
  | "cashClose" | "accounts" | "funeralHomes" | "giftCards" | "promos" | "occasions" | "pipeline" | "events" | "campaigns";

export type AdminSection = {
  id: AdminSectionId;
  /** Key in `admin_dashboard`. */
  labelKey: string;
  /** Without the locale; `external` paths are used as they are. */
  path: string;
  /** In sight in the tab row, or inside «Más». */
  place: "tab" | "more";
  external?: true;
};

export const ADMIN_SECTIONS: readonly AdminSection[] = [
  { id: "bandeja", labelKey: "nav_bandeja", path: "/admin/dashboard", place: "tab" },
  // Second on purpose: used at the counter, so it stays visible on phones without scrolling.
  // Its own tab because the loyalty panel can't be framed and owns the camera permission.
  { id: "loyalty", labelKey: "nav_loyalty", path: "/club/panel", place: "tab", external: true },
  { id: "runSheet", labelKey: "nav_run_sheet", path: "/admin/dashboard/run-sheet", place: "tab" },
  { id: "ledger", labelKey: "nav_ledger", path: "/admin/dashboard/ledger", place: "tab" },
  { id: "messages", labelKey: "nav_messages", path: "/admin/messages", place: "tab" },
  { id: "customers", labelKey: "nav_customers", path: "/admin/customers", place: "tab" },
  { id: "metrics", labelKey: "nav_metrics", path: "/admin/metrics", place: "tab" },
  { id: "cashClose", labelKey: "nav_cash_close", path: "/admin/dashboard/cierre", place: "more" },
  { id: "accounts", labelKey: "nav_accounts", path: "/admin/accounts", place: "more" },
  { id: "funeralHomes", labelKey: "nav_funeral_homes", path: "/admin/funeral-homes", place: "more" },
  { id: "giftCards", labelKey: "nav_gift_cards", path: "/admin/gift-cards", place: "more" },
  { id: "promos", labelKey: "nav_promos", path: "/admin/promos", place: "more" },
  { id: "occasions", labelKey: "nav_occasions", path: "/admin/occasions", place: "more" },
  { id: "pipeline", labelKey: "nav_pipeline", path: "/admin/pipeline", place: "more" },
  { id: "events", labelKey: "nav_events", path: "/admin/events", place: "more" },
  { id: "campaigns", labelKey: "nav_campaigns", path: "/admin/campaigns", place: "more" },
];

/** Settings has its own button in the header; the catalog prices are reached from it. */
const SETTINGS_PATHS = ["/admin/settings", "/admin/products"];

const within = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

/** The section a page belongs to, detail pages included. `null` when it belongs to none. */
export function currentSection(pathname: string): AdminSectionId | "settings" | null {
  const path = pathname.replace(/^\/[^/]+/, "").replace(/\/$/, "");
  if (SETTINGS_PATHS.some((p) => within(path, p))) return "settings";
  // The Bandeja's path is also the parent of other sections, so it only matches itself.
  const match = ADMIN_SECTIONS.find((s) => !s.external && (s.id === "bandeja" ? path === s.path : within(path, s.path)));
  return match?.id ?? null;
}
