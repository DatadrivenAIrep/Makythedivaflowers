"use client";
import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CaretDown } from "@phosphor-icons/react/dist/ssr";
import { useTranslations } from "next-intl";
import { useDisclosure } from "@/components/admin/ui/useDisclosure";
import { ADMIN_SECTIONS, type AdminSectionId } from "./admin-sections";

const SECTIONS = ADMIN_SECTIONS.filter((s) => s.place === "more");

/** «Más»: the sections that don't fit in the tab row. Names the current one when it is in here. */
export default function MoreSections({ locale, current }: { locale: string; current: AdminSectionId | "settings" | null }) {
  const t = useTranslations("admin_dashboard");
  const pathname = usePathname();
  const { open, setOpen, panelId: id, rootRef, triggerRef, onBlur } = useDisclosure();
  const here = SECTIONS.find((s) => s.id === current);

  useEffect(() => { setOpen(false); }, [pathname, setOpen]);

  return (
    <div ref={rootRef} className="relative shrink-0" onBlur={onBlur}>
      <button ref={triggerRef} type="button" aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
        className={`flex min-h-11 items-center gap-1 whitespace-nowrap border-b-2 px-1 pt-0.5 focus-visible:outline-offset-[-2px] ${
          here ? "border-rouge font-bold text-ink" : "border-transparent text-mute-500 hover:text-ink"
        }`}>
        {here ? `${t("nav_more")} · ${t(here.labelKey)}` : t("nav_more")}
        <CaretDown size={14} weight="bold" aria-hidden className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div id={id} className="absolute right-0 top-full z-20 mt-1 max-h-[calc(100dvh-8rem)] w-60 overflow-y-auto rounded-admin-card border border-admin-line bg-white p-1.5 shadow-[0_16px_44px_-12px_rgb(14_13_12/0.28)]">
          {SECTIONS.map((s) => (
            <Link key={s.id} href={`/${locale}${s.path}`} aria-current={s.id === current ? "page" : undefined}
              onClick={() => setOpen(false)}
              className={`flex min-h-11 items-center rounded-xl px-3 ${
                s.id === current ? "bg-admin-brand font-bold text-admin-brand-ink" : "text-ink hover:bg-admin-neutral"
              }`}>{t(s.labelKey)}</Link>
          ))}
        </div>
      )}
    </div>
  );
}
