import { SITE } from "@/data/site";
import type { BlogArticle } from "@/data/blog/types";
import type { Locale } from "@/types/locale";
import { plainText } from "@/components/blog/RichText";

/**
 * BlogPosting + FAQPage for one article. The publisher points at the shop's
 * existing organization node, and every FAQ entry is also rendered on the page.
 */
export function BlogPostingLD({ article, locale, image }: { article: BlogArticle; locale: Locale; image?: string }) {
  const url = `${SITE.url}/${locale}/blog/${article.slug}`;
  const graph: Record<string, unknown>[] = [
    {
      "@type": "BlogPosting",
      "@id": `${url}#article`,
      headline: article.title[locale],
      description: article.description[locale],
      inLanguage: locale,
      datePublished: article.date,
      dateModified: article.updated ?? article.date,
      mainEntityOfPage: url,
      ...(image ? { image: [`${SITE.url}${image}`] } : {}),
      author: { "@type": "Organization", "@id": SITE.ld.orgId, name: SITE.merchantName, url: SITE.url },
      publisher: { "@id": SITE.ld.orgId },
    },
  ];
  if (article.faq.length > 0) {
    graph.push({
      "@type": "FAQPage",
      "@id": `${url}#faq`,
      mainEntity: article.faq.map((f) => ({
        "@type": "Question",
        name: plainText(f.q[locale]),
        acceptedAnswer: { "@type": "Answer", text: plainText(f.a[locale]) },
      })),
    });
  }
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@graph": graph }) }}
    />
  );
}
