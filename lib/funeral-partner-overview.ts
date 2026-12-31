// What the panel reads about partner funeral homes. The orders of each home are
// read once and handed to the ledger, so the cost grows with homes, not orders.
import "server-only";
import {
  openMonths, pendingEstimate, pendingOrders, referredOrders, type MonthView, type ReferredOrder,
} from "@/lib/commission-ledger";
import {
  listStatements, paidInYear, proposedCorrections, type CommissionStatement, type Correction,
} from "@/lib/commission-statements";
import { listFuneralHomes } from "@/lib/funeral-homes";
import {
  getPartner, listPartners, monthOf, termsApplyFrom, termsFor, upcomingTerms,
} from "@/lib/funeral-partners";
import { askedForNoTexts, listNotices, noticeText, type NoticeSummary } from "@/lib/partner-notices";
import { listPeople, portalOpen } from "@/lib/partner-people";
import type { SendState } from "@/lib/partner-request-sms";
import { portalRequest, type PortalRequest } from "@/lib/partner-request-view";
import { dueSoon, listRequests, waitingRequests, type DueSoon, type PartnerRequest } from "@/lib/partner-requests";
import { buttonSnippet, referralQrUrl, referralUrl } from "@/lib/referral-link";
import { siteBaseUrl } from "@/lib/site-url";
import { ordersBoughtByHome, possibleReferrals, type PossibleReferral } from "@/lib/referral-storage";
import { twilioDryRun, twilioPhoneNumber, twilioSmsEnabled } from "@/lib/twilio-config";
import type { Partner, PartnerPerson, Terms } from "@/types/funeral-partner";
import type { OrderFulfillment } from "@/types/order";

export type PartnerRow = Partner & {
  monthSalesCents: number; monthCommissionCents: number; pendingCents: number; dueCents: number;
  /** Sent to a family that can still pay. */
  waitingRequests: number;
};

export type Overview = {
  partners: PartnerRow[];
  /** Saved homes without an agreement. */
  candidates: { id: string; name: string; city: string }[];
  possible: PossibleReferral[];
  /** Paid orders two days past their date that nobody marked delivered. */
  undelivered: { homeId: string; homeName: string; orderId: string; orderNumber: number | null; recipientName: string | null; method: OrderFulfillment["method"]; dueDate: string }[];
  toClose: { homeId: string; homeName: string; month: string }[];
  toPay: { homeId: string; homeName: string; statementId: string; number: string; totalCents: number; dueDate: string }[];
  /** Due today or tomorrow and not paid, the first one due first. */
  unpaidSoon: { homeId: string; homeName: string; requestId: string; soon: DueSoon; dueTime: string; recipientName: string; payerName: string; totalCents: number }[];
};

/** What the director sees of a request, plus its id: the panel's routes go by it. */
export type PanelRequest = Omit<PortalRequest, "repeat"> & { id: string; soon: DueSoon | null };

export type PartnerDetail = {
  partner: Partner;
  terms: Terms;
  nextTerms: { month: string; terms: Terms } | null;
  links: { url: string; qrUrl: string; snippetEn: string; snippetEs: string } | null;
  months: MonthView[];
  pending: ReferredOrder[];
  statements: CommissionStatement[];
  corrections: Correction[];
  /** The month new terms would start in if saved today. */
  termsApplyFrom: string;
  paidThisYearCents: number;
  /** Orders whose buyer has the home's own phone and the shop has not confirmed. */
  buyerIsHome: string[];
  people: PartnerPerson[];
  /** Ids of the people who asked for no messages. */
  optedOut: string[];
  /** Texts are off or in test mode, so no sign-in code goes out. */
  smsOff: boolean;
  /** The number the shop's texts come from, when it is set. */
  textsFrom: string | null;
  /** Where the home's people sign in, the same for every home. */
  portalUrl: string;
  /** Whether they get in today. */
  portalOpen: boolean;
  /** Reports someone was told about. */
  notices: NoticeSummary[];
  /** The exact SMS of each report that can be announced, by its id. */
  noticeTexts: Record<string, { en: string; es: string }>;
  /** What its directors sent and is not paid, newest first. */
  requests: PanelRequest[];
};

const byDueDate = (a: { dueDate: string }, b: { dueDate: string }) => a.dueDate.localeCompare(b.dueDate);

export function panelRequest(r: PartnerRequest, send?: SendState): PanelRequest {
  const { repeat: _repeat, ...seen } = portalRequest(r, send);
  return { id: r.id, soon: dueSoon(r), ...seen };
}

export function getOverview(today: string): Overview {
  const current = monthOf(today);
  const undelivered: Overview["undelivered"] = [];
  const toClose: Overview["toClose"] = [];
  const toPay: Overview["toPay"] = [];
  const waiting = waitingRequests();

  const partners = listPartners().map((partner) => {
    const home = { homeId: partner.id, homeName: partner.name };
    const orders = referredOrders(partner.id, today);
    const months = openMonths(partner.id, today, orders);
    const open = listStatements(partner.id).filter((s) => s.status === "open");

    for (const { orderId, orderNumber, recipientName, method, dueDate, paidNotDelivered } of orders) {
      if (paidNotDelivered) {
        undelivered.push({ ...home, orderId, orderNumber, recipientName, method, dueDate });
      }
    }
    for (const m of months) {
      if (m.month < current && (m.lines.length > 0 || m.adjustments.length > 0)) {
        toClose.push({ ...home, month: m.month });
      }
    }
    for (const s of open) {
      toPay.push({ ...home, statementId: s.id, number: s.number, totalCents: s.totalCents, dueDate: s.dueDate });
    }

    const thisMonth = months.find((m) => m.month === current);
    return {
      ...partner,
      monthSalesCents: thisMonth?.salesCents ?? 0,
      monthCommissionCents: thisMonth?.commissionCents ?? 0,
      pendingCents: pendingEstimate(partner.id, today, orders).commissionCents,
      dueCents: open.reduce((sum, s) => sum + s.totalCents, 0),
      waitingRequests: waiting.filter((r) => r.homeId === partner.id).length,
    };
  });

  return {
    partners,
    candidates: listFuneralHomes()
      .filter((h) => h.partnerStatus === "none")
      .map((h) => ({ id: h.id, name: h.name, city: h.address.city })),
    possible: possibleReferrals(),
    undelivered: undelivered.sort(byDueDate),
    toClose,
    toPay: toPay.sort(byDueDate),
    unpaidSoon: waiting.flatMap((r) => {
      const soon = dueSoon(r);
      return soon ? [{
        homeId: r.homeId, homeName: r.homeName, requestId: r.id, soon, dueTime: r.fulfillment.window.time ?? "",
        recipientName: r.fulfillment.recipient.name, payerName: r.payer.name, totalCents: r.totals.totalCents,
      }] : [];
    }),
  };
}

/** Also answers for a saved home with no agreement yet: it has terms to offer and nothing else. */
export function getPartnerDetail(id: string, today: string): PartnerDetail | null {
  const partner = getPartner(id);
  if (!partner) return null;
  const { slug } = partner;
  const agreed = partner.startedOn !== null;
  const orders = agreed ? referredOrders(id, today) : [];
  const statements = listStatements(id);
  const open = portalOpen(partner, today);
  const people = listPeople(id);
  return {
    partner,
    terms: termsFor(id, monthOf(today)),
    nextTerms: upcomingTerms(id, today),
    links: slug
      ? {
          url: referralUrl(slug),
          qrUrl: referralQrUrl(slug),
          snippetEn: buttonSnippet(slug, "en"),
          snippetEs: buttonSnippet(slug, "es"),
        }
      : null,
    months: agreed ? openMonths(id, today, orders) : [],
    pending: agreed ? pendingOrders(id, today, orders) : [],
    statements,
    corrections: proposedCorrections(id),
    termsApplyFrom: termsApplyFrom(id, today),
    paidThisYearCents: paidInYear(id, today.slice(0, 4)),
    buyerIsHome: ordersBoughtByHome(partner),
    people,
    optedOut: people.filter((p) => askedForNoTexts(p.phone)).map((p) => p.id),
    smsOff: !twilioSmsEnabled() || twilioDryRun(),
    textsFrom: twilioPhoneNumber() || null,
    portalUrl: `${siteBaseUrl()}/en/partners`,
    portalOpen: open,
    notices: listNotices(id),
    noticeTexts: Object.fromEntries(
      !open || !slug ? [] : statements.filter((s) => s.status !== "void")
        .map((s) => [s.id, { en: noticeText(s, slug, "en"), es: noticeText(s, slug, "es") }]),
    ),
    // The paid ones are already among the home's orders.
    requests: listRequests(id).filter((r) => r.state !== "paid").map((r) => panelRequest(r)),
  };
}
