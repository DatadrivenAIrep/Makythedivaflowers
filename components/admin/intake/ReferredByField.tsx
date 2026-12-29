"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Select } from "@/components/admin/ui/Field";
import type { FuneralHome } from "@/lib/funeral-homes";

/** «Referido por»: the active partners, or nobody. */
export default function ReferredByField({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const t = useTranslations("admin_intake");
  // null until the list arrives (or if it never does): nothing is judged against it.
  const [partners, setPartners] = useState<FuneralHome[] | null>(null);
  const emit = useRef(onChange);
  emit.current = onChange;

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/funeral-homes", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { homes?: FuneralHome[] } | null) => {
        if (!cancelled && d?.homes) setPartners(d.homes.filter((h) => h.partnerStatus === "active"));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const listed = partners?.some((h) => h.id === value) ?? false;
  // A draft may name a home that stopped being a partner.
  useEffect(() => {
    if (partners && value && !listed) emit.current("");
  }, [partners, value, listed]);

  return (
    <Select label={t("referred_by_label")} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{t("referred_by_none")}</option>
      {partners?.map((h) => (
        <option key={h.id} value={h.id}>{h.name}</option>
      ))}
      {value && !listed && <option value={value}>{t("referred_by_unknown")}</option>}
    </Select>
  );
}
