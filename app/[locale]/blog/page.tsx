// app/[locale]/blog/page.tsx
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { BLOG_ARTICLES } from "@/data/blog";
import { blogCatalog } from "@/lib/blog-catalog";
import { localeAlternates } from "@/lib/seo/alternates";
import { SITE } from "@/data/site";
import { BlogCard } from "@/components/blog/BlogCard";
import { BreadcrumbListLD } from "@/components/seo/BreadcrumbListLD";
import { Grain } from "@/components/brand/Grain";
import type { Locale } from "@/types/locale";

// Covers come from the live catalog (admin photo swaps included).
export const revalidate = 3600;

const COPY = {
  en: {
    metaTitle: "Flower Blog: Care Tips, Guides & Long Island Delivery | Diva Flowers",
    metaDescription:
      "Practical advice from a Long Island florist: how to make flowers last, what to send for every occasion, sympathy etiquette and same-day delivery in Nassau County.",
    eyebrow: "The Diva Flowers blog",
    title: "Flower advice from the studio.",
    lead: "Care tips, gift guides and honest answers to the questions we hear every day at our Albertson shop.",
    more: "More articles",
  },
  es: {
    metaTitle: "Blog de Flores: Cuidados, Guías y Entregas en Long Island | Diva Flowers",
    metaDescription:
      "Consejos prácticos de una floristería de Long Island: cómo hacer que las flores duren, qué enviar en cada ocasión, etiqueta de condolencias y entrega el mismo día en Nassau County.",
    eyebrow: "El blog de Diva Flowers",
    title: "Consejos de flores desde el taller.",
    lead: "Cuidados, guías de regalo y respuestas honestas a las preguntas que escuchamos todos los días en nuestra tienda de Albertson.",
    more: "Más artículos",
  },
} as const;

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = COPY[locale];
  return {
    title: t.metaTitle,
    description: t.metaDescription,
    alternates: localeAlternates(locale, "/blog"),
    openGraph: { title: t.metaTitle, description: t.metaDescription, type: "website" },
  };
}

export default async function BlogIndex({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = COPY[locale];
  const catalog = blogCatalog();
  const cover = (slug: string) => catalog.get(slug)?.images[0];
  const [featured, ...rest] = BLOG_ARTICLES;

  const ld = {
    "@context": "https://schema.org",
    "@type": "Blog",
    "@id": `${SITE.url}/${locale}/blog#blog`,
    name: t.metaTitle,
    description: t.metaDescription,
    inLanguage: locale,
    publisher: { "@id": SITE.ld.orgId },
    blogPost: BLOG_ARTICLES.map((a) => ({
      "@type": "BlogPosting",
      headline: a.title[locale],
      url: `${SITE.url}/${locale}/blog/${a.slug}`,
      datePublished: a.date,
    })),
  };

  return (
    <main className="mx-auto max-w-7xl px-4 pb-24 pt-32 sm:px-6 lg:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <BreadcrumbListLD
        items={[
          { name: locale === "es" ? "Inicio" : "Home", href: `/${locale}` },
          { name: "Blog", href: `/${locale}/blog` },
        ]}
      />
      <Grain />
      <header className="mb-14 max-w-3xl">
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-ink/60">{t.eyebrow}</p>
        <h1 className="mt-3 font-display text-5xl leading-[0.95] tracking-tighter text-ink sm:text-7xl">{t.title}</h1>
        <p className="mt-6 max-w-[56ch] text-lg text-ink/75">{t.lead}</p>
      </header>

      <section aria-label={featured.title[locale]}>
        <BlogCard article={featured} locale={locale} cover={cover(featured.coverProduct)} featured priority />
      </section>

      <section className="mt-20 border-t border-ink/10 pt-12">
        <h2 className="font-mono text-[11px] uppercase tracking-[0.22em] text-ink/60">{t.more}</h2>
        <ul className="mt-8 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
          {rest.map((a) => (
            <li key={a.slug}>
              <BlogCard article={a} locale={locale} cover={cover(a.coverProduct)} />
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
