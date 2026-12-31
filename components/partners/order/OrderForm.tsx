"use client";
import { useState } from "react";
import { flushSync } from "react-dom";
import { useTranslations } from "next-intl";
import { fieldId } from "@/components/partners/order/OrderField";
import { PORTAL_LINK, PORTAL_PRIMARY } from "@/components/partners/styles";
import type { OrderProblems } from "@/lib/partner-order-draft";

/** What is missing shows only after they try to continue, and then follows what they type. */
export function useProblems(find: (now: Date) => OrderProblems) {
  const [tried, setTried] = useState(false);
  return {
    problems: tried ? find(new Date()) : {},
    /** False, with the focus on the first field, when something is missing. */
    check(before?: (found: OrderProblems) => void): boolean {
      const found = find(new Date());
      const [first] = Object.keys(found);
      if (!first) return true;
      flushSync(() => {
        setTried(true);
        before?.(found);
      });
      document.getElementById(fieldId(first))?.focus();
      return false;
    },
  };
}

type Props = { onSubmit: () => void; onBack: () => void; next: string; children: React.ReactNode };

export function OrderForm({ onSubmit, onBack, next, children }: Props) {
  const t = useTranslations("partner_portal.order");
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="mt-6 max-w-xl space-y-6"
    >
      {children}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2">
        <button type="submit" className={`${PORTAL_PRIMARY} max-sm:w-full`}>{next}</button>
        <button type="button" onClick={onBack} className={PORTAL_LINK}>{t("back")}</button>
      </div>
    </form>
  );
}
