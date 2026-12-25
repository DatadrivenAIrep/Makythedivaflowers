// app/[locale]/blog/[slug]/page.tsx
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { ArrowLeft } from "@phosphor-icons/react/dist/ssr";
import { BLOG_ARTICLES, getBlogArticle, relatedArticles } from "@/data/blog";
import { BLOG_CATEGORY_LABEL } from "@/data/blog/types";
import { blogCatalog } from "@/lib/blog-catalog";
import { localeAlternates } from "@/lib/seo/alternates";
import { formatDateOnly } from "@/lib/format-datetime";
import { SITE } from "@/data/site";
import { BlogBody } from "@/components/blog/BlogBody";
import { BlogCard } from "@/components/blog/BlogCard";
import { RichText, plainText } from "@/components/blog/RichText";
import { BlogPostingLD } from "@/components/seo/BlogPostingLD";
import { BreadcrumbListLD } from "@/components/seo/BreadcrumbListLD";
import { Grain } from "@/components/brand/Grain";
import { locales, type Locale } from "@/types/locale";

// Product rows show live prices and photos, so refresh them hourly.
export const revalidate = 3600;

// Only published slugs exist; anything else is a real 404, not a streamed "not found".
export const dynamicParams = false;

export function generateStaticParams() {
  return BLOG_ARTICLES.flatMap((a) => locales.map((locale) => ({ locale, slug: a.slug })));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const article = getBlogArticle(slug);
  if (!article) return {};
  const cover = blogCatalog().get(article.coverProduct)?.images[0];
  const title = article.seoTitle?.[locale] ?? `${article.title[locale]} | ${SITE.brand}`;
  return {
    title,
    description: article.description[locale],
    alternates: localeAlternates(locale, `/blog/${slug}`),
    openGraph: {
      type: "article",
      title: article.title[locale],
      description: article.description[locale],
      publishedTime: article.date,
      modifiedTime: article.updated ?? article.date,
      ...(cover ? { images: [{ url: cover.src, alt: cover.alt[locale] }] } : {}),
    },
  };
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ locale: Locale; slug: string }>;
}) {
  const { locale, slug } = await params;
  const article = getBlogArticle(slug);
  if (!article) notFound();
  setRequestLocale(locale);
  const es = locale === "es";
  const catalog = blogCatalog();
  const cover = catalog.get(article.coverProduct)?.images[0];
  const related = relatedArticles(article);
  const published = formatDateOnly(article.date, locale);

  return (
    <main className="pb-24 pt-32">
      <BlogPostingLD article={article} locale={locale} image={cover?.src} />
      <BreadcrumbListLD
        items={[
          { name: es ? "Inicio" : "Home", href: `/${locale}` },
          { name: "Blog", href: `/${locale}/blog` },
          { name: article.title[locale], href: `/${locale}/blog/${article.slug}` },
        ]}
      />
      <Grain />
      <article>
        <header className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 md:grid-cols-[1.15fr_0.85fr] md:gap-14">
          <div>
            <Link
              href={`/${locale}/blog`}
              className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.22em] text-ink/60 hover:text-ink"
            >
              <ArrowLeft size={12} />
              {es ? "Volver al blog" : "Back to the blog"}
            </Link>
            <p className="mt-8 font-mono text-[11px] uppercase tracking-[0.2em] text-rouge">
              {BLOG_CATEGORY_LABEL[article.category][locale]}
            </p>
            <h1 className="mt-4 font-display text-4xl leading-[0.98] tracking-tighter text-ink sm:text-6xl">
              {article.title[locale]}
            </h1>
            <p className="mt-6 max-w-[58ch] text-lg text-ink/75">{article.description[locale]}</p>
            <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.18em] text-ink/55">
              <time dateTime={article.date}>{published}</time>
              {" · "}
              {es ? `${article.readingMinutes} min de lectura` : `${article.readingMinutes} min read`}
              {" · "}
              {SITE.merchantName}
            </p>
          </div>
          {cover ? (
            <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-mute-100">
              <Image
                src={cover.src}
                alt={cover.alt[locale]}
                fill
                priority
                sizes="(max-width: 768px) 100vw, 40vw"
                className="object-contain object-bottom"
              />
            </div>
          ) : null}
        </header>

        <div className="mt-14">
          <BlogBody blocks={article.body} locale={locale} catalog={catalog} />
        </div>

        {article.faq.length > 0 ? (
          <section className="mx-auto mt-16 max-w-3xl border-t border-ink/10 px-4 pt-12 sm:px-6">
            <h2 className="font-display text-3xl leading-tight tracking-tight text-ink sm:text-4xl">
              {es ? "Preguntas frecuentes" : "Common questions"}
            </h2>
            <dl className="mt-8 space-y-8">
              {article.faq.map((f) => (
                <div key={f.q.en}>
                  <dt className="font-sans text-lg font-medium text-ink">{plainText(f.q[locale])}</dt>
                  <dd className="mt-2 text-base leading-relaxed text-ink/75">
                    <RichText text={f.a[locale]} locale={locale} />
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}
      </article>

      <aside className="mx-auto mt-20 max-w-7xl border-t border-ink/10 px-4 pt-12 sm:px-6 lg:px-8">
        <h2 className="font-mono text-[11px] uppercase tracking-[0.22em] text-ink/60">
          {es ? "Sigue leyendo" : "Keep reading"}
        </h2>
        <ul className="mt-8 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
          {related.map((a) => (
            <li key={a.slug}>
              <BlogCard article={a} locale={locale} cover={catalog.get(a.coverProduct)?.images[0]} />
            </li>
          ))}
        </ul>
      </aside>
    </main>
  );
}
