"use client";
import { useTranslations, useLocale } from "next-intl";
import { formatDateTime } from "@/lib/format-datetime";
import type { OrderChange } from "@/types/order";

export default function OrderHistoryList({ history }: { history: OrderChange[] }) {
  const t = useTranslations("admin_orders");
  const locale = useLocale();
  if (history.length === 0) {
    return <p className="text-mute-500">{t("no_changes")}</p>;
  }
  const ordered = [...history].reverse(); // newest first
  return (
    <ul className="space-y-2.5">
      {ordered.map((c) => (
        <li key={c.id} className="text-sm [overflow-wrap:anywhere]">
          <div>
            <span className="text-mute-500">{formatDateTime(c.at, locale)}</span>{" · "}
            <span className="font-bold">{c.actor}</span>{" · "}
            <span>{c.summary}</span>
          </div>
          {c.changes && c.changes.length > 0 && (
            <ul className="ml-3 mt-1 space-y-0.5 text-mute-600">
              {c.changes.map((d, i) => (
                <li key={i}>
                  {d.label}: <span className="line-through">{d.before ?? "—"}</span> → <span className="font-medium">{d.after ?? "—"}</span>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}
