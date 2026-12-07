// data/blog/index.ts
import type { BlogArticle } from "./types";
import { christmasFlowersCenterpieces } from "./articles/christmas-flowers-centerpieces";
import { exoticTropicalFlowers } from "./articles/exotic-tropical-flowers";
import { hospitalFlowerDelivery } from "./articles/hospital-flower-delivery";
import { makeFlowersLastLonger } from "./articles/make-flowers-last-longer";
import { petSafeFlowers } from "./articles/pet-safe-flowers";
import { roseColorMeanings } from "./articles/rose-color-meanings";
import { sameDayDeliveryLongIsland } from "./articles/same-day-delivery-long-island";
import { sympathyFlowersEtiquette } from "./articles/sympathy-flowers-etiquette";
import { valentinesDayFlowers } from "./articles/valentines-day-flowers";
import { whatToWriteOnAFlowerCard } from "./articles/what-to-write-on-a-flower-card";

/**
 * Newest first; ties keep this order, so the top of the list is the editor's
 * pick for the index. To publish an article: add its file under ./articles and
 * list it here — the page, sitemap and schema all read from this array.
 */
export const BLOG_ARTICLES: BlogArticle[] = [
  christmasFlowersCenterpieces,
  makeFlowersLastLonger,
  whatToWriteOnAFlowerCard,
  sympathyFlowersEtiquette,
  sameDayDeliveryLongIsland,
  roseColorMeanings,
  exoticTropicalFlowers,
  valentinesDayFlowers,
  petSafeFlowers,
  hospitalFlowerDelivery,
].sort((a, b) => b.date.localeCompare(a.date));

export function getBlogArticle(slug: string): BlogArticle | undefined {
  return BLOG_ARTICLES.find((a) => a.slug === slug);
}

/** Other articles to read next: same category first, then the rest, in list order. */
export function relatedArticles(article: BlogArticle, count = 3): BlogArticle[] {
  const others = BLOG_ARTICLES.filter((a) => a.slug !== article.slug);
  return [
    ...others.filter((a) => a.category === article.category),
    ...others.filter((a) => a.category !== article.category),
  ].slice(0, count);
}
