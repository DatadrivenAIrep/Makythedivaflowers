/** Always with cents, and thousands with their comma: $1,193.15. */
export function money(cents: number): string {
  // `|| 0` turns -0 into 0: a negated zero must not read "-$0.00".
  return (cents / 100 || 0).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

/**
 * An amount as people type it, in cents: "1,250.50", "12,50", "$60". Null when it can't be told.
 * A comma before exactly three digits is a thousand; before one or two, the decimals.
 */
export function readAmount(text: string): number | null {
  const typed = text.replace(/[$\s]/g, "");
  const plain = /^\d{1,3}(,\d{3})+(\.\d*)?$/.test(typed) ? typed.replace(/,/g, "") : typed.replace(/,(?=\d{0,2}$)/, ".");
  return /^(\d+\.?\d*|\.\d+)$/.test(plain) ? Math.round(parseFloat(plain) * 100) : null;
}
