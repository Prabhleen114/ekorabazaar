import { getAllPosts, inferBlogDomain } from "@/lib/blog";
import BuyerNavbar from "@/components/BuyerNavbar";
import BuyerFooter from "@/components/BuyerFooter";
import BlogDirectoryClient, { type BlogCardSummary } from "./BlogDirectoryClient";
import Link from "next/link";
import { Metadata } from "next";
import serialize from "serialize-javascript";

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://ekorabazaar.in";

export const metadata: Metadata = {
  title: "Maker Knowledge Base & Craft Tutorials",
  description:
    "Step-by-step beginner, intermediate, and expert tutorials on candle making, soap crafting, perfume blending, and shampoo bases in India.",
  keywords: [
    "candle making tutorials India",
    "soap making guides India",
    "perfume formulation blog",
    "attar blending guide",
    "shampoo base formulation",
    "Ekora Bazaar knowledge base",
  ],
  alternates: { canonical: `${BASE_URL}/blog` },
  robots: { index: true, follow: true },
  openGraph: {
    title: "Maker Knowledge Base & Craft Tutorials",
    description:
      "Step-by-step tutorials across candle making, soap crafting, perfume & attar, and shampoo bases for Indian makers.",
    url: `${BASE_URL}/blog`,
    type: "website",
    siteName: "Ekora Bazaar",
    images: [{ url: `${BASE_URL}/og-image.jpg`, width: 1200, height: 630, alt: "Ekora Bazaar Craft Maker Blog" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Maker Knowledge Base & Craft Tutorials",
    description:
      "Step-by-step tutorials across candle making, soap crafting, perfume & attar, and shampoo bases for Indian makers.",
    images: [`${BASE_URL}/og-image.jpg`],
  },
};

function formatDate(iso: string) {
  if (!iso || Number.isNaN(Date.parse(iso))) return "";
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function buildAuthorRef(author: string) {
  const isOrg = !author || /team|lab|desk|ekora/i.test(author);
  return isOrg
    ? { "@type": "Organization", name: author || "Ekora Bazaar Editorial Team", url: `${BASE_URL}/about` }
    : { "@type": "Person", name: author };
}

export default function BlogIndexPage() {
  const posts = getAllPosts();
  const summaries: BlogCardSummary[] = posts.map((p) => ({
    slug: p.slug,
    title: p.frontmatter.title,
    description: p.frontmatter.description,
    author: p.frontmatter.author,
    domain: inferBlogDomain(p),
    level: p.frontmatter.level,
    tag: p.frontmatter.tags[0],
    readingTimeMinutes: p.frontmatter.readingTimeMinutes,
    publishedAtFormatted: formatDate(p.frontmatter.publishedAt),
  }));

  const blogSchema = {
    "@context": "https://schema.org",
    "@type": "Blog",
    "@id": `${BASE_URL}/blog#blog`,
    url: `${BASE_URL}/blog`,
    name: "Ekora Bazaar Maker Knowledge Base",
    description:
      "Step-by-step beginner, intermediate, and expert tutorials on candle making, soap crafting, perfume blending, and shampoo bases in India.",
    inLanguage: "en-IN",
    publisher: {
      "@type": "Organization",
      "@id": `${BASE_URL}/#organization`,
      name: "Ekora Bazaar",
      url: BASE_URL,
    },
    blogPost: posts.slice(0, 30).map((p) => {
      const pubValid = p.frontmatter.publishedAt && !Number.isNaN(Date.parse(p.frontmatter.publishedAt));
      const modStr = p.frontmatter.updatedAt || p.frontmatter.publishedAt;
      const modValid = modStr && !Number.isNaN(Date.parse(modStr));
      return {
        "@type": "BlogPosting",
        "@id": `${BASE_URL}/blog/${p.slug}#article`,
        headline: p.frontmatter.title,
        description: p.frontmatter.description,
        url: `${BASE_URL}/blog/${p.slug}`,
        mainEntityOfPage: `${BASE_URL}/blog/${p.slug}`,
        ...(pubValid ? { datePublished: p.frontmatter.publishedAt } : {}),
        ...(modValid ? { dateModified: modStr } : {}),
        author: buildAuthorRef(p.frontmatter.author),
        ...(p.frontmatter.featuredImage
          ? {
              image: [
                p.frontmatter.featuredImage.startsWith("http")
                  ? p.frontmatter.featuredImage
                  : `${BASE_URL}${p.frontmatter.featuredImage.startsWith("/") ? p.frontmatter.featuredImage : `/${p.frontmatter.featuredImage}`}`,
              ],
            }
          : {}),
      };
    }),
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: BASE_URL },
      { "@type": "ListItem", position: 2, name: "Blog", item: `${BASE_URL}/blog` },
    ],
  };

  return (
    <main className="min-h-screen bg-brand-bg flex flex-col">
      <BuyerNavbar />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serialize([blogSchema, breadcrumbSchema], { isJSON: true }) }}
      />

      <div className="pt-22 pb-16 px-4 md:px-6 max-w-6xl mx-auto w-full flex-1 space-y-8">
        <div className="bg-white rounded-3xl border border-brand-linen p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="max-w-3xl space-y-3">
            <nav aria-label="Breadcrumb" className="text-sm text-brand-charcoal/60">
              <ol className="flex items-center gap-2">
                <li>
                  <Link href="/" className="hover:text-brand-orange transition-colors">
                    Home
                  </Link>
                </li>
                <li aria-hidden="true">›</li>
                <li className="text-brand-charcoal font-medium">Blog</li>
              </ol>
            </nav>
            <h1 className="text-3xl md:text-5xl font-bold font-serif text-brand-charcoal">
              Maker Knowledge Base
            </h1>
            <p className="text-base md:text-lg text-brand-charcoal/70 leading-relaxed">
              Beginner, intermediate, and expert tutorials for Indian candle makers, soap artisans, perfumers, and haircare formulators—with real grams, temperatures, and INR costings.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link
              href="/guides"
              className="px-4 py-2.5 rounded-xl bg-brand-charcoal text-white text-xs sm:text-sm font-semibold hover:bg-black transition-colors"
            >
              Browse Guides Hub
            </Link>
            <Link
              href="/tools/batch-cost-and-test-log"
              className="px-4 py-2.5 rounded-xl bg-stone-100 text-brand-charcoal text-xs sm:text-sm font-semibold hover:bg-stone-200 transition-colors"
            >
              Cost &amp; Wick Log Tool
            </Link>
          </div>
        </div>

        {summaries.length === 0 ? (
          <p className="text-brand-charcoal/60 text-lg">Articles coming soon.</p>
        ) : (
          <BlogDirectoryClient posts={summaries} />
        )}
      </div>

      <BuyerFooter />
    </main>
  );
}
