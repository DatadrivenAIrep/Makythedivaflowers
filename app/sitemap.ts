// app/sitemap.ts
import type { MetadataRoute } from "next";
import { PRODUCTS } from "@/data/products";
import { isAvailableNow } from "@/data/product-helpers";
import { BLOG_ARTICLES } from "@/data/blog";
import { locales } from "@/types/locale";
import { LOCAL_CITIES, LOCAL_OCCASIONS } from "@/data/local-seo";
import { OCCASIONS_ALL } from "@/data/occasion-content";
import { productsInShopCategory, type ShopSlug } from "@/lib/shop-categories";

// Seasonal collections are real, indexable pages but only list products in
// season, so each one joins the sitemap only while it has something to show.
const SEASONAL_SHOP_SLUGS: ShopSlug[] = ["fall", "christmas", "valentines"];

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://makythedivaflowers.com";

// Every indexable static route, with the crawl priority we want Google to use.
// Was previously hand-maintained and had drifted: it listed /prom (a 308
// redirect to /corsages-boutonnieres) and omitted /sympathy, /mothers-day and
// three legal pages entirely.
const STATIC_PATHS: { path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] }[] = [
  { path: "", priority: 1.0, changeFrequency: "daily" },
  { path: "shop", priority: 0.9, changeFrequency: "daily" },
  { path: "shop/arrangements", priority: 0.8, changeFrequency: "weekly" },
  { path: "shop/bouquets", priority: 0.8, changeFrequency: "weekly" },
  { path: "shop/roses", priority: 0.8, changeFrequency: "weekly" },
  { path: "shop/exotic", priority: 0.7, changeFrequency: "weekly" },
  { path: "shop/centerpieces", priority: 0.7, changeFrequency: "weekly" },
  { path: "shop/plants", priority: 0.7, changeFrequency: "weekly" },
  { path: "shop/gifts", priority: 0.7, changeFrequency: "weekly" },
  { path: "sympathy", priority: 0.9, changeFrequency: "monthly" },
  { path: "weddings", priority: 0.9, changeFrequency: "monthly" },
  { path: "corsages-boutonnieres", priority: 0.8, changeFrequency: "monthly" },
  { path: "orchids", priority: 0.7, changeFrequency: "monthly" },
  { path: "subscriptions", priority: 0.7, changeFrequency: "monthly" },
  { path: "gift-cards", priority: 0.7, changeFrequency: "monthly" },
  { path: "events", priority: 0.7, changeFrequency: "monthly" },
  { path: "mothers-day", priority: 0.6, changeFrequency: "monthly" },
  { path: "digital-cards", priority: 0.7, changeFrequency: "monthly" },
  { path: "story", priority: 0.6, changeFrequency: "yearly" },
  { path: "blog", priority: 0.8, changeFrequency: "weekly" },
  { path: "contact", priority: 0.8, changeFrequency: "yearly" },
  { path: "flower-delivery", priority: 0.9, changeFrequency: "monthly" },
  { path: "legal/privacy", priority: 0.2, changeFrequency: "yearly" },
  { path: "legal/terms", priority: 0.2, changeFrequency: "yearly" },
  { path: "legal/returns", priority: 0.3, changeFrequency: "yearly" },
  { path: "legal/shipping", priority: 0.3, changeFrequency: "yearly" },
  { path: "legal/sms-consent", priority: 0.2, changeFrequency: "yearly" },
];

const langs = (p: string) =>
  Object.fromEntries([
    ...locales.map((l) => [l, `${SITE}${p ? `/${l}/${p}` : `/${l}`}`]),
    ["x-default", `${SITE}${p ? `/en/${p}` : "/en"}`],
  ]);

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [];
  for (const locale of locales) {
    for (const { path: p, priority, changeFrequency } of STATIC_PATHS) {
      entries.push({
        url: `${SITE}${p ? `/${locale}/${p}` : `/${locale}`}`,
        lastModified: now,
        changeFrequency,
        priority,
        alternates: { languages: langs(p) },
      });
    }
    for (const slug of SEASONAL_SHOP_SLUGS) {
      if (productsInShopCategory(PRODUCTS, slug).length === 0) continue;
      entries.push({
        url: `${SITE}/${locale}/shop/${slug}`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: 0.8,
        alternates: { languages: langs(`shop/${slug}`) },
      });
    }
    for (const product of PRODUCTS.filter((p) => isAvailableNow(p))) {
      entries.push({
        url: `${SITE}/${locale}/product/${product.slug}`,
        // The day the product was published, not the deploy time. Stamping all
        // ~480 product URLs "modified now" on every deploy teaches Google the
        // field is noise, and it then ignores lastmod for the whole sitemap.
        lastModified: product.addedAt ? new Date(product.addedAt + "T00:00:00") : now,
        changeFrequency: "weekly",
        priority: 0.6,
        alternates: { languages: langs(`product/${product.slug}`) },
      });
    }
    // Occasion landing pages. Sympathy keeps its own route, so it is excluded
    // here and covered by the static list above.
    entries.push({
      url: `${SITE}/${locale}/ocasiones`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
      alternates: { languages: langs("ocasiones") },
    });
    for (const occasion of OCCASIONS_ALL.filter((o) => o !== "sympathy")) {
      entries.push({
        url: `${SITE}/${locale}/ocasiones/${occasion}`,
        lastModified: now,
        changeFrequency: "monthly",
        priority: 0.85,
        alternates: { languages: langs(`ocasiones/${occasion}`) },
      });
    }
    // Town and town x occasion landing pages. High priority: these are the
    // pages built to win local search, and they are useless uncrawled.
    for (const city of LOCAL_CITIES) {
      entries.push({
        url: `${SITE}/${locale}/flower-delivery/${city.slug}`,
        lastModified: now,
        changeFrequency: "monthly",
        priority: 0.9,
        alternates: { languages: langs(`flower-delivery/${city.slug}`) },
      });
      for (const occasion of LOCAL_OCCASIONS) {
        entries.push({
          url: `${SITE}/${locale}/flower-delivery/${city.slug}/${occasion.slug}`,
          lastModified: now,
          changeFrequency: "monthly",
          priority: 0.8,
          alternates: {
            languages: langs(`flower-delivery/${city.slug}/${occasion.slug}`),
          },
        });
      }
    }
    for (const article of BLOG_ARTICLES) {
      entries.push({
        url: `${SITE}/${locale}/blog/${article.slug}`,
        lastModified: new Date((article.updated ?? article.date) + "T00:00:00"),
        changeFrequency: "monthly",
        priority: 0.7,
        alternates: { languages: langs(`blog/${article.slug}`) },
      });
    }
  }
  return entries;
}
