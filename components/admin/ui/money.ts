/** Always with cents, and thousands with their comma: $1,193.15. */
export function money(cents: number): string {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}
