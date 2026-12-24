import { notFound } from "next/navigation";
import { cache } from "react";
import { ProductStatus, SellerAccountStatus } from "@prisma/client";
import prisma from "@/lib/db";
import serialize from "serialize-javascript";
import { generateCategoryMetadata, generateFaqSchema, generateBreadcrumbSchema } from "@/lib/seo";
import { getWholesaleCategoryFaqs } from "@/lib/faqs";
import {
  getAllWholesaleDefinitions,
  resolveWholesaleCategoryBySlug,
  FRAGRANCE_RELATED_CROSS_LINKS,
  PERFUME_BASE_CATEGORY_SLUGS,
  WholesaleCategoryDefinition,
} from "@/lib/fragrance-collections";
import { normalizeProductBasePriceToINR, normalizeProductMrpToINR } from "@/lib/pricing";
import { extractPackagingUnitFromProduct, resolveProductVariantsAndUnit } from "@/lib/variants";
import { normalizeProductTitle } from "@/lib/product-title";
import BuyerNavbar from "@/components/BuyerNavbar";
import BuyerFooter from "@/components/BuyerFooter";
import ProductCard from "@/components/ProductCard";
import CategoryIntro from "@/components/CategoryIntro";
import NoResults from "@/components/NoResults";
import { findCatalogJsonProductById, getCatalogJsonProducts } from "@/lib/catalog-json";
import { getDeletedProductIds } from "@/lib/deleted-products";
import { isDeprecatedProductId } from "@/lib/product-redirects";
import { getGuideContentBySlug } from "@/lib/guides";
import Link from "next/link";
import { Metadata } from "next";
import { getPostsByCategory } from "@/lib/blog";

export const dynamicParams = false;
export const revalidate = 1800;

type Props = {
  params: Promise<{ category: string }>;
  searchParams?: Promise<{ page?: string; q?: string }>;
};

const WHOLESALE_PAGE_SIZE = 36;

type ProductType = {
  id: string;
  title: string;
  category: string | null;
  price: number;
  customerPrice?: number | null;
  mrp?: number | null;
  source?: string | null;
  imageUrl?: string | null;
  wholesaleTiers?: any;
  variants?: any[];
  packagingUnit?: string | null;
  isQuoteOnly?: boolean;
  _isINR?: boolean;
  currency?: string;
};

function normalizeCategoryName(cat: string | null | undefined): string {
  if (!cat) return "";
  return cat.trim().toLowerCase();
}

function slugToCategoryLabel(slug: string): WholesaleCategoryDefinition | undefined {
  return resolveWholesaleCategoryBySlug(slug);
}

async function getWholesaleProducts(
  categoryObj: WholesaleCategoryDefinition,
  searchParamsObj?: { page?: number; q?: string }
): Promise<{ items: ProductType[]; total: number; page: number; totalPages: number }> {
  const canonicalCategory = normalizeCategoryName(categoryObj.id);
  const categoryList = categoryObj.includeCategories && categoryObj.includeCategories.length > 0
    ? categoryObj.includeCategories
    : [categoryObj.id];
  const categorySetLower = new Set(categoryList.map((c) => c.toLowerCase()));
  const patterns = (categoryObj.titleMatchPatterns || []).map((p) => p.toLowerCase());
  const requestedPage = Math.max(1, Number(searchParamsObj?.page) || 1);

  let products: any[] = [];
  let totalDbCount = 0;
  try {
    const whereClause = {
      OR: categoryList.map((c) => ({ category: { equals: c, mode: "insensitive" as const } })),
      status: ProductStatus.PUBLISHED,
      isActive: true,
      AND: [
        {
          OR: [
            { sellerId: null },
            { seller: { accountStatus: SellerAccountStatus.ACTIVE } },
          ],
        },
        ...(searchParamsObj?.q
          ? [{ title: { contains: String(searchParamsObj.q), mode: "insensitive" as const } }]
          : []),
      ],
    };

    if (patterns.length > 0) {
      products = await prisma.product.findMany({
        where: whereClause,
        select: {
          id: true,
          title: true,
          category: true,
          price: true,
          customerPrice: true,
          mrp: true,
          source: true,
          imageUrl: true,
          images: true,
          moq: true,
          stock: true,
          wholesaleTiers: true,
          sellerId: true,
          seller: { select: { id: true, brandName: true, accountStatus: true } },
        },
        orderBy: [{ stock: "desc" }, { createdAt: "desc" }],
      });
    } else {
      const [rows, count] = await Promise.all([
        prisma.product.findMany({
          where: whereClause,
          select: {
            id: true,
            title: true,
            category: true,
            price: true,
            customerPrice: true,
            mrp: true,
            source: true,
            imageUrl: true,
            images: true,
            moq: true,
            stock: true,
            wholesaleTiers: true,
            sellerId: true,
            seller: { select: { id: true, brandName: true, accountStatus: true } },
          },
          skip: (requestedPage - 1) * WHOLESALE_PAGE_SIZE,
          take: WHOLESALE_PAGE_SIZE,
          orderBy: [{ stock: "desc" }, { createdAt: "desc" }],
        }),
        prisma.product.count({ where: whereClause }),
      ]);
      products = rows;
      totalDbCount = count;
    }
  } catch (err) {
    console.warn(`Could not load products for wholesale category ${categoryObj.label} at build time:`, err);
  }

  const deletedIds = await getDeletedProductIds();
  products = products.filter((p) => {
    const pid = String(p.id);
    return !isDeprecatedProductId(pid) && !deletedIds.has(pid);
  });

  let total = totalDbCount;
  if (patterns.length > 0 && products.length > 0) {
    const scored = products
      .map((p) => {
        const hay = `${p.title || ""} ${p.category || ""}`.toLowerCase();
        const matchScore = patterns.reduce((acc, pat) => (hay.includes(pat) ? acc + 1 : acc), 0);
        const primaryBoost = p.category && categoryList[0] && p.category.toLowerCase() === categoryList[0].toLowerCase() ? 2 : 0;
        const stockBoost = p.stock > 0 && (p.customerPrice ?? p.price) > 0 ? 5 : 0;
        return { p, score: matchScore + primaryBoost + stockBoost };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.p);
    total = scored.length;
    const start = (requestedPage - 1) * WHOLESALE_PAGE_SIZE;
    products = scored.slice(start, start + WHOLESALE_PAGE_SIZE);
  } else {
    products = products
      .sort((a, b) => ((b.stock > 0 && (b.customerPrice ?? b.price) > 0 ? 1 : 0) - (a.stock > 0 && (a.customerPrice ?? a.price) > 0 ? 1 : 0)));
    if (total === 0) total = products.length;
  }

  const totalPages = Math.max(1, Math.ceil(total / WHOLESALE_PAGE_SIZE));
  const safePage = Math.min(requestedPage, totalPages);

  // Fallback to static catalog if DB returned 0 products and there are no search queries applied
  if (products.length === 0 && total === 0 && !searchParamsObj?.q) {
    const allMatching = (getCatalogJsonProducts() as any[])
      .filter((p) => {
        const pid = String(p.id);
        if (isDeprecatedProductId(pid) || deletedIds.has(pid)) return false;
        const pCat = normalizeCategoryName(p.category);
        if (!categorySetLower.has(pCat) && pCat !== canonicalCategory && p.category !== categoryObj.label) {
          return false;
        }
        if (patterns.length > 0) {
          const hay = `${p.name || p.title || ""} ${p.category || ""}`.toLowerCase();
          return patterns.some((pat) => hay.includes(pat));
        }
        return true;
      });
    const fallbackTotal = allMatching.length;
    const fallbackTotalPages = Math.max(1, Math.ceil(fallbackTotal / WHOLESALE_PAGE_SIZE));
    const fallbackPage = Math.min(requestedPage, fallbackTotalPages);
    const matching = allMatching.slice(
      (fallbackPage - 1) * WHOLESALE_PAGE_SIZE,
      fallbackPage * WHOLESALE_PAGE_SIZE
    );

    const items = matching.map((p) => {
      const rawPrice = typeof p.price === "number" ? p.price : parseFloat(p.price || "0");
      const isQuoteOnly = p.isQuoteOnly === true || isNaN(rawPrice) || rawPrice <= 0 || p.inStock === false;
      const validTiers = (Array.isArray(p.tiers) ? p.tiers : [])
        .filter((t: any) => t && Number(t.price) > 0)
        .map((t: any) => ({
          ...t,
          price: Math.round(Number(t.price) * 100), // normalize to paise to match ProductCard expectations
        }));

      return {
        id: String(p.id),
        title: normalizeProductTitle(p.name || p.title),
        category: p.category,
        price: isQuoteOnly ? 0 : Math.round(rawPrice * 100),
        source: "CATALOG",
        imageUrl: p.image || p.imageUrl || "/og-image.jpg",
        wholesaleTiers: validTiers,
        variants: p.variants || [],
        packagingUnit: extractPackagingUnitFromProduct(null, p, Array.isArray(p.variants) ? p.variants : []),
        isQuoteOnly,
      };
    });
    return { items, total: fallbackTotal, page: fallbackPage, totalPages: fallbackTotalPages };
  }

  const items = products.map((p) => {
    const effectivePrice = p.customerPrice ?? p.price;
    const isQuoteOnly = p.stock <= 0 || effectivePrice <= 0;
    const catItem = findCatalogJsonProductById(p.id);
    const { tiers, variants, packagingUnit } = resolveProductVariantsAndUnit({
      product: p as unknown as Record<string, unknown>,
      catalogItem: catItem as unknown as Record<string, unknown> | null,
    });

    return {
      id: String(p.id),
      title: normalizeProductTitle(p.title),
      category: p.category,
      price: normalizeProductBasePriceToINR(p),
      customerPrice: null,
      mrp: normalizeProductMrpToINR(p),
      source: p.source,
      imageUrl: p.imageUrl,
      wholesaleTiers: tiers,
      variants,
      packagingUnit,
      isQuoteOnly,
      _isINR: true,
      currency: "INR",
    };
  });
  return { items, total, page: safePage, totalPages };
}

const getCachedWholesaleProductsBySlug = cache(async (slug: string, page: number = 1) => {
  const categoryObj = slugToCategoryLabel(slug);
  if (!categoryObj) return { items: [] as ProductType[], total: 0, page: 1, totalPages: 1 };
  return getWholesaleProducts(categoryObj, { page });
});

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { category: slug } = await params;
  const resolvedSearch = searchParams ? await searchParams : {};
  const pageNum = Math.max(1, parseInt(String(resolvedSearch?.page || "1"), 10) || 1);
  const categoryObj = slugToCategoryLabel(slug);

  if (!categoryObj) return { title: "Wholesale Category Not Found" };

  const { items: products, totalPages } = await getCachedWholesaleProductsBySlug(slug, pageNum);
  const safePage = Math.min(pageNum, totalPages);
  const canonicalUrl =
    safePage > 1
      ? `https://ekorabazaar.in/wholesale/${slug}?page=${safePage}`
      : `https://ekorabazaar.in/wholesale/${slug}`;

  if (products.length === 0) {
    return {
      title: "No Results Found | Ekora Wholesale",
      robots: { index: false, follow: true },
      alternates: { canonical: `https://ekorabazaar.in/wholesale/${slug}` },
    };
  }

  const baseMeta = generateCategoryMetadata(
    categoryObj.label,
    slug,
    categoryObj.seoTitle,
    categoryObj.seoDescription
  );
  return {
    ...baseMeta,
    ...(safePage > 1 && baseMeta.title ? { title: `${String(baseMeta.title)} (Page ${safePage})` } : {}),
    alternates: { canonical: canonicalUrl },
  };
}

export async function generateStaticParams() {
  return getAllWholesaleDefinitions().map((cat) => ({
    category: cat.slug,
  }));
}

export default async function WholesaleCategoryPage({ params, searchParams }: Props) {
  const { category: slug } = await params;
  const resolvedSearch = searchParams ? await searchParams : {};
  const pageNum = Math.max(1, parseInt(String(resolvedSearch?.page || "1"), 10) || 1);

  const categoryObj = slugToCategoryLabel(slug);

  if (!categoryObj) {
    notFound();
  }

  const { items: products, total: totalProductsCount, page: currentPage, totalPages } =
    await getCachedWholesaleProductsBySlug(slug, pageNum);
  const relatedArticles = getPostsByCategory(
    categoryObj.includeCategories?.[0] || categoryObj.label
  ).slice(0, 3);

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "name": categoryObj.h1 || `Wholesale ${categoryObj.label}`,
    "description": categoryObj.seoDescription || `B2B Marketplace for wholesale ${categoryObj.label} in India.`,
    "url": `https://ekorabazaar.in/wholesale/${slug}`,
    "mainEntity": {
      "@type": "ItemList",
      "numberOfItems": totalProductsCount,
      "itemListElement": products.map((p, idx) => {
        const img = p.imageUrl || "https://ekorabazaar.in/og-image.jpg";
        const absImg = img.startsWith("http") ? img : `https://ekorabazaar.in${img}`;
        const priceInr = p.isQuoteOnly ? 0 : normalizeProductBasePriceToINR(p);
        return {
          "@type": "ListItem",
          "position": idx + 1,
          "item": {
            "@type": "Product",
            "url": `https://ekorabazaar.in/products/${p.id}`,
            "name": p.title,
            "image": absImg,
            ...(priceInr > 0
              ? {
                  "offers": {
                    "@type": "Offer",
                    "priceCurrency": "INR",
                    "price": priceInr,
                    "availability": "https://schema.org/InStock",
                  },
                }
              : {}),
          },
        };
      }),
    },
  };

  const breadcrumbSchema = generateBreadcrumbSchema([
    { name: "Home", url: "https://ekorabazaar.in" },
    { name: "Shop", url: "https://ekorabazaar.in/shop" },
    { name: categoryObj.label, url: `https://ekorabazaar.in/wholesale/${slug}` },
  ]);

  const categoryFaqs = getWholesaleCategoryFaqs(categoryObj.label);
  const faqSchema = generateFaqSchema(categoryFaqs);
  const shopFilterUrl = categoryObj.includeCategories?.[0]
    ? `/shop?category=${encodeURIComponent(categoryObj.includeCategories[0])}`
    : `/shop?category=${encodeURIComponent(categoryObj.label)}`;

  return (
    <main className="min-h-screen bg-brand-bg flex flex-col">
      <BuyerNavbar />

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serialize([structuredData, breadcrumbSchema, faqSchema], { isJSON: true }) }} />

      <div className="pt-3 md:pt-5 pb-12 px-4 md:px-8 max-w-7xl mx-auto w-full flex-1">

        {/* Compact Breadcrumb Navigation */}
        <nav aria-label="Breadcrumb" className="mb-1.5 text-[11px] sm:text-xs text-brand-charcoal/55">
          <ol className="flex items-center gap-1.5 flex-wrap">
            <li><Link href="/" className="hover:text-brand-orange transition-colors">Home</Link></li>
            <li aria-hidden="true">&rsaquo;</li>
            <li><Link href="/shop" className="hover:text-brand-orange transition-colors">Shop</Link></li>
            <li aria-hidden="true">&rsaquo;</li>
            <li className="text-brand-charcoal font-medium">{categoryObj.label}</li>
          </ol>
        </nav>

        {/* Compact Single-Line Category Header — Products Immediately Above the Fold */}
        <div className="mb-4 md:mb-5 pb-2.5 border-b border-brand-linen flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1.5">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold font-serif text-brand-charcoal tracking-tight leading-tight">
              {categoryObj.h1 || categoryObj.label}
            </h1>
            <span className="text-xs sm:text-sm font-medium text-stone-500 whitespace-nowrap">
              {totalProductsCount.toLocaleString()} {totalProductsCount === 1 ? "product" : "products"}
              {totalPages > 1 ? ` · Page ${currentPage} of ${totalPages}` : ""}
            </span>
          </div>
          <Link
            href={shopFilterUrl}
            className="text-xs sm:text-sm font-semibold text-brand-orange hover:underline whitespace-nowrap shrink-0"
          >
            View All &rarr;
          </Link>
        </div>

        {/* Products Grid — Immediately Visible */}
        {products.length > 0 ? (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 md:gap-6">
              {products.map((product, index) => (
                <ProductCard key={product.id} product={product} index={index} priority={index < 4} />
              ))}
            </div>
            {totalPages > 1 && (
              <nav aria-label="Category pagination" className="mt-8 flex items-center justify-center gap-3">
                {currentPage > 1 && (
                  <Link
                    href={currentPage === 2 ? `/wholesale/${slug}` : `/wholesale/${slug}?page=${currentPage - 1}`}
                    rel="prev"
                    className="px-4 py-2 rounded-lg border border-stone-300 bg-white text-sm font-semibold text-brand-charcoal hover:border-brand-orange hover:text-brand-orange transition-colors"
                  >
                    &larr; Previous
                  </Link>
                )}
                <span className="text-xs sm:text-sm font-medium text-stone-600 px-2">
                  Page {currentPage} of {totalPages}
                </span>
                {currentPage < totalPages && (
                  <Link
                    href={`/wholesale/${slug}?page=${currentPage + 1}`}
                    rel="next"
                    className="px-4 py-2 rounded-lg border border-stone-300 bg-white text-sm font-semibold text-brand-charcoal hover:border-brand-orange hover:text-brand-orange transition-colors"
                  >
                    Next &rarr;
                  </Link>
                )}
              </nav>
            )}
          </>
        ) : (
          <NoResults />
        )}

        {/* Below-the-Fold Category Overview & Actions */}
        <div className="mt-12 bg-white p-6 md:p-8 rounded-2xl border border-brand-linen shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex-1">
            <h2 className="text-xl md:text-2xl font-bold font-serif text-brand-charcoal mb-2">
              About Wholesale {categoryObj.label}
            </h2>
            <p className="text-brand-charcoal/70 text-sm md:text-base max-w-2xl leading-relaxed">
              {categoryObj.heroIntro || (
                <>
                  Source premium <strong>{categoryObj.label}</strong> directly from verified Indian manufacturers and suppliers.
                  Buy in trial quantities or wholesale packs designed for businesses, creators, and brands on Ekora Bazaar.
                </>
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link href={shopFilterUrl} className="bg-brand-orange text-white px-4 md:px-5 py-2.5 rounded-xl text-sm font-semibold shadow-sm hover:bg-brand-terracotta transition-colors">
              Browse Full Catalog
            </Link>
            <Link href="/shop" className="bg-stone-100 text-brand-charcoal px-4 md:px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-stone-200 transition-colors">
              All Departments
            </Link>
          </div>
        </div>

        {/* Fragrance Priority Cross-Links */}
        {categoryObj.isFragranceRelated && (
          <div className="mt-6 bg-white p-4 rounded-2xl border border-brand-linen">
            <p className="text-[11px] font-mono uppercase tracking-wider text-brand-charcoal/60 mb-2.5">
              Explore Fragrance &amp; Oil Collections
            </p>
            <div className="flex flex-wrap gap-2">
              {FRAGRANCE_RELATED_CROSS_LINKS.map((item) => {
                const isCurrent = item.href.endsWith(`/${slug}`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      isCurrent
                        ? "bg-brand-charcoal text-white border-brand-charcoal"
                        : "bg-stone-50 text-brand-charcoal border-stone-200 hover:border-brand-orange hover:text-brand-orange"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Custom Formulation WhatsApp Banner for Perfume Bases & Ready-to-Use Blends */}
        {PERFUME_BASE_CATEGORY_SLUGS.has(slug) && (
          <div className="mt-6 bg-emerald-50/90 border border-emerald-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 block mb-1">
                Custom Formulation &amp; Private Label
              </span>
              <p className="text-sm text-emerald-950 m-0 leading-relaxed">
                Looking for a custom fragrance, private-label blend, or tailored base formulation? Explore our{" "}
                <Link href="/private-label" className="font-semibold underline text-emerald-900">
                  Private Label Program
                </Link>{" "}
                or message our formulation desk on WhatsApp.
              </p>
            </div>
            <a
              href={`https://wa.me/919041500605?text=${encodeURIComponent(
                `Hi Ekora! I need a custom formulation for ${categoryObj.label}. Please share MOQ, sample options, and pricing.`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 inline-flex items-center justify-center bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors no-underline"
            >
              Message on WhatsApp &rarr;
            </a>
          </div>
        )}

        {/* Direct Answer: Category Sourcing Quick Facts */}
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white p-5 rounded-2xl border border-brand-linen">
          <div className="p-3 bg-stone-50/70 rounded-xl border border-stone-200/50">
            <span className="text-[10px] font-mono uppercase text-brand-charcoal/50 block mb-0.5">Minimum Order</span>
            <strong className="text-xs sm:text-sm text-brand-charcoal font-semibold">From 1 Unit / Trial Pack</strong>
          </div>
          <div className="p-3 bg-stone-50/70 rounded-xl border border-stone-200/50">
            <span className="text-[10px] font-mono uppercase text-brand-charcoal/50 block mb-0.5">Shipping Rates</span>
            <strong className="text-xs sm:text-sm text-brand-charcoal font-semibold">₹90 Base Standard &bull; ₹200/kg Express</strong>
          </div>
          <div className="p-3 bg-stone-50/70 rounded-xl border border-stone-200/50">
            <span className="text-[10px] font-mono uppercase text-brand-charcoal/50 block mb-0.5">Tax Compliance</span>
            <strong className="text-xs sm:text-sm text-brand-charcoal font-semibold">GST Tax Invoice with ITC</strong>
          </div>
          <div className="p-3 bg-stone-50/70 rounded-xl border border-stone-200/50">
            <span className="text-[10px] font-mono uppercase text-brand-charcoal/50 block mb-0.5">Dispatch Speed</span>
            <strong className="text-xs sm:text-sm text-brand-charcoal font-semibold">24–48h Dispatch Across India</strong>
          </div>
        </div>
        <CategoryIntro categoryLabel={categoryObj.label} />

        {/* Related Guides & Articles Section */}
        {relatedArticles.length > 0 && (
          <div className="mt-16 bg-white p-8 md:p-10 rounded-3xl border border-brand-linen">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="text-2xl font-bold font-serif text-brand-charcoal">
                  Related Guides &amp; Maker Resources
                </h2>
                <p className="text-sm text-brand-charcoal/60 mt-1">
                  Tutorials, formulation tips, and sourcing advice for {categoryObj.label}.
                </p>
              </div>
              <Link href="/blog" className="text-brand-orange text-sm font-semibold hover:underline">
                View All Guides →
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {relatedArticles.map((post) => (
                <Link
                  key={post.slug}
                  href={`/blog/${post.slug}`}
                  className="group block p-5 rounded-2xl bg-stone-50 border border-brand-linen hover:border-brand-orange/40 hover:bg-white transition-all shadow-xs"
                >
                  <p className="text-xs font-mono text-brand-orange uppercase tracking-wider mb-2">
                    {post.frontmatter.tags[0] || categoryObj.label}
                  </p>
                  <h3 className="font-bold text-base text-brand-charcoal group-hover:text-brand-orange transition-colors line-clamp-2 mb-2">
                    {post.frontmatter.title}
                  </h3>
                  <p className="text-xs text-brand-charcoal/65 line-clamp-2 leading-relaxed">
                    {post.frontmatter.description}
                  </p>
                </Link>
              ))}
            </div>
            <div className="mt-6 pt-6 border-t border-brand-linen flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
              <span className="text-brand-charcoal/70">Need detailed specification guidelines?</span>
              {getGuideContentBySlug(slug) ? (
                <Link
                  href={`/guides/${slug}`}
                  className="text-brand-orange font-semibold hover:underline"
                >
                  Read B2B Sourcing Guide for {categoryObj.label} →
                </Link>
              ) : (
                <Link
                  href="/guides"
                  className="text-brand-orange font-semibold hover:underline"
                >
                  Explore B2B Sourcing Guides →
                </Link>
              )}
            </div>
          </div>
        )}

        {/* Category AEO FAQ Section */}
        <div className="mt-16 bg-white p-8 rounded-3xl border border-brand-linen">
          <div className="mb-6">
            <span className="text-xs font-mono uppercase tracking-wider text-brand-orange block mb-1">
              Buyer Questions &amp; Technical Specs
            </span>
            <h2 className="text-2xl font-bold font-serif text-brand-charcoal">
              Frequently Asked Questions About Wholesale {categoryObj.label}
            </h2>
          </div>
          <div className="space-y-6">
            {categoryFaqs.map((faq, idx) => (
              <div key={idx} className="border-b border-stone-100 pb-5 last:border-b-0 last:pb-0">
                <h3 className="font-bold text-brand-charcoal text-base md:text-lg mb-2">
                  {faq.question}
                </h3>
                <p className="text-brand-charcoal/70 text-sm md:text-base leading-relaxed">
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </div>

      </div>

      <BuyerFooter />
    </main>
  );
}
