// data/vitrina-vertical.ts
//
// What the shop's vertical screen (/vitrina on a portrait display) shows besides
// the catalog: wall colours, themed shelves, recorded digital cards and the order
// of the loop. Products, prices and photos always come from the live catalog.
import cutouts from "@/data/vitrina-cutouts.json";
import { DEMOS_URL } from "@/lib/digital-card-offer";

type L = { en: string; es: string };

/** Light, shadow and niche centre of a painted wall. */
export type Wall = { light: string; shade: string; niche: string };

const wall = (light: string, shade: string, niche: string): Wall => ({ light, shade, niche });

/**
 * Cover photo → the same arrangement without its background. Keyed by the photo,
 * not the product: when Maky uploads a new cover, its old cutout stops matching
 * and the slide shows her photo instead.
 *
 * The white orchid points at the pink one (same piece, one stem): white petals
 * on a pale backdrop do not cut out cleanly.
 */
export const CUTOUTS = cutouts as unknown as Record<string, [src: string, width: number, height: number]>;

/**
 * Pieces without a photo of their own, whose catalog cover is the logo: the
 * niche plays Maky choosing flowers in the cooler instead.
 */
export const HERO_FILM_BY_SLUG: Record<string, string> = {
  "designers-choice": "studio",
  "designers-choice-maky": "studio",
};

/** How many best sellers get a slide of their own. */
export const HERO_COUNT = 10;

/** Walls picked by eye for the pieces they flatter; the rest take turns on HERO_WALLS. */
export const WALL_BY_SLUG: Record<string, Wall> = {
  "velvet-sun": wall("#b9a5c9", "#5d4a72", "#d9cbe2"),
  "butterfly-kiss": wall("#8fa89a", "#3f5a50", "#bdd0c4"),
  "aloha-aura": wall("#e8b27f", "#a4582f", "#f6d5ae"),
  "angels-touch": wall("#93a7bd", "#435a75", "#c3d1de"),
  "soft-landing": wall("#d8a0ae", "#8b4258", "#f0cdd5"),
  "phalaenopsis-orchid": wall("#6f8f80", "#264539", "#a9c3b4"),
  "100-roses": wall("#7d2344", "#300a1c", "#b34a70"),
  "birthday-queen": wall("#8ab0b5", "#2f5b63", "#bcd6d8"),
  "safari-basket": wall("#e3c48e", "#94692f", "#f4e2bd"),
  "island-sunrise": wall("#8d6a9c", "#3f2551", "#c2a3cc"),
};

export const HERO_WALLS: Wall[] = [
  wall("#8fa89a", "#3f5a50", "#bdd0c4"),
  wall("#d8a0ae", "#8b4258", "#f0cdd5"),
  wall("#93a7bd", "#435a75", "#c3d1de"),
  wall("#e3c48e", "#94692f", "#f4e2bd"),
  wall("#b9a5c9", "#5d4a72", "#d9cbe2"),
];

export const WALLS = {
  extras: wall("#8aa7bd", "#38536d", "#c5d7e4"),
  events: wall("#6d2741", "#25060f", "#6d2741"),
  maky: wall("#d9bfa6", "#8a6547", "#f2e3d2"),
  subscriptions: wall("#b98d97", "#5c2b39", "#e9c9cf"),
  delivery: wall("#e6b7c4", "#9b4a63", "#f8dde4"),
  sympathy: wall("#b9bfb8", "#66706c", "#e6eae4"),
} satisfies Record<string, Wall>;

export type ShelfConfig = {
  title: L;
  path: string;
  wall: Wall;
  /** Candidates in order of preference: the first four that are for sale stand on the shelf. */
  slugs?: string[];
  /** Instead of a list: any cut-out piece that starts under this price, best sellers first. */
  underCents?: number;
  /** Sympathy pieces: no leaf shadows, and shown unless Maky hides them one by one. */
  sympathy?: boolean;
};

export const SHELVES = {
  under100: {
    title: { en: "Beautiful, under $100", es: "Hermosos por menos de $100" },
    path: "/shop",
    wall: wall("#c98a9c", "#6b2c42", "#f3cfd8"),
    underCents: 10_000,
  },
  orchids: {
    title: { en: "Orchid lovers", es: "Para amantes de las orquídeas" },
    path: "/orchids",
    wall: wall("#6d8a7c", "#1f3c31", "#b9d2c4"),
    slugs: ["pastel-orchid-garden", "royal-orchid-spire", "cymbidium-cascade", "orchid-fan", "phalaenopsis-orchid"],
  },
  romantic: {
    title: { en: "Soft and romantic", es: "Suaves y románticos" },
    path: "/shop",
    wall: wall("#9fb0c4", "#445a75", "#dbe4ee"),
    slugs: ["cotton-candy", "ballet-slipper", "peaches-and-cream", "porcelain-blush", "soft-landing", "angels-touch"],
  },
  tropical: {
    title: { en: "Wild and tropical", es: "Salvajes y tropicales" },
    path: "/shop",
    wall: wall("#dba36c", "#8a4620", "#fbdcb4"),
    slugs: ["carnival-sky", "tropic-thunder", "tropic-ember", "cobalt-reverie", "safari-basket", "island-sunrise"],
  },
  purple: {
    title: { en: "Say it in purple", es: "Dilo en morado" },
    path: "/shop",
    wall: wall("#d5c3a4", "#8d734b", "#f5ead4"),
    slugs: ["violet-hour", "lilac-sorbet", "magenta-majesty", "lavender-serenade"],
  },
  valentine: {
    title: { en: "For your Valentine", es: "Para tu San Valentín" },
    path: "/shop",
    wall: wall("#a32a50", "#3a0819", "#e58aa5"),
    slugs: ["wrapped-red-roses", "scarlet-romance", "pink-teddy-hug", "teddy-love-basket", "100-roses"],
  },
  crosses: {
    title: { en: "Crosses and wreaths", es: "Cruces y coronas" },
    path: "/sympathy",
    wall: wall("#a9aea6", "#565f5b", "#dfe3dc"),
    slugs: ["cloud-cross", "faithful-cross-wreath", "crimson-grace-cross", "garden-halo-wreath", "tranquil-skies-wreath"],
    sympathy: true,
  },
  hearts: {
    title: { en: "Hearts", es: "Corazones" },
    path: "/sympathy",
    wall: wall("#b0a3a6", "#5f5055", "#e6dcde"),
    slugs: ["crimson-heart", "heart-of-devotion", "tender-heart", "heart-in-full-color", "beloved-heart", "love-and-remembrance-heart"],
    sympathy: true,
  },
  sprays: {
    title: { en: "Standing sprays", es: "Arreglos de pie" },
    path: "/sympathy",
    wall: wall("#a3adb5", "#4d5963", "#dae1e6"),
    slugs: ["chapel-white", "pastel-grace-spray", "golden-grace", "blush-embrace-spray"],
    sympathy: true,
  },
  color: {
    title: { en: "A life in full color", es: "Una vida llena de color" },
    path: "/sympathy",
    wall: wall("#b5ab99", "#63594a", "#e9e1d3"),
    slugs: ["sunflower-tribute", "peach-tribute-spray", "blue-remembrance", "orchid-sunburst-spray"],
    sympathy: true,
  },
  grand: {
    title: { en: "To remember always", es: "Para recordar siempre" },
    path: "/sympathy",
    wall: wall("#a8a3b3", "#555063", "#dfdbe7"),
    slugs: ["orchid-pedestal", "twilight-orchid", "garden-heart-wreath", "beloved-heart", "love-and-remembrance-heart"],
    sympathy: true,
  },
  home: {
    title: { en: "For the family’s home", es: "Para la casa de la familia" },
    path: "/sympathy",
    wall: wall("#b4b0a4", "#625f55", "#e8e5db"),
    slugs: ["celestial-peace", "serene-lavender", "paradise-sympathy-basket", "monstera-mood", "green-obelisk"],
    sympathy: true,
  },
} satisfies Record<string, ShelfConfig>;

export type ShelfId = keyof typeof SHELVES;

/** The piece under the Valentine's countdown: the first one that is for sale. */
export const VALENTINE_SLUGS = ["love-in-bloom", "scarlet-romance", "100-roses"];

/** The wreath that opens the sympathy block. */
export const SYMPATHY_SLUGS = ["tranquil-skies-wreath", "garden-halo-wreath"];

export type FilmConfig = {
  file: string;
  background: "linen" | "night" | "satin" | "noir" | "blush";
  /** White lettering, for the dark backgrounds. */
  onDark: boolean;
  title: L;
  cta: L;
  /** Live demo its QR opens; null while the card is not on the card platform yet. */
  demo: string | null;
};

/** Digital cards recorded from opening to end. */
export const FILMS = {
  thread: {
    file: "red-thread",
    background: "linen",
    onDark: false,
    title: { en: "The red thread that ties you", es: "El hilo rojo que los une" },
    cta: { en: "Ask for it with your bouquet", es: "Pídela con tu ramo" },
    // The card is still on its own branch. Once it is live: `${DEMOS_URL}/demo/red-thread?lang=en`.
    demo: null,
  },
  sky: {
    file: "night-sky",
    background: "night",
    onDark: true,
    title: { en: "The sky of the night you met", es: "El cielo de la noche en que se conocieron" },
    cta: { en: "Scan and light the sky", es: "Escanea y enciende el cielo" },
    demo: `${DEMOS_URL}/demo/night-sky?lang=en`,
  },
  rose: {
    file: "velvet-rose",
    background: "satin",
    onDark: true,
    title: { en: "A rose that opens for them", es: "Una rosa que se abre para esa persona" },
    cta: { en: "Scan and hold the rose", es: "Escanea y mantén la rosa" },
    demo: `${DEMOS_URL}/demo/velvet-rose/valentine?lang=en`,
  },
  birthday: {
    file: "gilded-noir",
    background: "noir",
    onDark: true,
    title: { en: "Their whole life in a birthday card", es: "Toda su vida en una tarjeta de cumpleaños" },
    cta: { en: "Scan and open it", es: "Escanea y ábrela" },
    demo: `${DEMOS_URL}/demo/gilded-noir`,
  },
  quince: {
    file: "quince-butterflies",
    background: "blush",
    onDark: false,
    title: { en: "Butterflies for her quinceañera", es: "Mariposas para sus quince" },
    cta: { en: "Scan and set them free", es: "Escanea y déjalas volar" },
    demo: `${DEMOS_URL}/demo/quince-butterflies`,
  },
} satisfies Record<string, FilmConfig>;

export type FilmId = keyof typeof FILMS;

/** Small things sold at the counter. Without a catalog product the price is "Ask us". */
export const EXTRAS: { name: L; productId?: string }[] = [
  { name: { en: "Teddy bears", es: "Peluches" } },
  { name: { en: "Balloons", es: "Globos" } },
  { name: { en: "Mini chocolates", es: "4 piezas" }, productId: "x-chocolates-mini" },
  { name: { en: "Digital card", es: "Tarjeta digital" }, productId: "x-card-digital" },
  { name: { en: "Handwritten card", es: "Tarjeta a mano" }, productId: "x-card-premium" },
  { name: { en: "Silk ribbon", es: "Listón de seda" }, productId: "x-ribbon-silk" },
];

/** The stamp card's rewards, as printed on the counter sign. */
export const CLUB_REWARDS = [
  { stamps: 3, percent: 15 },
  { stamps: 6, percent: 25 },
  { stamps: 10, percent: 50 },
];

/** Thumbnails of the "card for every occasion" slide, one list per column. */
export const CARD_COLUMNS = [
  ["velvet-rose.webp", "envelope-seal.webp", "harvest-candle.webp"],
  ["sky.jpg", "quince-butterflies.webp", "thread.jpg"],
  ["velvet-theatre.webp", "gilded-noir.webp", "blooming-garden.webp"],
];

export type LoopEntry =
  | "hero"
  | "club"
  | "valentine"
  | "extras"
  | "cards"
  | "events"
  | "maky"
  | "reviews"
  | "subscriptions"
  | "delivery"
  | "sympathy"
  | `shelf:${ShelfId}`
  | `film:${FilmId}`;

/** The loop. Each "hero" takes the next best seller. Sympathy stays together, at the end. */
export const LOOP: LoopEntry[] = [
  "hero", "club", "hero", "film:thread", "shelf:under100",
  "hero", "valentine", "shelf:valentine", "hero", "extras", "film:birthday",
  "hero", "reviews", "shelf:orchids", "hero", "film:sky", "hero", "club", "shelf:romantic",
  "hero", "cards", "events", "hero", "shelf:tropical", "film:quince",
  "maky", "reviews", "hero", "shelf:purple", "film:rose", "subscriptions", "delivery", "reviews",
  "sympathy", "shelf:crosses", "shelf:hearts", "shelf:sprays", "shelf:color", "shelf:grand", "shelf:home",
];

/** Only from mid-December through February 14. */
export const VALENTINE_ONLY: ReadonlySet<LoopEntry> = new Set(["valentine", "shelf:valentine", "film:rose"]);
export const VALENTINE_LEAD_DAYS = 62;
