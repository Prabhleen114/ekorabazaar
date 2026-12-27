import { Metadata } from 'next';
import { normalizeProductBasePriceToINR } from '@/lib/pricing';
import { calculateWeightBasedShipping, resolveItemUnitWeightKg } from '@/lib/shipping';
import { resolveAvailabilityMeta } from '@/lib/availability';
import type { PublicProductReview, ReviewStatsSummary } from '@/lib/reviews';

export const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://ekorabazaar.in';
const SITE_NAME = 'Ekora Bazaar';
const DEFAULT_OG_IMAGE = `${BASE_URL}/og-image.jpg`;

/**
 * Generate standard metadata for static and common pages
 */
export function generateStandardMetadata(
  title: string,
  description: string,
  path: string = '',
  imageUrl: string = DEFAULT_OG_IMAGE,
  type: 'website' | 'article' = 'website'
): Metadata {
  return {
    title,
    description,
    alternates: {
      canonical: `${BASE_URL}${path}`,
    },
    openGraph: {
      type,
      url: `${BASE_URL}${path}`,
      title,
      description,
      siteName: SITE_NAME,
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [imageUrl],
    },
  };
}

import { getCatalogJsonProducts } from '@/lib/catalog-json';
import { getCanonicalProductId } from '@/lib/product-redirects';
import { normalizeProductTitle } from '@/lib/product-title';
import { resolveCleanProductDescription, isWrongMoldBoilerplate } from '@/lib/product-description';
import { normalizeImageSrc } from '@/lib/image-optimization';
import { getPersistedProductSeoMeta } from '@/lib/product-seo-metadata';
import { isHeldOrRestrictedAuditItem } from '@/lib/catalogue-audit';

let _duplicateProductTitleKeys: Set<string> | null = null;
function truncateSeoTitleKey(raw: string): string {
  const truncated = raw.length > 60 ? `${raw.slice(0, 57).trimEnd()}...` : raw;
  return truncated.toLowerCase();
}
function getDuplicateProductTitleKeys(): Set<string> {
  if (_duplicateProductTitleKeys) return _duplicateProductTitleKeys;
  const counts = new Map<string, number>();
  const truncatedCounts = new Map<string, number>();
  for (const item of getCatalogJsonProducts() as Array<{ name?: string; title?: string }>) {
    const normalized = normalizeProductTitle(String(item.title || item.name || ''), 'Wholesale Supply');
    const key = normalized.toLowerCase();
    const truncKey = truncateSeoTitleKey(normalized);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    truncatedCounts.set(truncKey, (truncatedCounts.get(truncKey) ?? 0) + 1);
  }
  const dups = new Set<string>();
  for (const [key, count] of counts) {
    if (count > 1) dups.add(key);
  }
  for (const [truncKey, count] of truncatedCounts) {
    if (count > 1) dups.add(truncKey);
  }
  _duplicateProductTitleKeys = dups;
  return dups;
}

function extractOlfactoryNotesSummary(product: any): {
  top?: string;
  heart?: string;
  base?: string;
  summary: string;
} {
  const fn = product?.fragranceNotes && typeof product.fragranceNotes === 'object' ? product.fragranceNotes : null;
  let top = fn?.top || fn?.topNote ? String(fn.top || fn.topNote).trim() : '';
  let heart = fn?.heart || fn?.middle || fn?.heartNote ? String(fn.heart || fn.middle || fn.heartNote).trim() : '';
  let base = fn?.base || fn?.baseNote ? String(fn.base || fn.baseNote).trim() : '';

  const desc = String(product?.description || '');
  if (!top) {
    const m = desc.match(/Top Notes?:\s*([^\n.;|]+)/i);
    if (m) top = m[1].trim();
  }
  if (!heart) {
    const m = desc.match(/(?:Heart|Middle) Notes?:\s*([^\n.;|]+)/i);
    if (m) heart = m[1].trim();
  }
  if (!base) {
    const m = desc.match(/Base Notes?:\s*([^\n.;|]+)/i);
    if (m) base = m[1].trim();
  }

  const parts: string[] = [];
  if (top) parts.push(`Top: ${top}`);
  if (heart) parts.push(`Heart: ${heart}`);
  if (base) parts.push(`Base: ${base}`);
  return {
    ...(top ? { top } : {}),
    ...(heart ? { heart } : {}),
    ...(base ? { base } : {}),
    summary: parts.join(' | '),
  };
}

function isHouseOfEkoraProduct(product: any, title: string, desc: string): boolean {
  const haystack = `${title} ${desc} ${(Array.isArray(product?.tags) ? product.tags.join(' ') : '')} ${product?.usageLevels?.Brand || ''}`.toLowerCase();
  return haystack.includes('house of ekora');
}

/**
 * Generate dynamic Product Metadata targeting B2B & Wholesale commercial intent
 */
export function generateProductMetadata(product: any): Metadata {
  const canonicalId = getCanonicalProductId(String(product.id));
  const rawTitle = normalizeProductTitle(String(product.title || product.name || 'Wholesale Supply'), 'Wholesale Supply');
  const category = product.category ? String(product.category).trim() : '';
  const rawPersistedMeta = getPersistedProductSeoMeta(canonicalId);
  const persistedMeta =
    rawPersistedMeta &&
    (!category ||
      rawPersistedMeta.description.toLowerCase().includes(category.toLowerCase()) ||
      rawPersistedMeta.imageAlt.toLowerCase().includes(category.toLowerCase()))
      ? rawPersistedMeta
      : null;
  const dupKeys = persistedMeta ? null : getDuplicateProductTitleKeys();
  const isDuplicateTitle = dupKeys ? dupKeys.has(rawTitle.toLowerCase()) || dupKeys.has(truncateSeoTitleKey(rawTitle)) : false;
  const shortRef = /^[0-9]+$/.test(canonicalId) ? canonicalId : canonicalId.slice(0, 6);

  let title: string;
  if (persistedMeta && persistedMeta.title) {
    title = persistedMeta.title;
  } else {
    let qualifiedTitle = rawTitle;
    if (isDuplicateTitle) {
      const suffix = `(#${shortRef})`;
      const maxBaseLen = Math.max(24, 60 - suffix.length - 1);
      const trimmedBase = rawTitle.length > maxBaseLen ? `${rawTitle.slice(0, maxBaseLen - 3).trimEnd()}...` : rawTitle;
      qualifiedTitle = `${trimmedBase} ${suffix}`;
    }
    title = qualifiedTitle.length > 60 ? `${qualifiedTitle.slice(0, 57).trimEnd()}...` : qualifiedTitle;
  }
  const basePrice = normalizeProductBasePriceToINR(product);

  const rawCleanDesc = resolveCleanProductDescription({
    title: rawTitle,
    category,
    description: product.description,
  })
    .replace(/\s+/g, ' ')
    .trim();
  const notes = extractOlfactoryNotesSummary(product);
  const isHouseBrand = isHouseOfEkoraProduct(product, rawTitle, rawCleanDesc);
  const priceSnippet = basePrice > 0 ? `From ₹${basePrice % 1 === 0 ? basePrice : basePrice.toFixed(2)}. ` : '';
  const catSnippet = category ? `${category} — ` : '';
  const refSnippet = isDuplicateTitle ? `Item #${shortRef}. ` : '';
  const brandSnippet = isHouseBrand ? 'House of Ekora R&D. ' : '';
  const notesSnippet = notes.summary ? `Notes: ${notes.summary}. ` : '';

  const hasValidRawDesc =
    rawCleanDesc.length >= 40 && !isWrongMoldBoilerplate(rawCleanDesc, rawTitle, category);
  let description: string;
  if (persistedMeta && persistedMeta.description) {
    description = persistedMeta.description;
  } else if (notesSnippet) {
    const head = `${catSnippet}${brandSnippet}${refSnippet}${priceSnippet}`;
    const remainingForNotes = Math.max(55, 165 - head.length);
    const cleanNotes = notesSnippet.length > remainingForNotes
      ? `${notesSnippet.slice(0, remainingForNotes - 4).trimEnd()}... `
      : notesSnippet;
    const leftover = 165 - head.length - cleanNotes.length;
    const tail = leftover > 24 && hasValidRawDesc ? rawCleanDesc.slice(0, leftover - 3).trimEnd() + '...' : '';
    description = `${head}${cleanNotes}${tail}`.trim();
  } else if (hasValidRawDesc) {
    const titlePrefixCheck = rawTitle.toLowerCase().slice(0, Math.min(20, rawTitle.length));
    const titleAlreadyIncluded = rawCleanDesc.toLowerCase().includes(titlePrefixCheck);
    const titlePrefix = titleAlreadyIncluded ? '' : `${rawTitle}: `;
    const budget = Math.max(75, 158 - refSnippet.length - priceSnippet.length - catSnippet.length - titlePrefix.length);
    const body = rawCleanDesc.length > budget ? `${rawCleanDesc.slice(0, budget - 3).trimEnd()}...` : rawCleanDesc;
    description = `${catSnippet}${brandSnippet}${titlePrefix}${refSnippet}${priceSnippet}${body}`;
  } else {
    description = `${catSnippet}${brandSnippet}Buy ${rawTitle} (${refSnippet ? `#${shortRef}, ` : ''}India wholesale). ${priceSnippet}Trial packs & bulk GST supply on Ekora Bazaar.`;
  }

  const rawImg = normalizeImageSrc(product.imageUrl || product.image || DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE);
  const imageUrl = rawImg.startsWith('http') ? rawImg : `${BASE_URL}${rawImg.startsWith('/') ? rawImg : `/${rawImg}`}`;
  const path = `/products/${canonicalId}`;

  const baseMeta = generateStandardMetadata(title, description, path, imageUrl);
  const hasOlfactoryMeta = Boolean(notes.top || notes.heart || notes.base || isHouseBrand);
  const metaKeywords = hasOlfactoryMeta
    ? Array.from(
        new Set(
          [
            rawTitle,
            category,
            ...(isHouseBrand ? ['House of Ekora', 'House of Ekora R&D Formulation'] : []),
            ...(notes.top ? [notes.top] : []),
            ...(notes.heart ? [notes.heart] : []),
            ...(notes.base ? [notes.base] : []),
            ...(Array.isArray(product.tags) ? product.tags.slice(0, 8) : []),
          ]
            .map((k) => String(k || '').trim())
            .filter(Boolean)
        )
      )
    : undefined;
  // Keep valid priced/RFQ/temporarily out-of-stock SKUs indexable (index, follow) with accurate Offer availability.
  // Only mark truly unpriced placeholder records (basePrice <= 0) or held/restricted internal audit SKUs as noindex.
  const isUnpriced = basePrice <= 0;
  const isRestrictedHold = isHeldOrRestrictedAuditItem(canonicalId);

  return {
    ...baseMeta,
    ...(metaKeywords && metaKeywords.length > 0 ? { keywords: metaKeywords } : {}),
    ...(isUnpriced || isRestrictedHold ? { robots: { index: false, follow: true } } : {}),
  };
}

/**
 * Generate dynamic Category Metadata
 */
export function generateCategoryMetadata(
  categoryName: string,
  categorySlug: string,
  customTitle?: string,
  customDescription?: string
): Metadata {
  const title = customTitle || `${categoryName} Wholesale | Bulk Supplier India`;
  const description =
    customDescription ||
    `Source wholesale ${categoryName} for small businesses and creators. Reliable supply, transparent INR pricing, and fast delivery on ${SITE_NAME}.`;

  const path = `/wholesale/${categorySlug}`;
  return generateStandardMetadata(title, description, path);
}

/**
 * Generate dynamic Guide Metadata
 */
export function generateGuideMetadata(guideTitle: string, guideSlug: string): Metadata {
  const title = `${guideTitle} Buying Guide`;
  const description = `Read our comprehensive buying guide on ${guideTitle}. Learn how to source the best materials for your business on ${SITE_NAME}.`;

  const path = `/guides/${guideSlug}`;
  return generateStandardMetadata(title, description, path, DEFAULT_OG_IMAGE, 'article');
}

/**
 * Generate Product Structured Data (Schema.org) with B2B wholesale tier pricing
 * and genuine customer AggregateRating + Review items when published reviews exist.
 */
export function generateProductSchema(
  product: any,
  sellerName?: string,
  reviewData?: { stats?: ReviewStatsSummary; reviews?: PublicProductReview[] }
) {
    const defaultDesc = product.description || `Buy ${product.title || product.name} wholesale online at Ekora Bazaar. Perfect for professional creators and brands.`;
    // For official products, use "Ekora Bazaar" instead of "Ekora Official Development"
    let computedSeller = sellerName || (product.seller && product.seller.businessName) || "Ekora Bazaar";
    if (computedSeller === "Ekora Official Development" || computedSeller === "Ekora Official Supplier") {
      computedSeller = "Ekora Bazaar";
    }
    const finalSeller = computedSeller;
  const basePrice = normalizeProductBasePriceToINR(product);
  const hasExplicitStock = typeof product.stock === 'number';
  const isAvailable =
    (hasExplicitStock ? product.stock > 0 : product.inStock !== false) &&
    product.isActive !== false &&
    basePrice > 0;

  const returnPolicy = {
    "@type": "MerchantReturnPolicy",
    "applicableCountry": "IN",
    "returnPolicyCategory": "https://schema.org/MerchantReturnNotPermitted",
    "merchantReturnDays": 0,
    "description": "Returns/exchanges are not available for standard wholesale and raw-material orders once dispatched to maintain batch purity. Transit damage claims must be reported within 48 hours with continuous unboxing video."
  };

  const estimatedShippingINR = calculateWeightBasedShipping({
    items: [{ weightKg: resolveItemUnitWeightKg({ product }), quantity: 1 }],
    shippingMethod: 'STANDARD',
    country: 'India',
  }).shippingChargeINR;

  const shippingDetails = {
    "@type": "OfferShippingDetails",
    "shippingRate": {
      "@type": "MonetaryAmount",
      "value": estimatedShippingINR,
      "currency": "INR"
    },
    "shippingDestination": {
      "@type": "DefinedRegion",
      "addressCountry": "IN"
    },
    "deliveryTime": {
      "@type": "ShippingDeliveryTime",
      "handlingTime": {
        "@type": "QuantitativeValue",
        "minValue": 1,
        "maxValue": 2,
        "unitCode": "DAY"
      },
      "transitTime": {
        "@type": "QuantitativeValue",
        "minValue": 4,
        "maxValue": 7,
        "unitCode": "DAY"
      }
    }
  };

  // We output ONE single offer at the 1-unit price.
  // This is because Google Merchant Center and standard SERP snippets expect the primary offer to match the 1-unit baseline price.
  // While AggregateOffer supports lowPrice/highPrice, it is semantically intended for multiple distinct sellers offering the same product, rather than tiered volume pricing from a single seller.

  const canonicalId = getCanonicalProductId(String(product.id));
  const availMeta = resolveAvailabilityMeta({
    id: product.id,
    category: product.category,
    inStock: isAvailable,
    isQuoteOnly: product.isQuoteOnly,
    price: basePrice,
    availabilityStatus: product.availabilityStatus,
  });

  const offers: any = {
    "@type": "Offer",
    "@id": `${BASE_URL}/products/${canonicalId}#offer`,
    "url": `${BASE_URL}/products/${canonicalId}`,
    "priceCurrency": "INR",
    "priceValidUntil": "2027-12-31",
    "itemCondition": "https://schema.org/NewCondition",
    "availability": availMeta.schemaAvailability,
    "hasMerchantReturnPolicy": returnPolicy,
    "shippingDetails": shippingDetails,
    "seller": {
        "@type": "Organization",
        "name": finalSeller
    }
  };

  if (basePrice > 0) {
    offers.price = basePrice;
  }

  const normalizedName = normalizeProductTitle(product.title || product.name, 'Wholesale Craft Supply');
  const rawGallery = Array.from(
    new Set(
      [
        product.imageUrl || product.image || "",
        ...(Array.isArray(product.images) ? product.images : []),
      ]
        .map((u) => String(u || "").trim())
        .filter(Boolean)
    )
  );
  const schemaImages = (rawGallery.length > 0 ? rawGallery : ["/og-image.jpg"]).map((u) => {
    const normalized = normalizeImageSrc(u, "/og-image.jpg");
    return normalized.startsWith("http")
      ? normalized
      : `${BASE_URL}${normalized.startsWith("/") ? normalized : `/${normalized}`}`;
  });

  const notes = extractOlfactoryNotesSummary(product);
  const isHouseBrand = isHouseOfEkoraProduct(product, normalizedName, String(product.description || ''));
  const additionalProperty = [
    ...(notes.top ? [{ "@type": "PropertyValue", "name": "Top Notes", "value": notes.top }] : []),
    ...(notes.heart ? [{ "@type": "PropertyValue", "name": "Heart Notes", "value": notes.heart }] : []),
    ...(notes.base ? [{ "@type": "PropertyValue", "name": "Base Notes", "value": notes.base }] : []),
    ...(isHouseBrand ? [{ "@type": "PropertyValue", "name": "Formulation Segment", "value": "House of Ekora (R&D)" }] : []),
  ];

  const schema: any = {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${BASE_URL}/products/${canonicalId}#product`,
    "name": normalizedName,
    "image": schemaImages,
    "description": resolveCleanProductDescription({
      title: normalizedName,
      category: product.category,
      description: product.description,
    }),
    "sku": canonicalId,
    ...(product.category ? { "category": product.category } : {}),
    "brand": {
        "@type": "Brand",
        "name": isHouseBrand ? "House of Ekora" : "Ekora Bazaar",
        "url": BASE_URL
      },
    ...(additionalProperty.length > 0 ? { "additionalProperty": additionalProperty } : {}),
    "offers": offers
  };

  if (
    reviewData?.stats &&
    reviewData.stats.totalReviews > 0 &&
    reviewData.stats.averageRating > 0 &&
    Array.isArray(reviewData.reviews) &&
    reviewData.reviews.length > 0
  ) {
    schema.aggregateRating = {
      "@type": "AggregateRating",
      "ratingValue": reviewData.stats.averageRating,
      "reviewCount": reviewData.stats.totalReviews,
      "bestRating": 5,
      "worstRating": 1,
    };

    schema.review = reviewData.reviews.slice(0, 10).map((r) => ({
      "@type": "Review",
      "author": {
        "@type": "Person",
        "name": r.reviewerName || (r.isVerifiedPurchase ? "Verified Buyer" : "Ekora Customer"),
      },
      "datePublished": r.createdAt.split("T")[0],
      "reviewRating": {
        "@type": "Rating",
        "ratingValue": r.rating,
        "bestRating": 5,
        "worstRating": 1,
      },
      ...(r.title ? { "name": r.title } : {}),
      "reviewBody": r.comment,
    }));
  }

  return schema;
}

/**
 * Generate ProductGroup Structured Data when a product has multiple pack-size variants.
 */
export interface ProductGroupVariantInput {
  inStock?: boolean;
  size?: string;
  price?: number | string;
  image?: string | null;
}

export function generateProductGroupSchema(
  product: { id: string | number; title?: string; name?: string; category?: string | null; imageUrl?: string | null; image?: string | null; description?: string | null; tags?: string[] | null; stock?: number; inStock?: boolean; isQuoteOnly?: boolean; availabilityStatus?: string | null; seller?: { businessName?: string } | null },
  variants: ProductGroupVariantInput[],
  sellerName?: string
) {
  if (!Array.isArray(variants) || variants.length <= 1) return null;
  const canonicalId = getCanonicalProductId(String(product.id));
  const baseName = normalizeProductTitle(product.title || product.name, 'Wholesale Craft Supply');
  const normMainImg = normalizeImageSrc(product.imageUrl || product.image || "/og-image.jpg", "/og-image.jpg");
  const absImage = normMainImg.startsWith("http")
    ? normMainImg
    : `${BASE_URL}${normMainImg.startsWith("/") ? normMainImg : `/${normMainImg}`}`;
  const hasExplicitStock = typeof product.stock === 'number';
  const isAvailable = hasExplicitStock ? product.stock! > 0 : product.inStock !== false;
  const isHouseBrand = isHouseOfEkoraProduct(product, baseName, String(product.description || ''));
  let computedSeller = sellerName || (product.seller && product.seller.businessName) || "Ekora Bazaar";
  if (computedSeller === "Ekora Official Development" || computedSeller === "Ekora Official Supplier") {
    computedSeller = "Ekora Bazaar";
  }

  const hasVariant = variants
    .map((v) => {
      const rawPrice = Number(v?.price || 0);
      const size = String(v?.size || "").trim();
      if (!size || rawPrice <= 0) return null;
      const variantSlug = size.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      const normVarImg = v.image ? normalizeImageSrc(String(v.image), "/og-image.jpg") : "";
      const absVarImg = normVarImg
        ? (normVarImg.startsWith("http") ? normVarImg : `${BASE_URL}${normVarImg.startsWith("/") ? normVarImg : `/${normVarImg}`}`)
        : absImage;
      const varAvail = resolveAvailabilityMeta({
        id: product.id,
        category: product.category,
        inStock: isAvailable && v.inStock !== false,
        isQuoteOnly: product.isQuoteOnly,
        price: rawPrice,
        availabilityStatus: product.availabilityStatus,
      });
      return {
        "@type": "Product",
        "name": `${baseName} (${size})`,
        "sku": `${canonicalId}-${variantSlug}`,
        "size": size,
        "image": absVarImg,
        "offers": {
          "@type": "Offer",
          "url": `${BASE_URL}/products/${canonicalId}`,
          "priceCurrency": "INR",
          "price": rawPrice,
          "priceValidUntil": "2027-12-31",
          "itemCondition": "https://schema.org/NewCondition",
          "availability": varAvail.schemaAvailability,
          "seller": { "@type": "Organization", "name": computedSeller }
        }
      };
    })
    .filter(Boolean);

  if (hasVariant.length <= 1) return null;

  return {
    "@context": "https://schema.org",
    "@type": "ProductGroup",
    "@id": `${BASE_URL}/products/${canonicalId}#productgroup`,
    "name": baseName,
    "description": resolveCleanProductDescription({
      title: baseName,
      category: product.category,
      description: product.description,
    }),
    "url": `${BASE_URL}/products/${canonicalId}`,
    "productGroupID": canonicalId,
    "variesBy": ["https://schema.org/size"],
    "brand": { "@type": "Brand", "name": isHouseBrand ? "House of Ekora" : "Ekora Bazaar", "url": BASE_URL },
    "hasVariant": hasVariant,
  };
}

/**
 * Generate FAQPage Structured Data (Schema.org) for Pre-Purchase Q&As
 */
export function generateFaqSchema(faqs: Array<{ question: string; answer: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": faqs.map(faq => ({
      "@type": "Question",
      "name": faq.question,
      "acceptedAnswer": {
        "@type": "Answer",
        "text": faq.answer
      }
    }))
  };
}

/**
 * Generate ItemList (Category/Collection) Structured Data
 */
export function generateItemListSchema(items: any[], listName: string, url: string) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "name": listName,
    "url": url,
    "numberOfItems": items.length,
    "itemListElement": items.map((item, index) => ({
      "@type": "ListItem",
      "position": index + 1,
      "url": `${BASE_URL}/products/${getCanonicalProductId(String(item.id))}`
    }))
  };
}

/**
 * Generate BreadcrumbList Structured Data
 */
export function generateBreadcrumbSchema(crumbs: { name: string, url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      "position": index + 1,
      "name": crumb.name,
      "item": crumb.url.startsWith('http') ? crumb.url : `${BASE_URL}${crumb.url}`
    }))
  };
}
export function generateOrganizationSchema() {
  return [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": `${BASE_URL}/#organization`,
      "name": SITE_NAME,
      "legalName": "Ekora Technologies",
      "url": BASE_URL,
      "logo": {
        "@type": "ImageObject",
        "@id": `${BASE_URL}/#logo`,
        "url": `${BASE_URL}/images/rectangle%20logo%20ekora%20bazaar.jpeg`,
        "caption": SITE_NAME,
      },
      "image": `${BASE_URL}/og-image.jpg`,
      "description": "India's premier creator commerce platform and wholesale raw materials sourcing hub for independent artisans and makers.",
      "foundingDate": "2026",
      "founders": [
        { "@type": "Person", "name": "Prabhleen Kaur" },
        { "@type": "Person", "name": "Kumar Aryan" },
      ],
      "address": {
        "@type": "PostalAddress",
        "streetAddress": "Near Shyam Mandir Marg, Sutapatti",
        "addressLocality": "Muzaffarpur",
        "addressRegion": "Bihar",
        "postalCode": "842001",
        "addressCountry": "IN",
      },
      "contactPoint": [
        {
          "@type": "ContactPoint",
          "telephone": "+91-9041500605",
          "contactType": "customer service",
          "email": "ekorabazaar@gmail.com",
          "areaServed": "IN",
          "availableLanguage": ["en", "hi"],
        },
      ],
      "sameAs": [
        "https://www.instagram.com/ekorabazaar",
        "https://www.facebook.com/ekorabazaar",
        "https://www.linkedin.com/company/ekorabazaar",
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${BASE_URL}/#website`,
      "name": SITE_NAME,
      "url": BASE_URL,
      "description": "B2B raw materials, creator storefronts, and craft supplies wholesale marketplace in India.",
      "publisher": {
        "@id": `${BASE_URL}/#organization`,
      },
      "potentialAction": {
        "@type": "SearchAction",
        "target": {
          "@type": "EntryPoint",
          "urlTemplate": `${BASE_URL}/shop?q={search_term_string}`,
        },
        "query-input": "required name=search_term_string",
      },
    },
  ];
}
