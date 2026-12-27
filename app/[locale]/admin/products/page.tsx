import { PRODUCTS } from "@/data/products";
import { getAllPriceOverrides } from "@/lib/product-prices";
import { getAllImageOverrides } from "@/lib/product-images";
import { getTvVisibility } from "@/lib/tv-showcase-storage";
import DashboardShell from "@/components/admin/dashboard/DashboardShell";
import ProductPricesPage from "@/components/admin/products/ProductPricesPage";

export default async function AdminProductsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const overrides = getAllPriceOverrides();
  const imageOverrides = getAllImageOverrides();
  const tvVisibility = Object.fromEntries(getTvVisibility());
  return (
    <DashboardShell locale={locale}>
      <ProductPricesPage
        products={PRODUCTS}
        initialOverrides={overrides}
        initialImageOverrides={imageOverrides}
        initialTvVisibility={tvVisibility}
      />
    </DashboardShell>
  );
}
