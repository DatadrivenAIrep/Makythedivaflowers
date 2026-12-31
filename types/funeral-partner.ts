import type { Address } from "@/types/address";

export type PartnerStatus = "none" | "active" | "paused" | "ended";
export type ReferralVia = "web" | "qr" | "phone" | "director" | "confirmed";
export type Terms = { basePct: number; topPct: number; thresholdCents: number | null; payDays: number };
export type Partner = {
  id: string;
  name: string;
  /** Digits only, when the shop saved one. */
  phone?: string;
  address: Address;
  status: PartnerStatus;
  slug: string | null;
  startedOn: string | null;
  endedOn: string | null;
  w9Received: boolean;
  notes: string | null;
};
export type PartnerPerson = { id: string; name: string; phone: string; locale: "en" | "es"; createdAt: string };
