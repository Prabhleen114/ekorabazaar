import {
  getAllGuideDefinitions,
  getGuideContentBySlug,
  getTopicBankClusterForGuideSlug,
  resolveGuideDefinitionBySlug,
} from "@/lib/guides";
import { notFound } from "next/navigation";
import BuyerNavbar from "@/components/BuyerNavbar";
import BuyerFooter from "@/components/BuyerFooter";
import Link from "next/link";
import { Metadata } from "next";
import serialize from "serialize-javascript";
import { getWholesaleCategoryFaqs } from "@/lib/faqs";
import { generateFaqSchema } from "@/lib/seo";
import { sanitizeHtml } from "@/lib/sanitize";

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://ekorabazaar.in";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const categoryObj = resolveGuideDefinitionBySlug(slug);

  if (!categoryObj) {
    return {
      title: "Guide Not Found",
      robots: { index: false, follow: false },
    };
  }

  const customGuide = getGuideContentBySlug(slug);
  if (customGuide) {
    const metaTitle = customGuide.frontmatter.metaTitle;
    const rawMetaDesc = customGuide.frontmatter.metaDescription;
    const metaDescription =
      rawMetaDesc.length > 160 ? `${rawMetaDesc.slice(0, 157).trimEnd()}...` : rawMetaDesc;
    return {
      title: { absolute: metaTitle },
      description: metaDescription,
      alternates: {
        canonical: `${BASE_URL}/guides/${slug}`,
      },
      openGraph: {
        title: metaTitle,
        description: metaDescription,
        url: `${BASE_URL}/guides/${slug}`,
        type: "article",
        publishedTime: customGuide.frontmatter.publishedAt,
        modifiedTime: customGuide.frontmatter.updatedAt || customGuide.frontmatter.publishedAt,
        images: [{ url: `${BASE_URL}/og-image.jpg`, width: 1200, height: 630, alt: metaTitle }],
      },
      robots: { index: true, follow: true },
    };
  }

  const title = `How to Choose ${categoryObj.label}`;
  const rawDescription = `Practical wholesale buying guide for ${categoryObj.label} in India — quality specs, trial MOQs, and usage tips.`;
  const description =
    rawDescription.length > 160 ? `${rawDescription.slice(0, 157).trimEnd()}...` : rawDescription;

  return {
    title,
    description,
    alternates: {
      canonical: `${BASE_URL}/guides/${slug}`,
    },
    openGraph: {
      title,
      description,
      url: `${BASE_URL}/guides/${slug}`,
      type: "article",
      images: [{ url: `${BASE_URL}/og-image.jpg`, width: 1200, height: 630, alt: title }],
    },
    // Thin template fallback without custom editorial content: keep crawlable for navigation, out of search index
    robots: { index: false, follow: true },
  };
}

export async function generateStaticParams() {
  return getAllGuideDefinitions().map((cat) => ({
    slug: cat.slug,
  }));
}

export const dynamicParams = false;

export default async function GuidePage({ params }: Props) {
  const { slug } = await params;
  const categoryObj = resolveGuideDefinitionBySlug(slug);

  if (!categoryObj) {
    notFound();
  }

  const customGuide = getGuideContentBySlug(slug);
  const wholesaleSlug =
    customGuide?.frontmatter.wholesaleSlug || categoryObj.wholesaleSlug || slug;
  const shopHref =
    slug === "candle-making-supplies"
      ? "/shop?q=candle"
      : `/shop?category=${encodeURIComponent(categoryObj.label)}`;

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": BASE_URL },
      { "@type": "ListItem", "position": 2, "name": "Guides", "item": `${BASE_URL}/guides` },
      { "@type": "ListItem", "position": 3, "name": categoryObj.label, "item": `${BASE_URL}/guides/${slug}` },
    ],
  };

  const articleSchema = customGuide
    ? {
        "@context": "https://schema.org",
        "@type": "Article",
        "headline": customGuide.frontmatter.title,
        "description": customGuide.frontmatter.metaDescription,
        "url": `${BASE_URL}/guides/${slug}`,
        "datePublished": customGuide.frontmatter.publishedAt,
        "dateModified":
          customGuide.frontmatter.updatedAt || customGuide.frontmatter.publishedAt,
        "publisher": {
          "@type": "Organization",
          "@id": `${BASE_URL}/#organization`,
          "name": "Ekora Bazaar",
          "url": BASE_URL,
          "logo": { "@type": "ImageObject", "url": `${BASE_URL}/images/2.png` },
        },
        "author": {
          "@type": "Organization",
          "name": "Ekora Bazaar Editorial Team",
          "url": `${BASE_URL}/about`,
        },
      }
    : {
        "@context": "https://schema.org",
        "@type": "Article",
        "headline": `How to Choose ${categoryObj.label}: A Buying Guide`,
        "description": `Practical guidance on selecting and sourcing ${categoryObj.label} for small businesses and makers in India.`,
        "url": `${BASE_URL}/guides/${slug}`,
        "publisher": {
          "@type": "Organization",
          "@id": `${BASE_URL}/#organization`,
          "name": "Ekora Bazaar",
          "url": BASE_URL,
          "logo": { "@type": "ImageObject", "url": `${BASE_URL}/images/2.png` },
        },
        "author": {
          "@type": "Organization",
          "name": "Ekora Bazaar Editorial Team",
          "url": `${BASE_URL}/about`,
        },
      };

  const categoryFaqs =
    customGuide && customGuide.faqs.length > 0
      ? customGuide.faqs
      : getWholesaleCategoryFaqs(categoryObj.label);
  const faqSchema = generateFaqSchema(categoryFaqs);
  const clusterPosts = getTopicBankClusterForGuideSlug(slug);

  return (
    <main className="min-h-screen bg-brand-bg flex flex-col">
      <BuyerNavbar />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serialize([breadcrumbSchema, articleSchema, faqSchema], { isJSON: true }),
        }}
      />

      <div className="pt-6 md:pt-8 pb-12 px-4 md:px-6 max-w-4xl mx-auto w-full flex-1">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="mb-4 text-sm text-brand-charcoal/60">
          <ol className="flex items-center gap-2 flex-wrap">
            <li><Link href="/" className="hover:text-brand-orange transition-colors">Home</Link></li>
            <li aria-hidden="true">›</li>
            <li><Link href="/guides" className="hover:text-brand-orange transition-colors">Guides</Link></li>
            <li aria-hidden="true">›</li>
            <li className="text-brand-charcoal font-medium">{categoryObj.label} Guide</li>
          </ol>
        </nav>

        <article className="bg-white p-6 sm:p-8 md:p-12 rounded-3xl border border-brand-linen shadow-sm max-w-none">
          {customGuide ? (
            <>
              <div className="mb-6">
                <span className="text-xs font-mono uppercase tracking-wider text-brand-orange font-semibold block mb-2">
                  Beginner Buying Guide &bull; {customGuide.frontmatter.readingTimeMinutes} min read
                </span>
                <h1 className="text-3xl md:text-4xl font-bold font-serif text-brand-charcoal mb-3 leading-tight">
                  {customGuide.frontmatter.title}
                </h1>
                <p className="text-base md:text-lg text-brand-charcoal/75 leading-relaxed">
                  {customGuide.frontmatter.metaDescription}
                </p>
              </div>

              {/* Quick Answer Callout */}
              {customGuide.quickAnswerHtml && (
                <div className="my-8 p-6 bg-stone-50 border border-brand-linen rounded-2xl">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-brand-orange font-bold block mb-1">
                    Quick Answer &bull; Starter Summary
                  </span>
                  <div
                    className="prose prose-stone max-w-none prose-p:text-sm md:prose-p:text-base prose-p:text-brand-charcoal/85 prose-p:leading-relaxed prose-p:my-0 prose-a:text-brand-orange prose-a:no-underline hover:prose-a:underline"
                    dangerouslySetInnerHTML={{ __html: sanitizeHtml(customGuide.quickAnswerHtml) }}
                  />
                </div>
              )}

              {/* Table of Contents */}
              {customGuide.toc.length > 0 && (
                <nav
                  aria-label="Guide contents"
                  className="mb-8 p-5 bg-stone-50/60 border border-brand-linen/80 rounded-2xl"
                >
                  <span className="text-xs font-mono uppercase tracking-wider text-brand-charcoal/60 font-semibold block mb-3">
                    In This Guide
                  </span>
                  <ol className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-sm">
                    {customGuide.toc
                      .filter((item) => item.level === 2)
                      .map((item) => (
                        <li key={item.id}>
                          <a
                            href={`#${item.id}`}
                            className="text-brand-charcoal/80 hover:text-brand-orange transition-colors"
                          >
                            {item.text}
                          </a>
                        </li>
                      ))}
                  </ol>
                </nav>
              )}

              {/* Main Guide Body */}
              <div
                className="prose prose-stone max-w-none prose-headings:font-serif prose-headings:text-brand-charcoal prose-h2:mt-10 prose-h2:mb-4 prose-h3:mt-6 prose-h3:mb-2 prose-a:text-brand-orange prose-a:no-underline hover:prose-a:underline prose-table:text-sm prose-th:bg-stone-100 prose-th:px-3 prose-th:py-2 prose-th:text-left prose-td:px-3 prose-td:py-2 prose-td:border-b prose-td:border-brand-linen prose-img:rounded-xl prose-img:w-auto prose-img:max-w-full prose-img:h-auto prose-img:mx-auto prose-img:object-contain"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(customGuide.mainHtml) }}
              />
            </>
          ) : (
            <div className="prose prose-stone max-w-none">
              <h1 className="text-3xl md:text-4xl font-bold font-serif text-brand-charcoal mb-4">
                How to Choose {categoryObj.label}: A Buying Guide for Makers
              </h1>

              <p className="text-lg text-brand-charcoal/80 leading-relaxed mb-6">
                Whether you are a small creator, an emerging brand, or a commercial manufacturing operation,
                sourcing quality <strong>{categoryObj.label}</strong> requires understanding what the
                technical specifications mean and how they affect your finished products.
                This guide covers the key factors to consider before you place a wholesale order.
              </p>

              {/* Direct Answer Summary Box */}
              <div className="not-prose my-8 p-6 bg-stone-50 border border-brand-linen rounded-2xl">
                <span className="text-[11px] font-mono uppercase tracking-wider text-brand-orange font-bold block mb-1">
                  Direct Answer &bull; Sourcing Summary
                </span>
                <h2 className="text-lg font-serif font-bold text-brand-charcoal mb-3">
                  Key Sourcing Criteria for {categoryObj.label}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-brand-charcoal/80 leading-relaxed">
                  <div className="space-y-1">
                    <strong className="block text-brand-charcoal font-semibold">1. Minimum Order &amp; Sampling:</strong>
                    <p>Begin with 1 unit trial samples or small slabs before committing to 12+ unit wholesale cartons to verify hot throw, demoulding, and scent stability.</p>
                  </div>
                  <div className="space-y-1">
                    <strong className="block text-brand-charcoal font-semibold">2. Batch Specs &amp; Documentation:</strong>
                    <p>Request or download available batch documentation such as Certificate of Analysis (COA), Technical Data Sheet (TDS), SDS, or application-specific IFRA limits before large-scale production.</p>
                  </div>
                  <div className="space-y-1">
                    <strong className="block text-brand-charcoal font-semibold">3. Climate &amp; Storage:</strong>
                    <p>Store raw ingredients in dark, airtight containers below 25°C to prevent thermal degradation, oxidation, and humidity sweating in Indian summers.</p>
                  </div>
                  <div className="space-y-1">
                    <strong className="block text-brand-charcoal font-semibold">4. Weight-Based Delivery &amp; Invoicing:</strong>
                    <p>Ekora Bazaar estimates shipping by total order weight (Standard ₹90 up to 1 kg + ₹25/500g, ₹200/kg Express across India; ₹2,000/kg International) with automatic B2B GST tax invoices for full Input Tax Credit (ITC) eligibility.</p>
                  </div>
                </div>
              </div>

              <h2 className="text-2xl font-bold text-brand-charcoal mt-8 mb-4">1. Understanding Quality Documentation</h2>
              <p className="text-brand-charcoal/70 mb-6">
                When buying {categoryObj.label} at wholesale volume, ask suppliers for a
                certificate of analysis (COA) for each batch. Where applicable, request safety
                data sheets (SDS or MSDS) as well. These documents confirm what is in the product
                and allow you to accurately label your finished goods and comply with applicable
                regulations. Batch-to-batch consistency is especially important if you produce
                under your own brand.
              </p>

              <h2 className="text-2xl font-bold text-brand-charcoal mt-8 mb-4">2. Minimum Order Quantities and Pricing Tiers</h2>
              <p className="text-brand-charcoal/70 mb-6">
                Most wholesale suppliers structure pricing in volume tiers. Understanding your
                actual consumption rate before committing to a large order prevents over-ordering
                stock that may degrade before use. Calculate your monthly usage based on current
                or projected production volume, then add a reasonable safety buffer (typically 15–20%)
                before selecting a tier. For new materials, always begin with a smaller sample
                order to test performance before scaling.
              </p>

              <h2 className="text-2xl font-bold text-brand-charcoal mt-8 mb-4">3. Choosing the Right Variant for Your Application</h2>
              <p className="text-brand-charcoal/70 mb-6">
                Within the {categoryObj.label} category, there are often several grades, formulations,
                or specifications suited to different end applications. Review the supplier&apos;s
                technical data sheet carefully, and if in doubt, ask for guidance on which variant
                performs best in your specific use case. Most suppliers are able to provide sample
                quantities before a bulk purchase.
              </p>
            </div>
          )}

          {/* Learning Cluster (Beginner -> Intermediate -> Expert) */}
          {clusterPosts.length > 0 && (
            <div className="not-prose mt-12 pt-8 border-t border-brand-linen">
              <span className="text-xs font-mono uppercase tracking-wider text-brand-orange block mb-1">
                Topic Cluster &bull; Step-by-Step Curriculum
              </span>
              <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-5">
                {categoryObj.label}: Beginner to Expert Guides ({clusterPosts.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {(["Beginner", "Intermediate", "Expert"] as const).map((lvl) => {
                  const lvlPosts = clusterPosts.filter((p) => p.level === lvl);
                  return (
                    <div key={lvl} className="p-4 bg-stone-50 rounded-2xl border border-brand-linen/80 space-y-2.5">
                      <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-brand-terracotta">
                        {lvl} ({lvlPosts.length})
                      </h3>
                      <ol className="space-y-1.5 text-xs sm:text-sm">
                        {lvlPosts.map((p) => (
                          <li key={p.slug}>
                            <Link
                              href={`/blog/${p.slug}`}
                              className="text-brand-charcoal/85 hover:text-brand-orange hover:underline leading-snug block"
                            >
                              {p.num}. {p.title}
                            </Link>
                          </li>
                        ))}
                      </ol>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Frequently Asked Questions */}
          <div className="not-prose mt-12 pt-8 border-t border-brand-linen">
            <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-6">
              Frequently Asked Questions About {categoryObj.label}
            </h2>
            <div className="space-y-4">
              {categoryFaqs.map((faq, idx) => (
                <div key={idx} className="p-4 bg-stone-50 rounded-xl border border-brand-linen/80">
                  <h3 className="font-bold text-brand-charcoal text-sm sm:text-base mb-1.5">
                    {faq.question}
                  </h3>
                  <p className="text-xs sm:text-sm text-brand-charcoal/75 leading-relaxed">
                    {faq.answer}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Closing CTA */}
          <div className="not-prose mt-12 p-8 bg-stone-50 rounded-2xl border border-brand-linen text-center">
            <h3 className="text-xl font-bold text-brand-charcoal mb-3">
              {customGuide ? `Ready to Test ${categoryObj.label}?` : `Browse ${categoryObj.label} on Ekora Bazaar`}
            </h3>
            {customGuide?.ctaHtml ? (
              <div
                className="text-brand-charcoal/75 mb-6 text-sm max-w-2xl mx-auto leading-relaxed [&_a]:text-brand-orange [&_a]:underline [&_p]:my-0"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(customGuide.ctaHtml) }}
              />
            ) : (
              <p className="text-brand-charcoal/70 mb-6 text-sm">
                View available products, pricing tiers, and supplier details for {categoryObj.label}.
              </p>
            )}
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                href={`/wholesale/${wholesaleSlug}`}
                className="bg-brand-orange text-white px-4 md:px-6 py-3 rounded-xl font-semibold hover:bg-brand-terracotta transition-colors shadow-md inline-block text-sm"
              >
                View Wholesale Products
              </Link>
              <Link
                href={shopHref}
                className="bg-white text-brand-charcoal border border-brand-linen px-4 md:px-6 py-3 rounded-xl font-semibold hover:bg-stone-50 transition-colors inline-block text-sm"
              >
                Browse All Products
              </Link>
            </div>
          </div>
        </article>
      </div>

      <BuyerFooter />
    </main>
  );
}
