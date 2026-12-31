"use client";
import { useEffect } from "react";

/** Tells the shop which funeral home's page was opened. Shows nothing, not even when it fails. */
export function RememberReferral({ slug }: { slug: string }) {
  useEffect(() => {
    fetch("/api/referral", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ slug }),
      cache: "no-store",
      // The family may already be on its way to a piece.
      keepalive: true,
    }).catch(() => {});
  }, [slug]);
  return null;
}
