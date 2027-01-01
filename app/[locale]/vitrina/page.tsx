import type { Metadata } from "next";
import VitrinaScreen from "@/components/tv-showcase/VitrinaScreen";
import { buildShowcase, type TvSlide } from "@/lib/tv-showcase";
import { getTvVisibility } from "@/lib/tv-showcase-storage";
import { getPricedProducts } from "@/lib/product-prices";
import { getAllImageOverrides, applyImageOverrides, type ImageOverride } from "@/lib/product-images";
import { getSalesRanking } from "@/lib/product-sales";
import { getSetting, SETTING_GOOGLE_REVIEW_URL } from "@/lib/settings-storage";
import { qrSvgDataUri } from "@/lib/digital-card-qr";
import { buildVerticalShowcase, type VerticalTvSlide } from "@/lib/vitrina-vertical";

// Every load reads today's prices, photos, sales and Maky's TV choices.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Vitrina · Diva Flowers",
  robots: { index: false, follow: false },
};

function imageOverrides(): ImageOverride[] {
  try {
    return getAllImageOverrides();
  } catch (err) {
    // Catalog photos beat a blank TV.
    console.error("[vitrina] image overrides unavailable", err);
    return [];
  }
}

export default async function VitrinaPage() {
  const products = applyImageOverrides(getPricedProducts(), imageOverrides());
  const opts = { visibility: getTvVisibility(), sales: getSalesRanking() };
  const [tv, vertical] = await Promise.all([
    Promise.all(buildShowcase(products, opts).map(async (s): Promise<TvSlide> => ({ ...s, qr: await qrSvgDataUri(s.url) }))),
    Promise.all(
      buildVerticalShowcase(products, { ...opts, reviewUrl: getSetting(SETTING_GOOGLE_REVIEW_URL) }).map(
        async (s): Promise<VerticalTvSlide> => ({ ...s, qr: s.url && (await qrSvgDataUri(s.url)) }),
      ),
    ),
  ]);
  return <VitrinaScreen tv={tv} vertical={vertical} />;
}
