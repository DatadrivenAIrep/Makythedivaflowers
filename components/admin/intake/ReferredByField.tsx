"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Select } from "@/components/admin/ui/Field";
import type { FuneralHome } from "@/lib/funeral-homes";

type Props = {
  /** Every saved home; null until they load, and then nothing is judged against them. */
  homes: FuneralHome[] | null;
  value: string;
  onChange: (id: string) => void;
};

/** «Referido por»: the active partners, or nobody. */
export default function ReferredByField({ homes, value, onChange }: Props) {
  const t = useTranslations("admin_intake");
  const [dropped, setDropped] = useState(false);
  const emit = useRef(onChange);
  emit.current = onChange;
  const partners = homes?.filter((h) => h.partnerStatus === "active") ?? [];
  const listed = partners.some((h) => h.id === value);

  // A draft may name a home that stopped being a partner: say so, not just blank it.
  useEffect(() => {
    if (!homes || !value || listed) return;
    setDropped(true);
    emit.current("");
  }, [homes, value, listed]);
  useEffect(() => {
    if (value && listed) setDropped(false);
  }, [value, listed]);

  return (
    <div>
      <Select label={t("referred_by_label")} value={value} onChange={(e) => { setDropped(false); onChange(e.target.value); }}>
        <option value="">{t("referred_by_none")}</option>
        {partners.map((h) => (
          <option key={h.id} value={h.id}>{h.name}</option>
        ))}
        {value && !listed && <option value={value}>{t("referred_by_unknown")}</option>}
      </Select>
      {dropped && !value && <p role="status" className="mt-1.5 text-[13px] text-admin-urgent-ink">{t("referred_by_dropped")}</p>}
    </div>
  );
}
