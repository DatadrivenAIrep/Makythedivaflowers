/** Always with cents, and thousands with their comma: $1,193.15. */
export function money(cents: number): string {
  // `|| 0` turns -0 into 0: a negated zero must not read "-$0.00".
  return (cents / 100 || 0).toLocaleString("en-US", { style: "currency", currency: "USD" });
}
