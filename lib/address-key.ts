import type { Address } from "@/types/address";

// Same street + apt + ZIP is the same place, however it was capitalized,
// punctuated or spaced. Shared by the server (recipient history, funeral homes)
// and the intake form, so "is this the address already on the order?" agrees.
export function addressKey(a: Pick<Address, "street1" | "street2" | "zip">): string {
  const norm = (v: string | undefined) => (v ?? "").toLowerCase().replace(/[.,#]/g, "").replace(/\s+/g, " ").trim();
  return `${norm(a.street1)}|${norm(a.street2)}|${(a.zip ?? "").slice(0, 5)}`;
}

export function sameAddress(a: Pick<Address, "street1" | "street2" | "zip">, b: Pick<Address, "street1" | "street2" | "zip">): boolean {
  return addressKey(a) === addressKey(b);
}

const STREET_WORDS: Record<string, string> = {
  avenue: "ave", av: "ave", street: "st", road: "rd", boulevard: "blvd", drive: "dr", lane: "ln", place: "pl",
  court: "ct", parkway: "pkwy", highway: "hwy", turnpike: "tpke", tpk: "tpke", terrace: "ter", square: "sq",
  north: "n", south: "s", east: "e", west: "w",
};

/**
 * The same building: "75 Mineola Avenue, Chapel B" is at "75 Mineola Ave".
 * Looser than sameAddress, which tells apartments apart. When in doubt, no.
 */
export function sameBuilding(a: Pick<Address, "street1" | "zip">, b: Pick<Address, "street1" | "zip">): boolean {
  const key = (x: Pick<Address, "street1" | "zip">) => {
    const words = (x.street1 ?? "").toLowerCase().replace(/[.,#]/g, " ").trim().split(/\s+/).filter(Boolean);
    const zip = (x.zip ?? "").trim().slice(0, 5);
    return words.length > 0 && zip ? `${words.map((w) => STREET_WORDS[w] ?? w).join(" ")}|${zip}` : null;
  };
  const place = key(a);
  return place !== null && place === key(b);
}

/** Street and apartment as people read them: "1 Main St, Apt 4B". */
export function streetLine(a: Pick<Address, "street1" | "street2">): string {
  return a.street2 ? `${a.street1}, ${a.street2}` : a.street1;
}
