/** The server codes the panel explains in its own words; anything else gets the general message. */
const EXPLAINED = [
  "slug_invalid", "slug_taken", "slug_locked", "start_future", "start_invalid", "start_locked", "terms_invalid", "zip_not_in_zone", "address_not_in_zone", "phone_invalid",
  "has_partnership", "partner_not_found", "status_invalid",
  "order_not_found", "event_order", "house_account", "out_of_dates",
  "not_found", "month_not_over", "already_closed", "earlier_month_open", "nothing_to_close",
  "not_open", "not_paid", "paid_invalid", "paid_future", "paid_early", "already_paid", "not_latest",
  "adjustment_invalid", "adjustment_locked", "adjustment_id_used", "correction_changed", "month_changed",
  "no_agreement", "person_exists", "person_not_found",
  "statement_void", "portal_closed", "no_people", "sms_disabled",
];

/** What the panel explains about a request that waits for payment. */
const ABOUT_REQUEST = ["already_paid", "stripe_unavailable", "not_active", "not_waiting", "not_found"];

/** The message key for an answer that was not ok. */
export async function errorKey(res: Response, about?: "request"): Promise<string> {
  if (res.status === 401) return "error_session";
  const { error } = (await res.json().catch(() => ({}))) as { error?: string };
  if (about && error && ABOUT_REQUEST.includes(error)) return `request_error_${error}`;
  return error && EXPLAINED.includes(error) ? `error_${error}` : "error_generic";
}
