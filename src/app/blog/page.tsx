import { getAllPosts } from "@/lib/blog";
import BuyerNavbar from "@/components/BuyerNavbar";
import BuyerFooter from "@/components/BuyerFooter";
import BlogDirectoryClient, { type BlogCardSummary } from "./BlogDirectoryClient";
import Link from "next/link";
import { Metadata } from "next";
import serialize from "serialize-javascript";

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://ekorabazaar.in";

export const metadata: Metadata = {
  title: "Craft Maker Knowledge Base | Blog",
  description:
    "Step-by-step beginner, intermediate, and expert tutorials on candle making, soap crafting, perfume blending, and shampoo bases in India.",
  alternates: { canonical: `${BASE_URL}/blog` },
  openGraph: {
    title: "Craft Maker Knowledge Base | Blog",
    description:
      "Step-by-step tutorials across candle making, soap crafting, perfume & attar, and shampoo bases for Indian makers.",
    url: `${BASE_URL}/blog`,
    type: "website",
    images: [{ url: `${BASE_URL}/og-image.jpg`, width: 1200, height: 630, alt: "Ekora Bazaar Craft Maker Blog" }],
  },
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function BlogIndexPage() {
  const posts = getAllPosts();
  const summaries: BlogCardSummary[] = posts.map((p) => ({
    slug: p.slug,
    title: p.frontmatter.title,
    description: p.frontmatter.description,
    author: p.frontmatter.author,
    domain: p.frontmatter.domain,
    level: p.frontmatter.level,
    tag: p.frontmatter.tags[0],
    readingTimeMinutes: p.frontmatter.readingTimeMinutes,
    publishedAtFormatted: formatDate(p.frontmatter.publishedAt),
  }));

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
        dangerouslySetInnerHTML={{ __html: serialize(breadcrumbSchema, { isJSON: true }) }}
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
