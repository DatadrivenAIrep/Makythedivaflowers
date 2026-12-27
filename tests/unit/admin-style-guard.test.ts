import { readFileSync, readdirSync } from "node:fs";
import { it, expect } from "vitest";

/** Tailwind's factory palette. The panel has its own tones (`--admin-*` in styles/tokens.css). */
const FACTORY =
  /\b(?:bg|text|border|ring|from|to|divide|fill|stroke|outline)(?:-[lrtbxy])?-(?:red|rose|pink|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|stone|slate|gray|zinc)-\d{2,3}\b/g;

/** Files already redesigned; grows with each delivery. */
const REDESIGNED = [
  ...["AdminButton", "BandejaView", "PendingCard", "SmsInboxWidget", "ReceivablesSection", "NewRequests", "ActivityFeed",
    "OrderActions", "OrderDetailDrawer", "OrderEditForm", "OrderHistoryList", "DigitalCardSection", "InvoiceSendPanel", "DeliverSheet",
    "RunSheetView", "RunSheetList", "CashCloseView", "CashCollected", "CashCount", "AmountRow",
    "LedgerFilters", "MoreSections", "LedgerView", "LedgerRow", "LedgerBulkBar"]
    .map((f) => `components/admin/dashboard/${f}.tsx`),
  ...["CustomerBlock", "ChannelPicker", "LanguagePicker", "AddressAutocomplete",
    "FulfillmentBlock", "FuneralHomePicker", "CardMessageField", "ProductPicker", "CartLines",
    "CartTotals", "TaxExemptToggle", "PromoField", "PaymentBlock", "IntakeForm", "IntakeNotices", "SaveBar", "DraftsDrawer"].map((f) => `components/admin/intake/${f}.tsx`),
  "components/admin/TaxExemptFields.tsx",
  ...readdirSync("components/admin/accounts").map((f) => `components/admin/accounts/${f}`),
  ...readdirSync("components/admin/occasions").map((f) => `components/admin/occasions/${f}`),
  ...readdirSync("components/admin/customers").map((f) => `components/admin/customers/${f}`),
  ...readdirSync("components/admin/promos").map((f) => `components/admin/promos/${f}`),
  ...readdirSync("components/admin/gift-cards").map((f) => `components/admin/gift-cards/${f}`),
  ...readdirSync("components/admin/metrics").map((f) => `components/admin/metrics/${f}`),
  ...readdirSync("components/admin/events").map((f) => `components/admin/events/${f}`),
  ...readdirSync("components/admin/products").map((f) => `components/admin/products/${f}`),
  ...readdirSync("components/admin/settings").map((f) => `components/admin/settings/${f}`),
  ...readdirSync("components/admin/campaigns").map((f) => `components/admin/campaigns/${f}`),
  ...readdirSync("components/admin/pipeline").map((f) => `components/admin/pipeline/${f}`),
  ...readdirSync("components/admin/messages").map((f) => `components/admin/messages/${f}`),
  ...readdirSync("components/admin/ui").map((f) => `components/admin/ui/${f}`),
];

it.each(REDESIGNED)("%s uses no factory colors", (file) => {
  expect(readFileSync(file, "utf8").match(FACTORY) ?? []).toEqual([]);
});

/** Plain `bg-bone` is the page's own color: a card painted with it would vanish. */
const BONE = /(?<![:\w-])bg-bone(?![\w/-])/g;
const ALLOWED: Record<string, number> = {
  "components/admin/tv/TvBoard.tsx": 1, // the shop TV, not part of the panel
  "components/admin/dashboard/DashboardShell.tsx": 1, // the page itself
  "components/admin/intake/IntakeForm.tsx": 1, // the page itself
};

it("no card uses the page's color", () => {
  const files = readdirSync("components/admin", { recursive: true, encoding: "utf8" })
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => `components/admin/${f}`);
  const found = Object.fromEntries(
    files.map((f) => [f, (readFileSync(f, "utf8").match(BONE) ?? []).length] as const).filter(([, n]) => n > 0),
  );
  expect(found).toEqual(ALLOWED);
});
