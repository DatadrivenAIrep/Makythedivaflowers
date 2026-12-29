/** The server codes the panel explains in its own words; anything else gets the general message. */
const EXPLAINED = [
  "slug_invalid", "slug_taken", "slug_locked", "terms_invalid", "zip_not_in_zone", "phone_invalid",
  "has_partnership", "partner_not_found", "status_invalid",
  "order_not_found", "event_order", "house_account", "out_of_dates",
];

/** The message key for an answer that was not ok. */
export async function errorKey(res: Response): Promise<string> {
  if (res.status === 401) return "error_session";
  const { error } = (await res.json().catch(() => ({}))) as { error?: string };
  return error && EXPLAINED.includes(error) ? `error_${error}` : "error_generic";
}
