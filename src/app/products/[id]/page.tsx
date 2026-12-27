import prisma from "@/lib/db";
import { ProductStatus } from "@prisma/client";
import { cache } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import BuyerNavbar from "@/components/BuyerNavbar";
import BuyerFooter from "@/components/BuyerFooter";
import PricingWidget from "@/components/PricingWidget";
import { Metadata } from "next";
import ProductGallery from "@/components/ProductGallery";
import Link from "next/link";
import serialize from "serialize-javascript";
import { MessageCircle, FileText, ChevronDown, Star } from "lucide-react";
import { TrackViewItem } from "@/components/GA4Tracker";
import { generateProductMetadata, generateProductSchema, generateProductGroupSchema, generateBreadcrumbSchema, generateFaqSchema } from "@/lib/seo";
import { isNonPublicDevSeller } from "@/lib/storefront-visibility";
import { getCategoryFaqs } from "@/lib/faqs";
import { getDepartmentForCategory } from "@/lib/taxonomy";
import { resolveCategoryBreadcrumbSlug, isPerfumeBaseCategoryName } from "@/lib/fragrance-collections";
import { resolveAvailabilityMeta } from "@/lib/availability";
import { getProductApplicationSubtext } from "@/lib/catalog-subtext";
import ProductKeySpecs from "@/components/ProductKeySpecs";
import ResellerCrossSellPanel from "@/components/ResellerCrossSellPanel";
import { resolveResellerCrossSellKits } from "@/lib/cross-sell";
import { CATEGORY_COMPANIONS } from "@/lib/recommendations/impulse-engine";
import { isHeldOrRestrictedAuditItem } from "@/lib/catalogue-audit";
import ProductFaqSection from "@/components/ProductFaqSection";
import ProductReviewsSection from "@/components/ProductReviewsSection";
import ProductCard, { type ProductCardItem } from "@/components/ProductCard";
import { getPublicProductReviews } from "@/lib/reviews-server";
import { findCatalogJsonProductById, getCatalogJsonProducts } from "@/lib/catalog-json";
import { isProductDeleted, getDeletedProductIds } from "@/lib/deleted-products";
import { normalizeCategoryName } from "@/lib/categories";
import { getPostsByCategory } from "@/lib/blog";
import { isDeprecatedProductId, getCanonicalProductId } from "@/lib/product-redirects";
import { normalizeProductBasePriceToINR, normalizeProductMrpToINR } from "@/lib/pricing";
import { extractPackagingUnitFromProduct, resolveProductVariantsAndUnit, type ProductVariantNormalized } from "@/lib/variants";
import { normalizeProductTitle } from "@/lib/product-title";
import { resolveCleanProductDescription } from "@/lib/product-description";
import { getPersistedProductSeoMeta } from "@/lib/product-seo-metadata";

// On-demand revalidation via revalidatePath on product updates, approvals, price changes & stock mutations
export const revalidate = 1800;

export interface ProductDetailView {
  rawProduct: any;
  id: string;
  name: string;
  displayAlias?: string | null;
  availabilityStatus?: string | null;
  availabilityReason?: string | null;
  image: string;
  images?: string[];
  category: string;
  department: string;
  tags: string[];
  price: number;
  mrp?: number | null;
  moq: number;
  tiers: any[];
  variants?: ProductVariantNormalized[];
  packagingUnit?: string | null;
  colors?: any[];
  description: string;
  supplierName: string;
  sellerId: string | null;
  inStock: boolean;
  isQuoteOnly?: boolean;
  fragranceNotes: any;
  usageLevels: any;
  weightKg?: number | null;
  isGlass?: boolean;
}

type Props = {
  params: Promise<{ id: string }>;
};

const getProductData = cache(async (id: string): Promise<ProductDetailView | null> => {
  // 1. Try DB first
  let dbProductFound = false;
  try {
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        seller: { select: { id: true, brandName: true, accountStatus: true } },
        categoryRef: { select: { name: true } },
      }
    });

    if (product) {
      dbProductFound = true;
      const isPublishedAndActive =
        product.status === ProductStatus.PUBLISHED &&
        (product as any).isActive !== false &&
        (product.sellerId === null || product.seller?.accountStatus === 'ACTIVE');

      if (!isPublishedAndActive) {
        return null;
      }

      const effectivePrice = normalizeProductBasePriceToINR(product);
      const mrpINR = normalizeProductMrpToINR(product);
      const catalogItem = findCatalogJsonProductById(id) as any;
      const dbImages = Array.isArray((product as any).images) ? ((product as any).images as string[]).filter(Boolean) : [];
      const isAdminManaged = Boolean((product as any).adminManaged);

      const imageUrl = isAdminManaged
        ? (product.imageUrl || dbImages[0] || "/og-image.jpg")
        : (product.imageUrl && product.imageUrl !== '/og-image.jpg' && !product.imageUrl.includes('placeholder')
            ? product.imageUrl
            : (catalogItem?.image && catalogItem.image.startsWith('/images/products/')
                ? catalogItem.image
                : (product.imageUrl || "/og-image.jpg")));

      const category =
        (product as any).categoryRef?.name ||
        normalizeCategoryName(product.category) ||
        catalogItem?.category ||
        "General Silicone Moulds";
      const department = getDepartmentForCategory(category) || catalogItem?.department || "Precision Studio Moulds";

      // Authoritative resolution across all 5 sources:
      // - DB Product.price & DB wholesaleTiers always govern the default base offer
      // - Real multi-size / pack variants from catalogItem or DB object are preserved cleanly
      // - Linked variant product IDs (e.g. SELLER / SCRAPER consolidated groups) read live DB price/stock
      const availMeta = resolveAvailabilityMeta({
        id: product.id,
        category,
        stock: product.stock,
        inStock: product.stock > 0 && effectivePrice > 0,
        supplierAvailable: (product as any).supplierAvailable,
        price: effectivePrice,
        isQuoteOnly: product.price <= 0 || (product.customerPrice !== null && product.customerPrice <= 0) || effectivePrice <= 0,
      });
      const isQuoteOnly = availMeta.status === "QUOTE_ONLY" || effectivePrice <= 0;

      const variantDbMap = new Map<string, Record<string, unknown>>();
      const rawJsonVariantIds = Array.isArray(catalogItem?.variants)
        ? Array.from(
            new Set(
              (catalogItem.variants as Array<Record<string, unknown>>)
                .map((v) => (v?.id ? String(v.id) : null))
                .filter((vid): vid is string => Boolean(vid && vid !== product.id))
            )
          )
        : [];
      if (rawJsonVariantIds.length > 0) {
        const linkedVariantRows = await prisma.product.findMany({
          where: { id: { in: rawJsonVariantIds } },
          select: {
            id: true,
            price: true,
            customerPrice: true,
            source: true,
            stock: true,
            moq: true,
            weightKg: true,
            status: true,
            isActive: true,
            wholesaleTiers: true,
          },
        }).catch(() => []);
        for (const vr of linkedVariantRows) {
          variantDbMap.set(String(vr.id), vr as unknown as Record<string, unknown>);
        }
      }

      const {
        tiers: resolvedTiers,
        variants: resolvedVariants,
        packagingUnit,
      } = resolveProductVariantsAndUnit({
        product: product as unknown as Record<string, unknown>,
        catalogItem: catalogItem as unknown as Record<string, unknown> | null,
        variantDbMap,
      });

      const tiers = isQuoteOnly ? [] : resolvedTiers;
      const variants = resolvedVariants;

      const colors = Array.isArray(catalogItem?.colors) && catalogItem.colors.length > 0
        ? catalogItem.colors
        : [];

      const galleryImages: string[] = dbImages.length > 0
        ? Array.from(new Set([imageUrl, ...dbImages].filter(Boolean)))
        : (!isAdminManaged && Array.isArray(catalogItem?.images) && catalogItem.images.length > 0
            ? catalogItem.images
            : [imageUrl]);

      const normalizedDbTitle = normalizeProductTitle(product.title);
      const dbTags = Array.isArray((product as any).tags)
        ? ((product as any).tags as string[]).filter(Boolean)
        : [];
      const resolvedTags =
        dbTags.length > 0
          ? dbTags
          : (Array.isArray(catalogItem?.tags) ? catalogItem.tags : []);

      const resolvedFragranceNotes = (product as any).fragranceNotes || (catalogItem as any)?.fragranceNotes || null;
      const resolvedUsageLevels = (product as any).usageLevels || (catalogItem as any)?.usageLevels || null;

      return {
        rawProduct: {
          ...product,
          title: normalizedDbTitle,
          tags: resolvedTags,
          ...(resolvedFragranceNotes ? { fragranceNotes: resolvedFragranceNotes } : {}),
          ...(resolvedUsageLevels ? { usageLevels: resolvedUsageLevels } : {}),
        },
        id: product.id,
        name: normalizedDbTitle,
        displayAlias: (product as any).displayAlias ?? catalogItem?.displayAlias ?? null,
        availabilityStatus: availMeta.status,
        availabilityReason: availMeta.reason,
        image: imageUrl,
        images: galleryImages,
        category,
        department,
        tags: resolvedTags,
        price: effectivePrice,
        mrp: mrpINR,
        moq: product.moq || 1,
        tiers,
        variants,
        packagingUnit,
        colors,
        description: resolveCleanProductDescription({
          title: normalizedDbTitle,
          category,
          department,
          description: product.description || catalogItem?.description || "",
        }),
        supplierName: product.seller?.brandName || "Verified Ekora Supplier",
        sellerId: product.sellerId,
        inStock: product.stock > 0 && !isQuoteOnly && effectivePrice > 0,
        isQuoteOnly,
        fragranceNotes: resolvedFragranceNotes,
        usageLevels: resolvedUsageLevels,
        weightKg: typeof (product as any).weightKg === "number" ? (product as any).weightKg : null,
        isGlass: (catalogItem as any)?.isGlass === true,
      };
    }
  } catch (err) {
    // Database query fallback
  }

  if (dbProductFound) {
    return null;
  }

  if (await isProductDeleted(id)) {
    return null;
  }

  // 2. Fallback to active catalog
  const item = findCatalogJsonProductById(id) as any;
  if (item) {
    const priceVal = typeof item.price === "number" ? item.price : parseFloat(item.price || "0");
    const isQuoteOnly = item.isQuoteOnly === true || isNaN(priceVal) || priceVal <= 0 || item.inStock === false;
    const category = item.category || "General Silicone Moulds";
    const department = item.department || getDepartmentForCategory(category) || "Precision Studio Moulds";
    const {
      tiers: resolvedCatalogTiers,
      variants: resolvedCatalogVariants,
      packagingUnit: catalogPackagingUnit,
    } = resolveProductVariantsAndUnit({
      product: null,
      catalogItem: item as unknown as Record<string, unknown>,
    });
    const tiers = isQuoteOnly ? [] : resolvedCatalogTiers;

    const normalizedCatalogName = normalizeProductTitle(item.name || "Untitled Product");

    const fakePrismaProduct: any = {
      id: String(item.id),
      title: normalizedCatalogName,
      category,
      source: "CATALOG",
      price: Math.round(priceVal * 100),
      customerPrice: Math.round(priceVal * 100),
      imageUrl: item.image || "/og-image.jpg",
      description: resolveCleanProductDescription({
        title: normalizedCatalogName,
        category,
        department,
        description: item.description || "",
      }),
      stock: isQuoteOnly ? 0 : 500,
      status: ProductStatus.PUBLISHED,
      moq: item.moq || 1,
      wholesaleTiers: tiers,
      seller: { brandName: "Ekora Official Supplier", accountStatus: "ACTIVE" }
    };

    const galleryImages: string[] = Array.isArray((item as any).images) && (item as any).images.length > 0
      ? (item as any).images
      : [item.image || "/og-image.jpg"];

    return {
      rawProduct: fakePrismaProduct,
      id: String(item.id),
      name: normalizedCatalogName,
      image: item.image || "/og-image.jpg",
      images: galleryImages,
      category,
      department,
      tags: Array.isArray(item.tags) ? item.tags : [],
      price: priceVal,
      moq: item.moq || 1,
      tiers,
      variants: resolvedCatalogVariants,
      packagingUnit: catalogPackagingUnit,
      colors: Array.isArray((item as any).colors) ? (item as any).colors : [],
      description: resolveCleanProductDescription({
        title: normalizedCatalogName,
        category,
        department,
        description: item.description || "",
      }),
      supplierName: "Ekora Official Supplier",
      sellerId: "EKO-OFFICIAL-01",
      inStock: item.inStock !== false && !isQuoteOnly,
      isQuoteOnly,
      fragranceNotes: (item as any).fragranceNotes || null,
      usageLevels: (item as any).usageLevels || null,
      weightKg: typeof (item as any).weightKg === "number" ? (item as any).weightKg : null,
      isGlass: (item as any).isGlass === true,
    };
  }

  return null;
});

// Generate SEO Metadata dynamically
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const canonicalId = getCanonicalProductId(id);
  const productData = await getProductData(canonicalId);

  if (!productData) {
    return {
      title: "Product Not Found",
      robots: { index: false, follow: false },
    };
  }

  return generateProductMetadata(productData.rawProduct);
}

export default async function ProductDetailsPage({ params }: Props) {
  const { id } = await params;
  if (id.startsWith("class-")) {
    permanentRedirect("/classes#courses");
  }
  if (id.startsWith("kit-")) {
    permanentRedirect("/classes#supply-kits");
  }
  if (id.startsWith("sample-pack-")) {
    permanentRedirect("/samples");
  }
  if (isDeprecatedProductId(id)) {
    permanentRedirect(`/products/${getCanonicalProductId(id)}`);
  }
  const canonicalId = getCanonicalProductId(id);
  const [productData, initialReviewData] = await Promise.all([
    getProductData(canonicalId),
    getPublicProductReviews(canonicalId),
  ]);

  if (!productData) {
    notFound();
  }

  const reviewData =
    productData.id === canonicalId
      ? initialReviewData
      : await getPublicProductReviews(productData.id);

  const displayProduct = {
    id: productData.id,
    name: productData.name,
    image: productData.image,
    images: productData.images,
    category: productData.category,
    department: productData.department,
    tags: productData.tags,
    price: productData.price,
    tiers: productData.tiers,
    variants: productData.variants,
    packagingUnit: productData.packagingUnit,
    colors: productData.colors,
    description: productData.description,
    fragranceNotes: productData.fragranceNotes,
    usageLevels: productData.usageLevels,
    isQuoteOnly: productData.isQuoteOnly,
    inStock: productData.inStock,
    weightKg: productData.weightKg ?? null,
    isGlass: productData.isGlass === true,
  };

  // Pre-populated JSON-LD Schema
  const jsonLd = generateProductSchema(productData.rawProduct, productData.supplierName, reviewData);
  const productGroupSchema = generateProductGroupSchema(productData.rawProduct, displayProduct.variants || [], productData.supplierName);

  const categorySlug = resolveCategoryBreadcrumbSlug(displayProduct.category);
  const breadcrumbItems = [
    { name: "Home", url: "https://ekorabazaar.in" },
    { name: "Shop", url: "https://ekorabazaar.in/shop" },
  ];
  if (displayProduct.category && categorySlug) {
    breadcrumbItems.push({
      name: displayProduct.category,
      url: `https://ekorabazaar.in/wholesale/${categorySlug}`
    });
  }
  breadcrumbItems.push({
    name: displayProduct.name,
    url: `https://ekorabazaar.in/products/${productData.id}`
  });
  const breadcrumbSchema = generateBreadcrumbSchema(breadcrumbItems);

  const productFaqs = getCategoryFaqs(displayProduct.name, displayProduct.category);
  const faqSchema = generateFaqSchema(productFaqs);

  const relatedGuides = getPostsByCategory(displayProduct.category).slice(0, 3);

  const normalizedCat = normalizeCategoryName(displayProduct.category).toLowerCase();
  const [deletedIds, unpublishedDbIds] = await Promise.all([
    getDeletedProductIds(),
    (async () => {
      try {
        const unpubRows = await prisma.product.findMany({
          where: {
            OR: [
              { status: { not: ProductStatus.PUBLISHED } },
              { isActive: false },
              { seller: { accountStatus: { not: "ACTIVE" } } },
            ],
          },
          select: { id: true },
        });
        return new Set(unpubRows.map((r) => String(r.id)));
      } catch {
        return new Set<string>();
      }
    })(),
  ]);

  const seenRelatedTitles = new Set<string>([displayProduct.name.toLowerCase()]);
  const allCatalogPool = getCatalogJsonProducts() as any[];
  const categoryPool = allCatalogPool.filter((item) => {
    const pid = String(item?.id || "");
    if (!pid || pid === displayProduct.id || isDeprecatedProductId(pid) || isHeldOrRestrictedAuditItem(pid) || deletedIds.has(pid) || unpublishedDbIds.has(pid)) return false;
    const rawPrice = typeof item.price === "number" ? item.price : parseFloat(item.price || "0");
    if (item.isQuoteOnly === true || item.inStock === false || isNaN(rawPrice) || rawPrice <= 0) return false;
    if (normalizeCategoryName(item.category).toLowerCase() !== normalizedCat) return false;
    const titleKey = normalizeProductTitle(item.name || item.title).toLowerCase();
    if (seenRelatedTitles.has(titleKey)) return false;
    seenRelatedTitles.add(titleKey);
    return true;
  });

  // Attribute/domain-driven complementary ingredients & supplies (cross-category pairing via CATEGORY_COMPANIONS)
  const companionScores = CATEGORY_COMPANIONS[displayProduct.category] || CATEGORY_COMPANIONS[normalizeCategoryName(displayProduct.category)] || {};
  const companionTargets = Object.entries(companionScores)
    .sort((a, b) => b[1] - a[1])
    .map(([cat]) => cat.toLowerCase());
  const complementaryProducts: ProductCardItem[] = [];
  if (companionTargets.length > 0) {
    const pickedIds = new Set<string>([displayProduct.id]);
    for (const targetCatLower of companionTargets) {
      if (complementaryProducts.length >= 4) break;
      const hit = allCatalogPool.find((item) => {
        const pid = String(item?.id || "");
        if (!pid || pickedIds.has(pid) || isDeprecatedProductId(pid) || isHeldOrRestrictedAuditItem(pid) || deletedIds.has(pid) || unpublishedDbIds.has(pid)) return false;
        const rawPrice = typeof item.price === "number" ? item.price : parseFloat(item.price || "0");
        if (item.isQuoteOnly === true || item.inStock === false || isNaN(rawPrice) || rawPrice <= 0) return false;
        const img = String(item.image || item.imageUrl || "");
        if (!img || img.endsWith("/og-image.jpg")) return false;
        const pCat = normalizeCategoryName(item.category).toLowerCase();
        if (pCat !== targetCatLower) return false;
        const tKey = normalizeProductTitle(item.name || item.title).toLowerCase();
        if (seenRelatedTitles.has(tKey)) return false;
        return true;
      });
      if (hit) {
        pickedIds.add(String(hit.id));
        seenRelatedTitles.add(normalizeProductTitle(hit.name || hit.title).toLowerCase());
        const rawPrice = typeof hit.price === "number" ? hit.price : parseFloat(hit.price || "0");
        complementaryProducts.push({
          id: String(hit.id),
          title: normalizeProductTitle(hit.name || hit.title),
          category: hit.category || displayProduct.category,
          price: Math.round(rawPrice * 100),
          source: "CATALOG",
          imageUrl: hit.image || hit.imageUrl || "/og-image.jpg",
          wholesaleTiers: [],
          variants: hit.variants || [],
          packagingUnit: hit.packagingUnit ?? extractPackagingUnitFromProduct(null, hit, Array.isArray(hit.variants) ? hit.variants : []),
          moq: hit.moq,
          isQuoteOnly: false,
          inStock: true,
        });
      }
    }
  }

  const relatedProducts: ProductCardItem[] = [];
  if (categoryPool.length > 0) {
    let startIdx = categoryPool.findIndex((item) => String(item.id) > displayProduct.id);
    if (startIdx === -1) startIdx = 0;
    const count = Math.min(4, categoryPool.length);
    for (let i = 0; i < count; i++) {
      const p = categoryPool[(startIdx + i) % categoryPool.length];
      const rawPrice = typeof p.price === "number" ? p.price : parseFloat(p.price || "0");
      const validTiers = (Array.isArray(p.tiers) ? p.tiers : [])
        .filter((t: any) => t && Number(t.price) > 0)
        .map((t: any) => ({ ...t, price: Math.round(Number(t.price) * 100) }));
      relatedProducts.push({
        id: String(p.id),
        title: normalizeProductTitle(p.name || p.title),
        category: p.category || displayProduct.category,
        price: Math.round(rawPrice * 100),
        source: "CATALOG",
        imageUrl: p.image || p.imageUrl || "/og-image.jpg",
        wholesaleTiers: validTiers,
        variants: p.variants || [],
        packagingUnit: extractPackagingUnitFromProduct(null, p, Array.isArray(p.variants) ? p.variants : []),
        isQuoteOnly: false,
      });
    }
  }

  const bulkWhatsappUrl = `https://wa.me/919041500605?text=${encodeURIComponent(
    `Hi Ekora! I need 100+ units of ${displayProduct.name} (ID: ${displayProduct.id}) for studio production. Please share a custom quote and dispatch lead time.`
  )}`;
  const customFormulationWhatsappUrl = `https://wa.me/919041500605?text=${encodeURIComponent(
    `Hi Ekora! I'm interested in a custom formulation for ${displayProduct.name} (ID: ${displayProduct.id}). Please share MOQ, turnaround time, and pricing.`
  )}`;
  const showCustomFormulationCta = isPerfumeBaseCategoryName(displayProduct.category);

  const isFragranceOrOil =
    displayProduct.category.toLowerCase().includes("fragrance") ||
    displayProduct.category.toLowerCase().includes("essential") ||
    displayProduct.category.toLowerCase().includes("oil") ||
    isPerfumeBaseCategoryName(displayProduct.category);

  const structuredSchemas = [jsonLd, ...(productGroupSchema ? [productGroupSchema] : []), breadcrumbSchema, faqSchema];

  const persistedSeo = getPersistedProductSeoMeta(canonicalId);

  return (
    <main className="min-h-screen bg-brand-bg flex flex-col">
      <BuyerNavbar />
      <TrackViewItem item={displayProduct} />

      {/* Inject JSON-LD Schemas */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serialize(structuredSchemas, { isJSON: true }) }}
      />

      {/* Main PDP Layout:
          Mobile: Single-column conversion flow where the entire buy box sits directly beneath the gallery & title.
          Laptop (md:): Two-column atelier layout preserved with sticky gallery on left and formulation details on right.
      */}
      <div className="pt-3 sm:pt-4 md:pt-6 pb-20 md:pb-16 px-4 md:px-8 max-w-7xl mx-auto w-full flex-1 flex flex-col md:flex-row gap-6 md:gap-8 lg:gap-14">

        {/* LEFT COLUMN: Product Image Gallery (Swipeable 4:5 on mobile, Sticky architectural framing on laptop) */}
        <div className="w-full md:w-1/2">
          <ProductGallery
            mainImage={displayProduct.image}
            images={displayProduct.images}
            productName={displayProduct.name}
            category={displayProduct.category}
            primaryAlt={persistedSeo?.imageAlt}
          />
          <p className="mt-2.5 text-[12px] leading-snug text-stone-500 font-sans">
            * Images are for illustration purposes only. Actual product size may vary.
          </p>
        </div>

        {/* RIGHT COLUMN: Conversion Buy Flow, Key Specs & Technical Accordions */}
        <div className="w-full md:w-1/2 px-0 md:px-0 flex flex-col">

          {/* Breadcrumbs (Subtle on desktop, minimal on mobile) */}
          <nav aria-label="Breadcrumb" className="hidden sm:flex items-center text-[10px] uppercase tracking-[0.18em] text-stone-400 font-sans mb-3 flex-wrap gap-1.5">
            <Link href="/" className="hover:text-stone-900 transition-colors">Home</Link>
            <span>/</span>
            <Link href="/shop" className="hover:text-stone-900 transition-colors">Shop</Link>
            {displayProduct.department && (
              <>
                <span>/</span>
                <Link href={`/shop?department=${encodeURIComponent(displayProduct.department)}`} className="hover:text-stone-900 transition-colors">{displayProduct.department}</Link>
              </>
            )}
            <span>/</span>
            {categorySlug ? (
              <Link href={`/wholesale/${categorySlug}`} className="text-stone-700 hover:text-stone-900 transition-colors">
                {displayProduct.category}
              </Link>
            ) : (
              <span className="text-stone-700">{displayProduct.category}</span>
            )}
          </nav>

          {/* 3. Title Block: Name & One-line craft application subtext */}
          <div className="mb-2">
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span className="text-[10px] uppercase tracking-[0.2em] text-[#8C734B] font-sans font-semibold">
                {displayProduct.category}
              </span>
              {(() => {
                const avail = resolveAvailabilityMeta({
                  id: displayProduct.id,
                  category: displayProduct.category,
                  inStock: displayProduct.inStock,
                  isQuoteOnly: displayProduct.isQuoteOnly,
                  price: displayProduct.price,
                });
                if (avail.status === "IN_STOCK") return null;
                return (
                  <span className={`inline-flex items-center gap-1 text-[10px] font-sans font-bold border px-2.5 py-0.5 uppercase tracking-wider shadow-xs ${avail.badgeClass}`}>
                    {avail.label}
                  </span>
                );
              })()}
              <span className="inline-flex items-center gap-1 text-[10px] font-sans font-semibold bg-amber-50 text-amber-900 border border-amber-200 px-2 py-0.5 rounded-xs">
                Direct B2B Supply
              </span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl md:text-4xl text-stone-900 tracking-tight font-normal leading-tight mb-1.5">
              {displayProduct.name}
            </h1>
            {(displayProduct as any).displayAlias && (
              <p className="text-sm font-sans text-stone-500 mb-1.5">
                [{(displayProduct as any).displayAlias}]
              </p>
            )}
            <p className="text-xs text-stone-600 font-sans leading-relaxed">
              {getProductApplicationSubtext(displayProduct.category, displayProduct.department)}
            </p>
            <div className="mt-2.5 flex items-center gap-3 flex-wrap">
              {reviewData.stats.totalReviews > 0 ? (
                <a
                  href="#reviews-section"
                  className="inline-flex items-center gap-1.5 text-xs font-sans font-semibold text-stone-800 hover:text-brand-orange transition-colors"
                >
                  <span className="inline-flex items-center gap-0.5 text-amber-500">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                    <span className="text-stone-900 font-bold">{reviewData.stats.averageRating.toFixed(1)}</span>
                  </span>
                  <span className="text-stone-500">
                    ({reviewData.stats.totalReviews}{" "}
                    {reviewData.stats.totalReviews === 1 ? "review" : "reviews"})
                  </span>
                </a>
              ) : (
                <a
                  href="#reviews-section"
                  className="inline-flex items-center gap-1 text-xs font-sans font-medium text-stone-500 hover:text-brand-orange transition-colors"
                >
                  <Star className="w-3.5 h-3.5 text-stone-400" />
                  <span>Be the first to review</span>
                </a>
              )}
            </div>
            {productData.sellerId &&
              !isNonPublicDevSeller({
                sellerId: productData.sellerId,
                brandName: productData.supplierName,
              }) && (
                <p className="text-xs text-stone-500 mt-1">
                  Supplied by{" "}
                  <Link
                    href={`/store/${productData.sellerId}`}
                    className="font-semibold text-stone-700 hover:text-brand-orange underline underline-offset-2 transition-colors"
                  >
                    {productData.supplierName}
                  </Link>
                </p>
              )}
          </div>

          {/* 4, 5, 6, 7 & 8: THE BUY BOX (Size chips with price, stepper, live discount, pincode check & CTAs) */}
          <PricingWidget
            productId={displayProduct.id}
            productName={displayProduct.name}
            sellerId={productData.sellerId}
            basePrice={displayProduct.price}
            mrp={productData.mrp}
            tiers={displayProduct.tiers}
            variants={displayProduct.variants}
            packagingUnit={displayProduct.packagingUnit}
            colors={displayProduct.colors}
            moq={productData.moq}
            category={displayProduct.category}
            isQuoteOnly={displayProduct.isQuoteOnly}
            inStock={displayProduct.inStock}
            weightKg={displayProduct.weightKg}
            isGlass={displayProduct.isGlass}
            reviewStats={reviewData.stats}
          />

          {/* 9. Key Specs Table (Replaces long poetic description; 5 structured rows) */}
          {showCustomFormulationCta && (
            <div className="mt-5 p-4 bg-emerald-50/90 border border-emerald-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-[10px] uppercase tracking-[0.18em] text-emerald-800 font-sans font-bold block mb-0.5">
                  Custom Formulation Available
                </span>
                <p className="text-xs text-emerald-950 font-sans m-0 leading-relaxed">
                  Want a custom scent, signature blend, or private-label base? Message our studio team on WhatsApp.
                </p>
              </div>
              <a
                href={customFormulationWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto shrink-0 bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2.5 rounded-lg text-xs uppercase tracking-wider font-bold flex items-center justify-center gap-2 transition-colors min-h-[40px] no-underline"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp Us</span>
              </a>
            </div>
          )}

          <div className="mt-6">
            <ProductKeySpecs product={displayProduct} />
          </div>

          {/* 10. Technical Accordions (Description, Documents, FAQs, and Returns) */}
          <div className="mt-6 border-t border-stone-200 divide-y divide-stone-200">
            {/* Description Accordion (open by default so crawlable content is visible) */}
            <details open className="group py-4">
              <summary className="font-sans text-xs uppercase tracking-[0.18em] text-stone-900 font-semibold cursor-pointer flex justify-between items-center select-none">
                <span>Product Description &amp; Formulation Overview</span>
                <ChevronDown className="w-4 h-4 text-stone-500 group-open:rotate-180 transition-transform duration-200" />
              </summary>
              <div className="pt-3 text-xs text-stone-600 font-light leading-relaxed space-y-2.5 font-sans">
                {displayProduct.description.split('\n').filter(Boolean).map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
            </details>

            {/* Technical Documents Accordion (Labeled 'View COA (PDF)' rather than raw filenames) */}
            <details className="group py-4">
              <summary className="font-sans text-xs uppercase tracking-[0.18em] text-stone-900 font-semibold cursor-pointer flex justify-between items-center select-none">
                <span>Batch Documents (COA, TDS, MSDS, IFRA)</span>
                <ChevronDown className="w-4 h-4 text-stone-500 group-open:rotate-180 transition-transform duration-200" />
              </summary>
              <div className="pt-3 space-y-2">
                <p className="text-xs text-stone-500 font-sans mb-3">
                  Certified batch documentation (COA, TDS, MSDS &amp; IFRA where applicable) is shared on request from verified supplier batches to ensure accuracy for your exact lot:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-sans">
                  {[
                    { label: "Request COA", sub: "Batch Assay", color: "text-amber-700", doc: "COA" },
                    { label: "Request TDS", sub: "Technical Data", color: "text-blue-700", doc: "TDS" },
                    { label: "Request MSDS", sub: "Safety Sheet", color: "text-stone-700", doc: "MSDS" },
                    ...(isFragranceOrOil
                      ? [{ label: "Request IFRA Sheet", sub: "Compliance", color: "text-emerald-700", doc: "IFRA Certificate" }]
                      : []),
                  ].map((item) => (
                    <a
                      key={item.doc}
                      href={`https://wa.me/919041500605?text=${encodeURIComponent(
                        `Hi Ekora Bazaar! Please share the ${item.doc} for "${displayProduct.name}" (ID: ${displayProduct.id}).`
                      )}`}
                      target="_blank"
                      rel="nofollow noopener noreferrer"
                      className="p-3 border border-stone-200 bg-stone-50/70 hover:bg-stone-100 flex items-center justify-between text-stone-800 transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <FileText className={`w-4 h-4 ${item.color}`} />
                        <strong>{item.label}</strong>
                      </span>
                      <span className="text-[10px] text-stone-500 font-medium">{item.sub} &rarr;</span>
                    </a>
                  ))}
                </div>
              </div>
            </details>

            {/* Returns & Replacement Policy Accordion (Explicit: Damage replacement only with uncut video) */}
            <details id="returns-policy" className="group py-4">
              <summary className="font-sans text-xs uppercase tracking-[0.18em] text-stone-900 font-semibold cursor-pointer flex justify-between items-center select-none">
                <span>Returns, Cancellations &amp; Damage Guarantee</span>
                <ChevronDown className="w-4 h-4 text-stone-500 group-open:rotate-180 transition-transform duration-200" />
              </summary>
              <div className="pt-3 text-xs text-stone-700 font-sans leading-relaxed space-y-2.5">
                <p>
                  To maintain strict chemical purity, lot integrity, and safety standards, <strong>we do not accept standard returns, exchanges, or order cancellations</strong> on wholesale raw materials, cosmetic bases, or formulation supplies.
                </p>
                <div className="bg-amber-50/80 border border-amber-200/90 p-3 text-amber-950 space-y-1">
                  <strong className="block text-amber-900">Transit Damage &amp; Leakage Claims:</strong>
                  <p className="text-[11px] leading-relaxed">
                    If your shipment arrives damaged, broken, or leaking, a <strong>full continuous unboxing video with no cuts</strong> is strictly mandatory. The video must clearly show the unopened courier box, shipping label, and the condition of the inner seal upon opening.
                  </p>
                  <p className="text-[11px] text-amber-800 pt-0.5">
                    Report damage within 48 hours of delivery via WhatsApp (+91 9041500605) or email (ekorabazaar@gmail.com) for prompt replacement dispatch.
                  </p>
                </div>
                <p className="text-[11px] text-stone-500">
                  Payment: 100% Pre-paid dispatch via Razorpay (UPI, NetBanking, Debit/Credit &amp; International Cards). Cash on Delivery (COD) is not offered. International air freight orders are quoted prior to payment; destination customs duties &amp; import taxes are payable by the buyer.
                </p>
              </div>
            </details>
          </div>

          {/* 11. ONE SINGLE BULK CARD (Replaces duplicate quote buttons and supplier banner) */}
          <div className="mt-8 p-5 bg-[#FAF8F5] border border-stone-300 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <span className="text-[10px] uppercase tracking-[0.2em] text-[#8C734B] font-sans font-bold block mb-1">
                Volume Manufacturing
              </span>
              <h2 className="font-serif text-lg font-bold text-stone-900">
                Need 100+ units? Get a quote on WhatsApp
              </h2>
              <p className="text-xs text-stone-600 font-sans mt-0.5">
                Direct factory sourcing, custom batch fills, and commercial order support.
              </p>
            </div>
            <a
              href={bulkWhatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto shrink-0 bg-stone-900 hover:bg-black text-white px-5 py-3 text-xs uppercase tracking-wider font-semibold flex items-center justify-center gap-2 transition-colors min-h-[44px]"
            >
              <MessageCircle className="w-4 h-4 text-emerald-400" />
              <span>Get WhatsApp Quote</span>
            </a>
          </div>

        </div>
      </div>

      {/* Customer Reviews & Ratings */}
      <div className="max-w-6xl mx-auto px-4 md:px-6 w-full">
        <ProductReviewsSection
          productId={displayProduct.id}
          productName={displayProduct.name}
          initialStats={reviewData.stats}
          initialReviews={reviewData.reviews}
        />
      </div>

      {/* Pre-Purchase Technical Q&As */}
      <div className="max-w-6xl mx-auto px-4 md:px-6 w-full pb-14">
        <ProductFaqSection
          productName={displayProduct.name}
          category={displayProduct.category}
          department={displayProduct.department}
          price={displayProduct.price}
        />
      </div>

      {/* Contextual Reseller Cross-Sells (Attar Bottles, Cosmetic Jars, Car Diffusers) */}
      <ResellerCrossSellPanel
        kits={resolveResellerCrossSellKits([
          { category: displayProduct.category, name: displayProduct.name },
        ])}
      />

      {/* Attribute-Driven Complementary Supplies & Ingredients */}
      {complementaryProducts.length > 0 && (
        <div className="max-w-6xl mx-auto px-4 md:px-6 w-full pb-14">
          <div className="bg-[#FAF8F4] p-6 md:p-10 rounded-2xl border border-stone-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#A8520F] block mb-1">
                  Recommended Workflow Pairings
                </span>
                <h2 className="text-2xl font-bold font-serif text-brand-charcoal">
                  Frequently Paired Supplies &amp; Ingredients
                </h2>
                <p className="text-xs md:text-sm text-brand-charcoal/65 mt-1">
                  Complementary raw materials, compatible hardware, and packaging selected for {displayProduct.category}.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
              {complementaryProducts.map((compProduct, idx) => (
                <ProductCard key={compProduct.id} product={compProduct} index={idx} priority={false} />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Related Products in Category */}
      {relatedProducts.length > 0 && (
        <div className="max-w-6xl mx-auto px-4 md:px-6 w-full pb-14">
          <div className="bg-white p-6 md:p-10 rounded-2xl border border-stone-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="text-2xl font-bold font-serif text-brand-charcoal">
                  More {displayProduct.category}
                </h2>
                <p className="text-xs md:text-sm text-brand-charcoal/60 mt-1">
                  Compare related wholesale supplies and pack sizes in {displayProduct.category}.
                </p>
              </div>
              {categorySlug && (
                <Link
                  href={`/wholesale/${categorySlug}`}
                  className="text-brand-orange text-xs md:text-sm font-semibold hover:underline"
                >
                  View All {displayProduct.category} &rarr;
                </Link>
              )}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
              {relatedProducts.map((relProduct, idx) => (
                <ProductCard key={relProduct.id} product={relProduct} index={idx} priority={false} />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 12. Related Guides & Maker Tutorials */}
      {relatedGuides.length > 0 && (
        <div className="max-w-6xl mx-auto px-4 md:px-6 w-full pb-16">
          <div className="bg-white p-6 md:p-10 rounded-2xl border border-stone-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="text-2xl font-bold font-serif text-brand-charcoal">
                  Related Guides &amp; Maker Tutorials
                </h2>
                <p className="text-xs md:text-sm text-brand-charcoal/60 mt-1">
                  Learn formulation guidelines, testing techniques, and usage tips for {displayProduct.category}.
                </p>
              </div>
              <Link href="/blog" className="text-brand-orange text-xs md:text-sm font-semibold hover:underline">
                View All Guides &rarr;
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
              {relatedGuides.map((guide) => (
                <Link
                  key={guide.slug}
                  href={`/blog/${guide.slug}`}
                  className="group block p-4 md:p-5 rounded-xl bg-stone-50 border border-stone-200 hover:border-brand-orange/40 hover:bg-white transition-all shadow-2xs"
                >
                  <p className="text-[10px] font-sans text-brand-orange uppercase tracking-wider mb-1.5">
                    {guide.frontmatter.tags[0] || displayProduct.category}
                  </p>
                  <h3 className="font-bold text-sm md:text-base text-brand-charcoal group-hover:text-brand-orange transition-colors line-clamp-2 mb-1.5">
                    {guide.frontmatter.title}
                  </h3>
                  <p className="text-xs text-brand-charcoal/65 line-clamp-2 leading-relaxed">
                    {guide.frontmatter.description}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      <BuyerFooter />
    </main>
  );
}
