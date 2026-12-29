// Shared by the web checkout and the panel's forms. Picking an address or a
// suggestion replaces it whole, place name included; this covers typing.

/**
 * Typing another street points somewhere else, so a place name that came with
 * the old address (prefilled or picked) goes. `typed` is what the person wrote
 * in the place field themselves: that one stays.
 */
export function withTypedStreet<A extends { street1?: string; placeName?: string }>(
  address: A,
  street1: string,
  typed: string | undefined,
): A {
  const next = { ...address, street1 };
  if (next.placeName !== typed) delete next.placeName;
  return next;
}
