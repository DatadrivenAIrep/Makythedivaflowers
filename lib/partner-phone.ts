/**
 * The number that signs in, so a mistyped one is refused, never cut down to
 * someone else's: 10 digits, or 11 starting with 1. A "+" anywhere, in any
 * width, announces a country code, so only the second form passes with one.
 */
export function partnerPhone10(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10 && !phone.normalize("NFKC").includes("+")) return digits;
  return digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : null;
}
