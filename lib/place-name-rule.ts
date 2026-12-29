// Shared by the web checkout and the panel's forms. Picking an address or a
// suggestion replaces it whole, place name included; this covers typing.

const houseNumber = (street: string | undefined) => /^\s*(\d+(?:-\d+)?)/.exec(street ?? "")?.[1] ?? "";

/**
 * Fixing a typo keeps the place name; another house number, or an emptied
 * street, is another place and drops it. Every edit is compared with the one
 * before, so the number is still the one the name came with. `typed` is what
 * the person wrote in the place field themselves: that one stays.
 */
export function withTypedStreet<A extends { street1?: string; placeName?: string }>(
  address: A,
  street1: string,
  typed: string | undefined,
): A {
  const next = { ...address, street1 };
  const moved = !street1.trim() || houseNumber(street1) !== houseNumber(address.street1);
  if (moved && next.placeName !== typed) delete next.placeName;
  return next;
}
