import Link from "next/link";
import Image from "next/image";
import { BLOG_CATEGORY_LABEL, type BlogArticle } from "@/data/blog/types";
import type { Locale } from "@/types/locale";
import type { ProductImage } from "@/types/product";

type Props = {
  article: BlogArticle;
  locale: Locale;
  cover?: ProductImage;
  /** The lead story: wide, with the photo beside the text on desktop. */
  featured?: boolean;
  priority?: boolean;
};

export function BlogCard({ article, locale, cover, featured, priority }: Props) {
  const minutes = locale === "es" ? `${article.readingMinutes} min de lectura` : `${article.readingMinutes} min read`;
  return (
    <Link
      href={`/${locale}/blog/${article.slug}`}
      className={`group flex h-full flex-col gap-5 ${featured ? "md:grid md:grid-cols-2 md:items-center md:gap-12" : ""}`}
    >
      {/* The catalog's own plaster tone, so the uncropped photo floats without a frame. */}
      <div className={`relative overflow-hidden rounded-2xl bg-mute-100 ${featured ? "aspect-[4/3] md:aspect-[5/4]" : "aspect-[4/3]"}`}>
        {cover ? (
          <Image
            src={cover.src}
            alt={cover.alt[locale]}
            fill
            priority={priority}
            sizes={featured ? "(max-width: 768px) 100vw, 50vw" : "(max-width: 768px) 100vw, 33vw"}
            className="object-contain object-bottom transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
          />
        ) : null}
      </div>
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-rouge">
          {BLOG_CATEGORY_LABEL[article.category][locale]}
          <span className="text-ink/45"> · {minutes}</span>
        </p>
        <h3
          className={`mt-3 font-display leading-[1.02] tracking-tight text-ink group-hover:text-rouge ${
            featured ? "text-4xl sm:text-5xl" : "text-2xl sm:text-[1.7rem]"
          }`}
        >
          {article.title[locale]}
        </h3>
        <p className={`mt-3 text-ink/70 ${featured ? "max-w-[52ch] text-base sm:text-lg" : "text-[15px] leading-relaxed"}`}>
          {article.description[locale]}
        </p>
      </div>
    </Link>
  );
}
