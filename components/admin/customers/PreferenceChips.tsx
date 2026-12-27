"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import ChipEditor from "@/components/admin/ui/ChipEditor";
import type { StatusTone } from "@/components/admin/ui/status-tones";
import type { PreferenceKind } from "@/lib/customer-dates";
import type { PreferencesMap } from "@/lib/customer-dates-storage";
import ProfileCard from "./ProfileCard";

type Props = { customerId: string; initial: PreferencesMap; suggestions: PreferencesMap };

const GROUPS: Array<{ kind: PreferenceKind; labelKey: string; tone: StatusTone }> = [
  { kind: "favorite_flower", labelKey: "pref_favorite_flower", tone: "neutral" },
  { kind: "favorite_color", labelKey: "pref_favorite_color", tone: "neutral" },
  { kind: "dislike", labelKey: "pref_dislike", tone: "urgent" },
];

export default function PreferenceChips({ customerId, initial, suggestions }: Props) {
  const t = useTranslations("admin_customers");
  const [prefs, setPrefs] = useState<PreferencesMap>(initial);
  const [error, setError] = useState(false);

  async function mutate(method: "POST" | "DELETE", kind: PreferenceKind, value: string): Promise<boolean> {
    try {
      const res = await fetch(`/api/admin/customers/${customerId}/preferences`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, value }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setPrefs(((await res.json()) as { preferences: PreferencesMap }).preferences);
      setError(false);
      return true;
    } catch {
      setError(true);
      return false;
    }
  }

  return (
    <ProfileCard title={t("prefs_section")} error={error && t("error_save")}>
      <div className="flex flex-col gap-4">
        {GROUPS.map((g) => (
          <ChipEditor key={g.kind} label={t(g.labelKey)} items={prefs[g.kind]} tone={g.tone} suggestions={suggestions[g.kind]}
            addLabel={t("pref_add")} placeholder={t("pref_placeholder")} removeLabel={(name) => t("remove_item", { name })}
            onAdd={(v) => mutate("POST", g.kind, v)} onRemove={(v) => mutate("DELETE", g.kind, v)} />
        ))}
      </div>
    </ProfileCard>
  );
}
