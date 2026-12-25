// data/blog/types.ts
//
// Blog articles are plain data, not JSX: the same blocks feed the page, the
// FAQPage/BlogPosting schema and the integrity test, in both languages.

export type L = { en: string; es: string };

export type BlogCategory = "care" | "guides" | "occasions" | "sympathy" | "local";

/**
 * Text fields accept a small inline syntax:
 *   [label](/shop/roses)  internal link (locale is added) or tel:/https: link
 *   **bold**
 *   {cutoff} {phone} {address}  values from data/site.ts, so they cannot drift
 */
export type BlogBlock =
  | { type: "p"; text: L }
  | { type: "h2"; text: L }
  | { type: "list"; ordered?: boolean; items: L[] }
  | { type: "tip"; title: L; text: L }
  /** A row of real catalog pieces; slugs must be active products. */
  | { type: "products"; title: L; slugs: string[] }
  | { type: "cta"; text: L; label: L; href: string };

export type BlogArticle = {
  slug: string;
  category: BlogCategory;
  title: L;
  /**
   * The <title> tag only (the page keeps `title` as its H1). Written around
   * the words people actually search — Search Console, Dec 2026 — and short
   * enough to show whole: 66 characters at most, no brand suffix.
   */
  seoTitle?: L;
  /** Excerpt on the index and the meta description (aim for 140–160 characters). */
  description: L;
  /** YYYY-MM-DD */
  date: string;
  updated?: string;
  readingMinutes: number;
  /** Catalog product whose photo is the cover. */
  coverProduct: string;
  body: BlogBlock[];
  /** Rendered visibly and emitted as FAQPage schema, never schema-only. */
  faq: { q: L; a: L }[];
};

// Small builders so an article file reads as text, not as object syntax.
export const p = (en: string, es: string): BlogBlock => ({ type: "p", text: { en, es } });
export const h2 = (en: string, es: string): BlogBlock => ({ type: "h2", text: { en, es } });
export const list = (items: [string, string][], ordered = false): BlogBlock => ({
  type: "list",
  ordered,
  items: items.map(([en, es]) => ({ en, es })),
});
export const tip = (title: [string, string], text: [string, string]): BlogBlock => ({
  type: "tip",
  title: { en: title[0], es: title[1] },
  text: { en: text[0], es: text[1] },
});
export const products = (title: [string, string], slugs: string[]): BlogBlock => ({
  type: "products",
  title: { en: title[0], es: title[1] },
  slugs,
});
export const cta = (text: [string, string], label: [string, string], href: string): BlogBlock => ({
  type: "cta",
  text: { en: text[0], es: text[1] },
  label: { en: label[0], es: label[1] },
  href,
});
export const qa = (q: [string, string], a: [string, string]) => ({
  q: { en: q[0], es: q[1] },
  a: { en: a[0], es: a[1] },
});

export const BLOG_CATEGORY_LABEL: Record<BlogCategory, L> = {
  care: { en: "Flower care", es: "Cuidado de flores" },
  guides: { en: "Flower guides", es: "Guías de flores" },
  occasions: { en: "Occasions", es: "Ocasiones" },
  sympathy: { en: "Sympathy", es: "Condolencias" },
  local: { en: "Long Island", es: "Long Island" },
};
