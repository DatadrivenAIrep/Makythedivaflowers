// @vitest-environment node
import { describe, it, expect } from "vitest";
import { existsSync } from "node:fs";
import path from "node:path";
import { BLOG_ARTICLES, getBlogArticle, relatedArticles } from "@/data/blog";
import type { BlogBlock, L } from "@/data/blog/types";
import { PRODUCTS } from "@/data/products";
import { isAvailableNow } from "@/data/product-helpers";
import { LOCAL_CITIES } from "@/data/local-seo";
import { fillTokens, plainText, resolveHref } from "@/components/blog/RichText";
import sitemap from "@/app/sitemap";

const sellable = new Set(PRODUCTS.filter((p) => p.active && isAvailableNow(p)).map((p) => p.slug));

/** Every localized string an article shows. */
function texts(blocks: BlogBlock[]): L[] {
  return blocks.flatMap((b): L[] => {
    switch (b.type) {
      case "p":
      case "h2":
        return [b.text];
      case "list":
        return b.items;
      case "tip":
        return [b.title, b.text];
      case "products":
        return [b.title];
      case "cta":
        return [b.text, b.label];
    }
  });
}

function internalLinks(s: string): string[] {
  return [...s.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]);
}

// Routes an article may link to. A typo here would ship a 404 inside an article.
function routeExists(href: string): boolean {
  if (href === "tel:phone" || /^https:\/\//.test(href)) return true;
  if (!href.startsWith("/")) return false;
  const [, first, second] = href.split("/");
  if (first === "blog") return second ? Boolean(getBlogArticle(second)) : true;
  if (first === "flower-delivery") return second ? LOCAL_CITIES.some((c) => c.slug === second) : true;
  return existsSync(path.join(process.cwd(), "app/[locale]", first));
}

describe("blog articles", () => {
  it("has unique slugs and complete copy in both languages", () => {
    expect(new Set(BLOG_ARTICLES.map((a) => a.slug)).size).toBe(BLOG_ARTICLES.length);
    for (const a of BLOG_ARTICLES) {
      expect(a.slug).toMatch(/^[a-z0-9-]+$/);
      expect(a.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      const all = [a.title, a.description, ...texts(a.body), ...a.faq.flatMap((f) => [f.q, f.a])];
      for (const t of all) {
        expect(t.en.trim().length, `${a.slug} en`).toBeGreaterThan(0);
        expect(t.es.trim().length, `${a.slug} es: ${t.en}`).toBeGreaterThan(0);
        // An unknown {token} would be printed literally.
        expect(fillTokens(t.en) + fillTokens(t.es), `${a.slug}: ${t.en}`).not.toMatch(/\{\w+\}/);
      }
      expect(a.faq.length, a.slug).toBeGreaterThanOrEqual(2);
    }
  });

  it("keeps meta descriptions within what a search result shows", () => {
    for (const a of BLOG_ARTICLES) {
      for (const d of [a.description.en, a.description.es]) {
        expect(d.length, `${a.slug}: ${d}`).toBeGreaterThanOrEqual(110);
        expect(d.length, `${a.slug}: ${d}`).toBeLessThanOrEqual(200);
      }
    }
  });

  it("gives every article a search title short enough to show whole", () => {
    for (const a of BLOG_ARTICLES) {
      for (const t of [a.seoTitle?.en, a.seoTitle?.es]) {
        expect(t, a.slug).toBeTruthy();
        expect(t!.length, `${a.slug}: ${t}`).toBeLessThanOrEqual(66);
      }
    }
    const en = BLOG_ARTICLES.map((a) => a.seoTitle?.en);
    expect(new Set(en).size).toBe(en.length);
  });

  it("only features products the shop sells today", () => {
    for (const a of BLOG_ARTICLES) {
      expect(sellable.has(a.coverProduct), `${a.slug} cover ${a.coverProduct}`).toBe(true);
      for (const b of a.body) {
        if (b.type !== "products") continue;
        for (const slug of b.slugs) expect(sellable.has(slug), `${a.slug} → ${slug}`).toBe(true);
      }
    }
  });

  it("only links to pages that exist", () => {
    for (const a of BLOG_ARTICLES) {
      const hrefs = [
        ...texts(a.body).flatMap((t) => [...internalLinks(t.en), ...internalLinks(t.es)]),
        ...a.faq.flatMap((f) => [...internalLinks(f.a.en), ...internalLinks(f.a.es)]),
        ...a.body.flatMap((b) => (b.type === "cta" ? [b.href] : [])),
      ];
      for (const href of hrefs) expect(routeExists(href), `${a.slug} → ${href}`).toBe(true);
    }
  });

  it("suggests other articles, never the one being read", () => {
    for (const a of BLOG_ARTICLES) {
      const related = relatedArticles(a);
      expect(related).toHaveLength(3);
      expect(related.map((r) => r.slug)).not.toContain(a.slug);
    }
  });

  it("lists every article in the sitemap, in both languages", () => {
    const urls = new Set(sitemap().map((e) => e.url));
    for (const a of BLOG_ARTICLES) {
      expect(urls.has(`https://makythedivaflowers.com/en/blog/${a.slug}`), a.slug).toBe(true);
      expect(urls.has(`https://makythedivaflowers.com/es/blog/${a.slug}`), a.slug).toBe(true);
    }
    expect([...urls].some((u) => u.includes("/journal"))).toBe(false);
  });
});

describe("blog inline text", () => {
  it("fills shop values and strips syntax for meta and schema", () => {
    expect(plainText("Order before {cutoff}, see [roses](/shop/roses) — **today**")).toBe(
      "Order before 2:00 PM, see roses — today",
    );
  });

  it("adds the locale to internal links and resolves the phone link", () => {
    expect(resolveHref("/shop/roses", "es")).toBe("/es/shop/roses");
    expect(resolveHref("tel:phone", "en")).toBe("tel:+15164843456");
  });
});
