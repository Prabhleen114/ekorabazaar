import {
  extractBlogFaqs,
  extractToc,
  getAllPosts,
  getPostBySlug,
  getRelatedPosts,
  inferBlogDomain,
  markdownToHtml,
} from "@/lib/blog";
import { generateFaqSchema } from "@/lib/seo";
import { getGuideContentBySlug } from "@/lib/guides";
import { isDeprecatedProductId } from "@/lib/product-redirects";
import { notFound } from "next/navigation";
import BuyerNavbar from "@/components/BuyerNavbar";
import BuyerFooter from "@/components/BuyerFooter";
import Link from "next/link";
import { Metadata } from "next";
import serialize from "serialize-javascript";
import prisma from "@/lib/db";
import { ProductStatus } from "@prisma/client";
import ProductCard, { ProductCardItem } from "@/components/ProductCard";
import { ALL_CATEGORIES } from "@/lib/categories";
import { sanitizeHtml } from "@/lib/sanitize";

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://ekorabazaar.in";

type Props = { params: Promise<{ slug: string }> };

function resolveAbsoluteUrl(url: string): string {
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${BASE_URL}${url.startsWith("/") ? url : `/${url}`}`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) {
    return {
      title: "Article Not Found",
      robots: { index: false, follow: false },
    };
  }

  const { frontmatter } = post;
  const title = frontmatter.title;
  const rawDescription = frontmatter.description.trim();
  const description =
    rawDescription.length > 160 ? `${rawDescription.slice(0, 157).trimEnd()}...` : rawDescription;

  if (frontmatter.draft) {
    return {
      title,
      description,
      robots: { index: false, follow: false },
    };
  }

  const ogImage = frontmatter.featuredImage
    ? resolveAbsoluteUrl(frontmatter.featuredImage)
    : `${BASE_URL}/og-image.jpg`;

  return {
    title,
    description,
    ...(frontmatter.tags.length > 0 ? { keywords: frontmatter.tags } : {}),
    alternates: { canonical: `${BASE_URL}/blog/${slug}` },
    robots: { index: true, follow: true },
    openGraph: {
      title,
      description,
      url: `${BASE_URL}/blog/${slug}`,
      type: "article",
      siteName: "Ekora Bazaar",
      ...(frontmatter.publishedAt ? { publishedTime: frontmatter.publishedAt } : {}),
      ...(frontmatter.updatedAt || frontmatter.publishedAt
        ? { modifiedTime: frontmatter.updatedAt || frontmatter.publishedAt }
        : {}),
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
    authors: [{ name: frontmatter.author }],
  };
}

export async function generateStaticParams() {
  return getAllPosts().map((p) => ({ slug: p.slug }));
}

export const dynamicParams = false;

const DOMAIN_FALLBACK_CATEGORY: Record<string, string> = {
  candle: "Candle Waxes & Additives",
  soap: "Artisan Soap Bases",
  "perfume-attar": "Fragrance Oils",
  "shampoo-base": "Haircare & Wash Bases",
  "resin-moulds": "Eco-Resin & Stone Moulds",
};

const DOMAIN_GUIDE_FALLBACKS: Record<string, Array<{ label: string; slug: string }>> = {
  candle: [
    { label: "Candle Making Supplies", slug: "candle-making-supplies" },
    { label: "Candle Waxes & Additives", slug: "candle-waxes-additives" },
    { label: "Wick Systems & Hardware", slug: "wick-systems-hardware" },
  ],
  soap: [{ label: "Artisan Soap Bases", slug: "artisan-soap-bases" }],
  "perfume-attar": [{ label: "Fragrance Oils", slug: "fragrance-oils" }],
  "shampoo-base": [{ label: "Haircare & Wash Bases", slug: "haircare-wash-bases" }],
};

// Deduplicate build-time / ISR category lookups so 127 articles share ~10 queries total
const categoryProductsCache = new Map<string, { expiresAt: number; promise: Promise<ProductCardItem[]> }>();
const CATEGORY_CACHE_TTL_MS = 5 * 60 * 1000;

function fetchCategoryProducts(categoryId: string): Promise<ProductCardItem[]> {
  const now = Date.now();
  const cached = categoryProductsCache.get(categoryId);
  if (cached && cached.expiresAt > now) {
    return cached.promise;
  }

  const promise = prisma.product
    .findMany({
      where: {
        category: categoryId,
        status: ProductStatus.PUBLISHED,
        isActive: true,
        stock: { gt: 0 },
        price: { gt: 0 },
        OR: [{ sellerId: null }, { seller: { accountStatus: "ACTIVE" } }],
      },
      select: {
        id: true,
        title: true,
        category: true,
        price: true,
        customerPrice: true,
        mrp: true,
        source: true,
        imageUrl: true,
        wholesaleTiers: true,
      },
      take: 12,
      orderBy: { createdAt: "desc" },
    })
    .then((products) => products.filter((p) => !isDeprecatedProductId(String(p.id))).slice(0, 4))
    .catch(() => []);

  categoryProductsCache.set(categoryId, { expiresAt: now + CATEGORY_CACHE_TTL_MS, promise });
  return promise;
}

async function getRelatedProducts(tags: string[], domain: string): Promise<ProductCardItem[]> {
  const matchingCat =
    ALL_CATEGORIES.find((c) => tags.includes(c.label) || tags.includes(c.id)) ||
    ALL_CATEGORIES.find((c) => c.id === DOMAIN_FALLBACK_CATEGORY[domain]);
  if (!matchingCat) return [];
  return fetchCategoryProducts(matchingCat.id);
}

function formatDate(iso: string) {
  if (!iso || Number.isNaN(Date.parse(iso))) return "";
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default async function BlogArticlePage({ params }: Props) {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) notFound();

  const { frontmatter, content } = post;
  const domain = inferBlogDomain(post);
  const htmlContent = markdownToHtml(content);
  const toc = extractToc(content);
  const faqs = extractBlogFaqs(content);
  const relatedProducts = await getRelatedProducts(frontmatter.tags, domain);
  const relatedArticles = getRelatedPosts(post, 4);

  // Related guides: match category slug or domain fallback (only link guides with authored content)
  const tagGuides = frontmatter.tags
    .map((tag) => ALL_CATEGORIES.find((c) => c.label === tag || c.id === tag))
    .filter(Boolean)
    .map((cat) => ({
      label: cat!.label,
      slug: cat!.label.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    }))
    .filter((g) => Boolean(getGuideContentBySlug(g.slug)));

  const relatedGuides = (tagGuides.length > 0 ? tagGuides : DOMAIN_GUIDE_FALLBACKS[domain] || [])
    .filter((g) => Boolean(getGuideContentBySlug(g.slug)))
    .slice(0, 3);

  const wordCount = content.split(/\s+/).filter(Boolean).length;
  const pubValid = Boolean(frontmatter.publishedAt && !Number.isNaN(Date.parse(frontmatter.publishedAt)));
  const modStr = frontmatter.updatedAt || frontmatter.publishedAt;
  const modValid = Boolean(modStr && !Number.isNaN(Date.parse(modStr)));
  const isOrgAuthor = !frontmatter.author || /team|lab|desk|ekora/i.test(frontmatter.author);

  const articleSchema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": `${BASE_URL}/blog/${slug}#article`,
    headline: frontmatter.title,
    description: frontmatter.description,
    url: `${BASE_URL}/blog/${slug}`,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `${BASE_URL}/blog/${slug}`,
    },
    isPartOf: {
      "@type": "Blog",
      "@id": `${BASE_URL}/blog#blog`,
      name: "Ekora Bazaar Maker Knowledge Base",
      url: `${BASE_URL}/blog`,
    },
    inLanguage: "en-IN",
    wordCount,
    ...(frontmatter.tags[0] ? { articleSection: frontmatter.tags[0] } : {}),
    ...(frontmatter.tags.length > 0 ? { keywords: frontmatter.tags.join(", ") } : {}),
    ...(frontmatter.featuredImage ? { image: [resolveAbsoluteUrl(frontmatter.featuredImage)] } : {}),
    ...(pubValid ? { datePublished: frontmatter.publishedAt } : {}),
    ...(modValid ? { dateModified: modStr } : {}),
    author: isOrgAuthor
      ? {
          "@type": "Organization",
          name: frontmatter.author || "Ekora Bazaar Editorial Team",
          url: `${BASE_URL}/about`,
        }
      : {
          "@type": "Person",
          name: frontmatter.author,
        },
    publisher: {
      "@type": "Organization",
      "@id": `${BASE_URL}/#organization`,
      name: "Ekora Bazaar",
      url: BASE_URL,
    },
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: BASE_URL },
      { "@type": "ListItem", position: 2, name: "Blog", item: `${BASE_URL}/blog` },
      { "@type": "ListItem", position: 3, name: frontmatter.title, item: `${BASE_URL}/blog/${slug}` },
    ],
  };

  const schemas: any[] = [articleSchema, breadcrumbSchema];
  if (faqs.length > 0) {
    schemas.push(generateFaqSchema(faqs));
  }

  return (
    <main className="min-h-screen bg-brand-bg flex flex-col">
      <BuyerNavbar />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serialize(schemas, { isJSON: true }),
        }}
      />

      <div className="pt-24 pb-16 px-4 md:px-6 max-w-6xl mx-auto w-full flex-1">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="mb-6 text-sm text-brand-charcoal/60">
          <ol className="flex items-center gap-2 flex-wrap">
            <li><Link href="/" className="hover:text-brand-orange transition-colors">Home</Link></li>
            <li aria-hidden="true">›</li>
            <li><Link href="/blog" className="hover:text-brand-orange transition-colors">Blog</Link></li>
            <li aria-hidden="true">›</li>
            <li className="text-brand-charcoal font-medium line-clamp-1">{frontmatter.title}</li>
          </ol>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-10">
          {/* Main Article */}
          <div>
            {/* Header */}
            <div className="mb-8">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                {frontmatter.tags[0] && (
                  <span className="text-xs font-mono uppercase tracking-wider text-brand-orange">
                    {frontmatter.tags[0]}
                  </span>
                )}
                {frontmatter.level && (
                  <span className="text-[11px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-md bg-stone-100 text-brand-charcoal/80">
                    {frontmatter.level}
                  </span>
                )}
              </div>
              <h1 className="text-3xl md:text-4xl font-bold font-serif text-brand-charcoal mb-4 leading-tight">
                {frontmatter.title}
              </h1>
              <p className="text-lg text-brand-charcoal/70 mb-4">{frontmatter.description}</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-brand-charcoal/60 border-t border-brand-linen pt-4">
                <span>By {frontmatter.author}</span>
                <span>·</span>
                <span>Reviewed by {frontmatter.reviewedBy || "Ekora Formulation Review Desk"}</span>
                <span>·</span>
                <span>{frontmatter.readingTimeMinutes} min read</span>
                {formatDate(frontmatter.publishedAt) && (
                  <>
                    <span>·</span>
                    <time dateTime={frontmatter.publishedAt}>
                      {formatDate(frontmatter.publishedAt)}
                    </time>
                  </>
                )}
                {frontmatter.updatedAt &&
                  frontmatter.updatedAt !== frontmatter.publishedAt &&
                  formatDate(frontmatter.updatedAt) && (
                    <>
                      <span>·</span>
                      <span>Updated {formatDate(frontmatter.updatedAt)}</span>
                    </>
                  )}
              </div>
            </div>


            {/* Direct Answer / Key Takeaway Summary Box */}
            <div className="mb-8 p-5 sm:p-6 bg-stone-50 rounded-2xl border border-brand-linen/80">
              <span className="text-[11px] font-mono uppercase tracking-wider text-brand-orange font-bold block mb-1">
                Direct Answer &bull; Key Takeaway
              </span>
              <p className="text-sm md:text-base text-brand-charcoal/85 leading-relaxed font-medium">
                {frontmatter.description}
              </p>
            </div>

            {/* Article body */}
            <article
              className="prose prose-stone max-w-none prose-headings:font-serif prose-headings:text-brand-charcoal prose-a:text-brand-orange prose-a:no-underline hover:prose-a:underline prose-table:text-sm prose-th:bg-stone-100 prose-th:px-3 prose-th:py-2 prose-th:text-left prose-td:px-3 prose-td:py-2 prose-td:border-b prose-td:border-brand-linen"
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(htmlContent) }}
            />

            {/* Author box */}
            <div className="mt-12 p-6 bg-white rounded-2xl border border-brand-linen flex items-start gap-4">
              <div className="w-12 h-12 rounded-full bg-brand-orange/10 flex items-center justify-center flex-shrink-0">
                <span className="text-brand-orange font-bold text-lg font-serif">E</span>
              </div>
              <div>
                <p className="font-bold text-brand-charcoal">{frontmatter.author}</p>
                <p className="text-sm text-brand-charcoal/65 mt-1">
                  The Ekora Bazaar Editorial Team writes practical guides for India&apos;s craft
                  maker community — covering candle making, soap crafting, resin art, fragrance
                  formulation, and sourcing raw materials.
                </p>
              </div>
            </div>

            {/* Related Products */}
            {relatedProducts.length > 0 && (
              <div className="mt-12">
                <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-6">
                  Related Products
                </h2>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {relatedProducts.map((product, index) => (
                    <ProductCard key={product.id} product={product} index={index} priority={false} />
                  ))}
                </div>
              </div>
            )}

            {/* Related Guides */}
            {relatedGuides.length > 0 && (
              <div className="mt-12 p-6 bg-white rounded-2xl border border-brand-linen">
                <h2 className="text-lg font-bold font-serif text-brand-charcoal mb-4">Related Guides</h2>
                <ul className="space-y-2">
                  {relatedGuides.map((g) => (
                    <li key={g.slug}>
                      <Link
                        href={`/guides/${g.slug}`}
                        className="text-brand-orange hover:underline text-sm font-medium"
                      >
                        How to Choose {g.label}: A Buying Guide →
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Related Articles (Contextual Internal Links) */}
            {relatedArticles.length > 0 && (
              <section aria-labelledby="related-articles-heading" className="mt-10 p-6 bg-white rounded-2xl border border-brand-linen">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <h2 id="related-articles-heading" className="text-lg font-bold font-serif text-brand-charcoal">
                    Related Maker Tutorials
                  </h2>
                  <Link href="/blog" className="text-xs font-semibold text-brand-orange hover:underline">
                    All Tutorials →
                  </Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {relatedArticles.map((rel) => (
                    <Link
                      key={rel.slug}
                      href={`/blog/${rel.slug}`}
                      className="group block p-4 rounded-xl bg-stone-50 border border-brand-linen/80 hover:border-brand-orange/50 hover:bg-white transition-all"
                    >
                      <span className="text-[10px] font-mono uppercase tracking-wider text-brand-orange block mb-1">
                        {rel.frontmatter.tags[0] || "Maker Tutorial"}
                      </span>
                      <h3 className="font-bold text-sm text-brand-charcoal group-hover:text-brand-orange transition-colors line-clamp-2 mb-1">
                        {rel.frontmatter.title}
                      </h3>
                      <p className="text-xs text-brand-charcoal/65 line-clamp-2">
                        {rel.frontmatter.description}
                      </p>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Sidebar: Table of Contents */}
          {toc.length > 2 && (
            <aside className="hidden lg:block">
              <div className="sticky top-28 bg-white rounded-2xl border border-brand-linen p-6">
                <p className="text-xs font-mono uppercase tracking-wider text-brand-charcoal/50 mb-4">
                  Table of Contents
                </p>
                <nav>
                  <ul className="space-y-2">
                    {toc.map((item) => (
                      <li key={item.id} style={{ paddingLeft: item.level === 3 ? "0.75rem" : 0 }}>
                        <a
                          href={`#${item.id}`}
                          className="text-sm text-brand-charcoal/70 hover:text-brand-orange transition-colors"
                        >
                          {item.text}
                        </a>
                      </li>
                    ))}
                  </ul>
                </nav>
              </div>
            </aside>
          )}
        </div>
      </div>

      <BuyerFooter />
    </main>
  );
}
