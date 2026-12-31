import Link from "next/link";
import { CaretRight } from "@phosphor-icons/react/dist/ssr";
import { useTranslations } from "next-intl";
import Card from "@/components/admin/ui/Card";
import EmptyState from "@/components/admin/ui/EmptyState";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import type { AttentionItem } from "@/lib/attention";

const ROW = "flex min-h-11 w-full items-center gap-3 rounded-xl bg-admin-soft px-3 py-2.5 text-left text-[15px] font-medium text-ink transition-colors hover:bg-mute-100/60";

function Label({ children }: { children: string }) {
  return (
    <>
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{children}</span>
      <CaretRight size={16} weight="bold" aria-hidden className="shrink-0 text-mute-500" />
    </>
  );
}

export default function NewRequests({ locale, items, loaded, onOpen }: { locale: string; items: AttentionItem[]; loaded: boolean; onOpen: (id: string) => void }) {
  const t = useTranslations("admin_dashboard");
  return (
    <section>
      <Card className="space-y-2">
        <SectionTitle title={t("new_requests")} note={loaded ? items.length : undefined} />
        {items.length === 0 ? <EmptyState loaded={loaded}>{t("no_new_requests")}</EmptyState> : (
          <ul className="space-y-2">
            {items.map((item) => (
              <li key={item.id}>
                {item.href
                  ? <Link href={`/${locale}${item.href}`} className={ROW}><Label>{item.label}</Label></Link>
                  : <button type="button" onClick={() => onOpen(item.id)} className={ROW}><Label>{item.label}</Label></button>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  );
}
