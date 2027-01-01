import type { Product } from "@/types/product";
import { isAvailableNow, sortProducts, startingPriceCents } from "@/data/product-helpers";
import { REVIEWS_AGGREGATE } from "@/data/reviews";
import { LISTING_URL, LONG_REVIEWS, SHORT_REVIEWS, type ScreenReview } from "@/data/vitrina-reviews";
import { SITE } from "@/data/site";
import { SUBSCRIPTION_PLANS } from "@/data/subscription-plans";
import {
  CUTOUTS, EXTRAS, FILMS, HERO_COUNT, HERO_FILM_BY_SLUG, HERO_WALLS, LOOP, SHELVES, SYMPATHY_SLUGS, VALENTINE_LEAD_DAYS,
  VALENTINE_ONLY, VALENTINE_SLUGS, WALLS, WALL_BY_SLUG,
  type FilmConfig, type FilmId, type LoopEntry, type ShelfConfig, type ShelfId, type Wall,
} from "@/data/vitrina-vertical";
import { DIGITAL_CARD_ID } from "@/lib/digital-card-offer";
import { productImageDims } from "@/lib/product-image-dims";
import { dayDiff, shopDateStr } from "@/lib/tv-slots";
import { formatUsd, hasTvQualityCover, isTvVisible, showcasePrice, type TvVisibility } from "@/lib/tv-showcase";

type L = { en: string; es: string };

/** `cut`: the arrangement without its background. Otherwise, the whole catalog photo. */
export type ScenePhoto = { src: string; width: number; height: number; cut: boolean };

/** An amount on its own ("$75"), or a phrase when the piece is quoted ("Made to order"). */
export type ScenePrice = { from: boolean; text: string };

export type ScenePiece = { id: string; name: L; price: ScenePrice; photo: ScenePhoto; url: string };

type Base = { key: string; url: string | null };

export type VerticalSlide =
  | (Base & { kind: "hero"; label: string; piece: ScenePiece; wall: Wall; film: string | null })
  | (Base & { kind: "shelf"; title: L; wall: Wall; sympathy: boolean; pieces: ScenePiece[] })
  | (Base & { kind: "film"; film: Omit<FilmConfig, "demo">; price: string | null })
  | (Base & { kind: "club" })
  | (Base & { kind: "valentine"; piece: ScenePiece; countdown: { en: string; es: string } })
  | (Base & { kind: "extras"; wall: Wall; rows: { name: L; price: string }[] })
  | (Base & { kind: "cards"; price: string | null })
  | (Base & { kind: "events"; wall: Wall })
  | (Base & { kind: "maky"; wall: Wall; rating: number; reviews: number })
  /** `position` counts the review slides, so each one shows a different short review. */
  | (Base & { kind: "reviews"; position: number; rating: number; total: number; long: ScreenReview; short: ScreenReview })
  | (Base & { kind: "subscriptions"; wall: Wall; plans: { name: string; price: string }[] })
  | (Base & { kind: "delivery"; wall: Wall; cutoff: string; phone: string })
  | (Base & { kind: "sympathy"; wall: Wall; piece: ScenePiece; phone: string });

/** A slide as the screen receives it: with its QR already rendered server-side. */
export type VerticalTvSlide = VerticalSlide & { qr: string | null };

/** Products a shelf needs: two per board. */
const SHELF_SIZE = 4;

export function screenUrl(path: string): string {
  return `${SITE.url}/en${path}?utm_source=tienda-pantalla&utm_medium=qr`;
}

export function scenePhoto(p: Product): ScenePhoto | null {
  const src = p.images[0]?.src;
  if (!src) return null;
  const cut = CUTOUTS[src];
  if (cut) return { src: cut[0], width: cut[1], height: cut[2], cut: true };
  const dims = productImageDims(src);
  return dims ? { src, ...dims, cut: false } : null;
}

export function scenePrice(p: Product): ScenePrice {
  return p.quoteOnly
    ? { from: false, text: showcasePrice(p).en }
    : { from: true, text: formatUsd(startingPriceCents(p)) };
}

function scenePiece(p: Product): ScenePiece | null {
  const photo = scenePhoto(p);
  return photo && { id: p.id, name: p.title, price: scenePrice(p), photo, url: screenUrl(`/product/${p.slug}`) };
}

/** Days to the next February 14 in the shop's time zone; 0 on the day itself. */
export function valentineCountdown(now: Date): { days: number; date: string } {
  const today = shopDateStr(now);
  const year = Number(today.slice(0, 4));
  const thisYear = `${year}-02-14`;
  const date = today <= thisYear ? thisYear : `${year + 1}-02-14`;
  return { days: dayDiff(today, date), date };
}

function countdownText({ days, date }: { days: number; date: string }): L {
  const weekday = new Date(`${date}T12:00:00Z`).toLocaleDateString("es-US", { weekday: "long", timeZone: "UTC" });
  const day = `${weekday[0].toUpperCase()}${weekday.slice(1)} 14 de febrero`;
  if (days === 0) return { en: "today", es: "¡Es hoy!" };
  if (days === 1) return { en: "tomorrow", es: `Mañana. ${day}` };
  return { en: `${days} days`, es: `Faltan ${days} días. ${day}` };
}

function heroLabel(p: Product, sales: ReadonlyMap<string, number>): string {
  return (sales.get(p.id) ?? 0) > 0 ? "Best seller · Más vendido" : "Made by Maky · Hecho por Maky";
}

/**
 * The vertical screen's loop. Same rules as the TV for what may be shown (for
 * sale today, sharp photo, not hidden by Maky); best sellers lead. The sympathy
 * block has its own place at the end, so its pieces show by default there and
 * only an explicit "hide" takes one out.
 */
export function buildVerticalShowcase(
  products: readonly Product[],
  /** `reviewUrl`: the "leave us a review" link from Admin → Settings, if there is one. */
  opts: { visibility: TvVisibility; sales: ReadonlyMap<string, number>; reviewUrl?: string | null; now?: Date },
): VerticalSlide[] {
  const now = opts.now ?? new Date();
  const forSale = products.filter((p) => isAvailableNow(p, now) && hasTvQualityCover(p));
  const visible = forSale.filter((p) => isTvVisible(p, opts.visibility));
  const tributes = forSale.filter((p) => opts.visibility.get(p.id) !== false);
  const ranked = sortProducts(visible, "recommended", { sales: opts.sales, demoteSympathy: true });

  const pick = (from: readonly Product[], slugs: readonly string[]) =>
    slugs.flatMap((slug) => from.find((p) => p.slug === slug) ?? []);
  const firstPiece = (from: readonly Product[], slugs: readonly string[]) =>
    pick(from, slugs).map(scenePiece).find((piece) => piece !== null) ?? null;

  const extraPrice = (id: string) => {
    const p = products.find((x) => x.id === id && x.active);
    return p ? `+${formatUsd(startingPriceCents(p))}` : null;
  };
  const cardPrice = extraPrice(DIGITAL_CARD_ID);

  const heroes = ranked.slice(0, HERO_COUNT);
  let heroIndex = 0;
  let reviewIndex = 0;

  function shelf(id: ShelfId): VerticalSlide | null {
    const cfg: ShelfConfig = SHELVES[id];
    const candidates = cfg.underCents
      ? ranked.filter((p) => !p.quoteOnly && startingPriceCents(p) < cfg.underCents!)
      : pick(cfg.sympathy ? tributes : visible, cfg.slugs ?? []);
    // A whole photo would be a rectangle standing on the shelf: cutouts only.
    const pieces = candidates.flatMap((p) => scenePiece(p) ?? []).filter((x) => x.photo.cut).slice(0, SHELF_SIZE);
    if (pieces.length < SHELF_SIZE) return null;
    return {
      kind: "shelf", key: `shelf-${id}`, url: screenUrl(cfg.path), title: cfg.title, wall: cfg.wall,
      sympathy: !!cfg.sympathy, pieces,
    };
  }

  function film(id: FilmId): VerticalSlide {
    const { demo, ...rest }: FilmConfig = FILMS[id];
    return { kind: "film", key: `film-${id}`, url: demo ?? screenUrl("/digital-cards"), film: rest, price: cardPrice };
  }

  function slide(entry: LoopEntry, position: number): VerticalSlide | null {
    if (entry.startsWith("shelf:")) return shelf(entry.slice("shelf:".length) as ShelfId);
    if (entry.startsWith("film:")) return film(entry.slice("film:".length) as FilmId);
    switch (entry) {
      case "hero": {
        const i = heroIndex++;
        const p = heroes[i];
        const piece = p ? scenePiece(p) : null;
        if (!piece) return null;
        return {
          kind: "hero", key: `hero-${p.id}`, url: piece.url, label: heroLabel(p, opts.sales), piece,
          wall: WALL_BY_SLUG[p.slug] ?? HERO_WALLS[i % HERO_WALLS.length],
          film: HERO_FILM_BY_SLUG[p.slug] ?? null,
        };
      }
      case "club":
        return { kind: "club", key: `club-${position}`, url: `${SITE.url}/club` };
      case "valentine": {
        const piece = firstPiece(visible, VALENTINE_SLUGS);
        return piece && { kind: "valentine", key: "valentine", url: piece.url, piece, countdown: countdownText(valentineCountdown(now)) };
      }
      case "extras": {
        const rows = EXTRAS.flatMap(({ name, productId }) => {
          const price = productId ? extraPrice(productId) : "Ask us";
          return price ? [{ name, price }] : [];
        });
        return { kind: "extras", key: "extras", url: null, wall: WALLS.extras, rows };
      }
      case "cards":
        return { kind: "cards", key: "cards", url: screenUrl("/digital-cards"), price: cardPrice };
      case "events":
        return { kind: "events", key: "events", url: screenUrl("/events"), wall: WALLS.events };
      case "maky":
        return {
          kind: "maky", key: "maky", url: screenUrl("/story"), wall: WALLS.maky,
          rating: REVIEWS_AGGREGATE.rating, reviews: REVIEWS_AGGREGATE.total,
        };
      case "reviews": {
        const i = reviewIndex++;
        return {
          kind: "reviews", key: `reviews-${i}`, url: opts.reviewUrl || LISTING_URL, position: i,
          rating: REVIEWS_AGGREGATE.rating, total: REVIEWS_AGGREGATE.total,
          long: LONG_REVIEWS[i % LONG_REVIEWS.length], short: SHORT_REVIEWS[i % SHORT_REVIEWS.length],
        };
      }
      case "subscriptions":
        return {
          kind: "subscriptions", key: "subscriptions", url: screenUrl("/subscriptions"), wall: WALLS.subscriptions,
          plans: SUBSCRIPTION_PLANS.map((p) => ({ name: p.name.en.replace(/ Bouquet$/, ""), price: formatUsd(p.priceCents) })),
        };
      case "delivery":
        return {
          kind: "delivery", key: "delivery", url: screenUrl("/shop"), wall: WALLS.delivery,
          cutoff: SITE.cutoffTime.replace(":00", ""), phone: SITE.phoneDisplay,
        };
      case "sympathy": {
        const piece = firstPiece(tributes, SYMPATHY_SLUGS);
        return piece && { kind: "sympathy", key: "sympathy", url: screenUrl("/sympathy"), wall: WALLS.sympathy, piece, phone: SITE.phoneDisplay };
      }
      default:
        return null;
    }
  }

  const valentine = valentineCountdown(now).days <= VALENTINE_LEAD_DAYS;
  return LOOP.filter((entry) => valentine || !VALENTINE_ONLY.has(entry)).flatMap((entry, i) => slide(entry, i) ?? []);
}
