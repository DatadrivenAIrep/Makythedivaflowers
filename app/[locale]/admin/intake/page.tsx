import Image from "next/image";
import { ArrowLeft } from "@phosphor-icons/react/dist/ssr";
import { getTranslations } from "next-intl/server";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import IntakeForm from "@/components/admin/intake/IntakeForm";
import { LocaleSwitcher } from "@/components/nav/LocaleSwitcher";
import type { Locale } from "@/types/locale";
import { PRODUCTS } from "@/data/products";
import { getAllPriceOverrides, applyPriceOverrides } from "@/lib/product-prices";
import { getOrder } from "@/lib/order-storage";
import { repeatOrderPayload } from "@/lib/repeat-order";

export default async function IntakePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  const sp = await searchParams;
  const t = await getTranslations("admin_dashboard");
  const products = applyPriceOverrides(PRODUCTS, getAllPriceOverrides());
  // "Repetir orden" from an order's detail: start from that order.
  const repeatId = typeof sp.repeat === "string" ? sp.repeat : undefined;
  const repeatOrder = repeatId ? await getOrder(repeatId) : null;
  const repeat = repeatOrder ? repeatOrderPayload(repeatOrder, products) : null;
  return (
    <>
      {/* No section tabs here: nobody should leave a half-taken order by a wrong tap. */}
      <header className="sticky top-0 z-10 border-b border-admin-line bg-white">
        <div className="mx-auto flex max-w-[1216px] items-center gap-3 px-4 py-2 sm:px-8">
          <span className="size-9 shrink-0 overflow-hidden rounded-full border border-admin-line">
            <Image src="/brand/logo-mark.webp" alt="" width={72} height={72} priority className="size-full scale-[1.35] object-cover" />
          </span>
          <AdminButton href={`/${locale}/admin/dashboard`} variant="ghost" icon={ArrowLeft}>{t("nav_bandeja")}</AdminButton>
          <div className="ml-auto"><LocaleSwitcher current={locale as Locale} /></div>
        </div>
      </header>
      <IntakeForm
        // A new key per repeated order, so moving between them starts each form fresh.
        key={repeat?.from.id ?? "new"}
        products={products}
        repeat={repeat}
        repeatMissing={Boolean(repeatId) && !repeat}
      />
    </>
  );
}
