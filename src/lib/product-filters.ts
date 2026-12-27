import { normalizeCategoryName } from "./categories";
import { DEPARTMENTS, getDepartmentForCategory } from "./taxonomy";
import { getAuditMetaForProduct, HELD_INTERNAL_DOMAINS } from "./catalogue-audit";
import {
  extractFragranceFamilies,
  extractReferenceHouse,
  isNicheStyleFineFragrance,
  matchesCompatibilityFilter,
  normalizeReferenceHouseAlias,
} from "./fine-fragrances";
import { sanitizeSearchQuery, expandQueryTokens, expandQueryTokenGroups, scoreProduct } from "./search";
import { normalizeProductBasePriceToINR } from "./pricing";
import { normalizeProductTitle } from "./product-title";
import type { Prisma } from "@prisma/client";
import { normalizeSortKey, type SortKey, type NormalizedProduct } from "./product-types";
export { normalizeSortKey, type SortKey, type NormalizedProduct };

export interface ProductFilterParams {
  q?: string | null;
  category?: string | null;
  department?: string | null;
  discipline?: string | null;
  auditDomain?: string | null;
  domain?: string | null;
  subdomain?: string | null;
  cue?: string | null;
  audience?: string | null;
  season?: string | null;
  style?: string | null;
  baseType?: string | null;
  scentFormat?: string | null;
  house?: string | null;
  scentFamily?: string | null;
  compat?: string | null;
  priceOption?: string | null;
  minPrice?: string | number | null;
  maxPrice?: string | number | null;
  inStockOnly?: boolean | string | null;
  sort?: string | null;
  sortBy?: string | null;
  order?: string | null;
  page?: number | string | null;
  limit?: number | string | null;
}

export const PERFUME_AND_DIFFUSER_BASES_LABEL = "Perfume & Diffuser Bases";
export const SUITABLE_FOR_TAG_PREFIX = "suitable-for:";

const UNIFIED_BASE_CATEGORY_SET = new Set([
  "perfume bases",
  "scented reed diffuser bases",
  "car diffuser bases",
  "ready-to-use attars",
]);

/**
 * Returns normalized secondary categories derived from `suitable-for:<Category>` tags
 * so multi-use products (e.g. moulds compatible with Candle, Soap, Chocolate & Resin)
 * appear across all matching category filters while keeping ONE canonical /products/[id] URL.
 */
export function getSecondaryCategories(p: { category?: string; tags?: unknown }): string[] {
  if (!Array.isArray(p?.tags)) return [];
  const primaryLower = (p.category || "").toLowerCase();
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of p.tags) {
    const t = String(raw || "").trim();
    if (!t.toLowerCase().startsWith(SUITABLE_FOR_TAG_PREFIX)) continue;
    const rawCat = t.slice(SUITABLE_FOR_TAG_PREFIX.length).trim();
    const cat = normalizeCategoryName(rawCat);
    if (!cat) continue;
    const lower = cat.toLowerCase();
    if (lower === primaryLower || seen.has(lower)) continue;
    seen.add(lower);
    out.push(cat);
  }
  return out;
}

function matchesBaseType(pCatLower: string, nameLower: string, baseType: string): boolean {
  if (baseType === "reed") {
    return (
      pCatLower === "scented reed diffuser bases" ||
      (pCatLower === "perfume bases" && (nameLower.includes("reed") || nameLower.includes("diffuser base")))
    );
  }
  if (baseType === "car") {
    return (
      pCatLower === "car diffuser bases" ||
      (pCatLower === "perfume bases" && /\bcar\b/.test(nameLower))
    );
  }
  if (baseType === "attar") {
    return (
      pCatLower === "ready-to-use attars" ||
      (pCatLower === "perfume bases" && nameLower.includes("attar"))
    );
  }
  if (baseType === "solvents") {
    return (
      pCatLower === "perfume bases" &&
      !nameLower.includes("alcohol-free") &&
      /(alcohol|ethanol|dpg|dipropylene|solvent|fixative|perfumer)/.test(nameLower)
    );
  }
  return true;
}

/**
 * Calculates numeric min and max price bounds in Rupees based on priceOption or custom values.
 */
export function parsePriceBounds(
  priceOption?: string | null,
  minPrice?: string | number | null,
  maxPrice?: string | number | null
): { min?: number; max?: number } {
  if (priceOption === "under_500") {
    return { max: 500 };
  }
  if (priceOption === "500_1500") {
    return { min: 500, max: 1500 };
  }
  if (priceOption === "1500_3000") {
    return { min: 1500, max: 3000 };
  }
  if (priceOption === "over_3000") {
    return { min: 3000 };
  }
  if (priceOption === "custom" || minPrice !== undefined || maxPrice !== undefined) {
    const minVal = typeof minPrice === "number" ? minPrice : parseFloat(String(minPrice || ""));
    const maxVal = typeof maxPrice === "number" ? maxPrice : parseFloat(String(maxPrice || ""));
    const res: { min?: number; max?: number } = {};
    if (!isNaN(minVal) && minVal > 0) res.min = minVal;
    if (!isNaN(maxVal) && maxVal > 0) res.max = maxVal;
    return res;
  }
  return {};
}

/**
 * Safely parses any price representation into a numeric Rupee value.
 */
export function normalizePriceRupees(rawPrice: any): number {
  if (typeof rawPrice === "number") {
    return isNaN(rawPrice) ? 0 : rawPrice;
  }
  if (typeof rawPrice === "string") {
    const cleaned = rawPrice.replace(/[^0-9.]/g, "");
    const parsed = parseFloat(cleaned);
    return isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

/**
 * Sort comparator that prioritizes in-stock items, highest discount %,
 * bulk discount availability, and then lower price.
 */
const OFF_TOPIC_FEATURED_RE = /\b(surgical\s*mask|disposable\s*(?:face\s*)?mask|n95|ppe\s*kit|examination\s*glove|latex\s*glove|nitrile\s*glove)\b/i;

const sortByHighestDiscount = (a: NormalizedProduct, b: NormalizedProduct): number => {
  if (a.inStock && !b.inStock) return -1;
  if (!a.inStock && b.inStock) return 1;
  const offTopicA = OFF_TOPIC_FEATURED_RE.test(a.name || '');
  const offTopicB = OFF_TOPIC_FEATURED_RE.test(b.name || '');
  if (offTopicA !== offTopicB) return offTopicA ? 1 : -1;
  const discA = a.maxDiscount || 0;
  const discB = b.maxDiscount || 0;
  if (discB !== discA) return discB - discA;
  if (a.bulkDiscountAvailable && !b.bulkDiscountAvailable) return -1;
  if (!a.bulkDiscountAvailable && b.bulkDiscountAvailable) return 1;
  if (a.price !== b.price) return a.price - b.price;
  const idA = parseInt(a.id, 10);
  const idB = parseInt(b.id, 10);
  if (!isNaN(idA) && !isNaN(idB)) return idA - idB;
  return a.id.localeCompare(b.id);
};

/**
 * Typed Map of SortKey to pure comparator function.
 */
export const SORT_COMPARATORS: Record<SortKey, (a: NormalizedProduct, b: NormalizedProduct) => number> = {
  price_asc: (a, b) => {
    const validA = !a.isQuoteOnly && a.inStock && a.price > 0;
    const validB = !b.isQuoteOnly && b.inStock && b.price > 0;
    if (validA && !validB) return -1;
    if (!validA && validB) return 1;
    if (a.price !== b.price) return a.price - b.price;
    return a.name.localeCompare(b.name);
  },
  price_desc: (a, b) => {
    const validA = !a.isQuoteOnly && a.inStock && a.price > 0;
    const validB = !b.isQuoteOnly && b.inStock && b.price > 0;
    if (validA && !validB) return -1;
    if (!validA && validB) return 1;
    if (b.price !== a.price) return b.price - a.price;
    return a.name.localeCompare(b.name);
  },
  newest: (a, b) => {
    const idA = parseInt(a.id, 10);
    const idB = parseInt(b.id, 10);
    const isNumA = !isNaN(idA);
    const isNumB = !isNaN(idB);
    if (!isNumA && isNumB) return -1;
    if (isNumA && !isNumB) return 1;
    if (isNumA && isNumB) return idB - idA;
    return b.id.localeCompare(a.id);
  },
  discount_desc: sortByHighestDiscount,
  recommended: sortByHighestDiscount,
};

/**
 * Normalizes a raw product from JSON or Prisma into a standard NormalizedProduct.
 */
function getSearchableText(p: any): string {
  const audit = p?.id ? getAuditMetaForProduct(p.id) : null;
  const auditTerms = audit
    ? `${HELD_INTERNAL_DOMAINS.has(audit.domain) ? "" : `${audit.domain} ${audit.subdomain}`} ${audit.discoveryCues.join(" ")}`
    : "";
  if (p._searchText) {
    return auditTerms ? `${p._searchText} ${auditTerms}`.toLowerCase() : p._searchText;
  }
  const tagsStr = Array.isArray(p.tags) ? p.tags.join(' ') : '';
  p._searchText = `${p.name || ''} ${p.category || ''} ${p.department || ''} ${auditTerms} ${p.description || ''} ${tagsStr} ${p.id || ''}`.toLowerCase();
  return p._searchText;
}

export function normalizeProduct(p: any): NormalizedProduct {
  if (p && (p as any)._isNormalized) return p;
  if (p && (p as any)._normalizedProduct) return (p as any)._normalizedProduct;

  const rawName = normalizeProductTitle(p.name || p.title || "Untitled Product");
  const rawPrice = normalizeProductBasePriceToINR(p);

  const category = normalizeCategoryName(p.category) || p.category || "General Silicone Moulds";
  const department = p.department || getDepartmentForCategory(category) || "Precision Studio Moulds";
  const disciplines = Array.isArray(p.disciplines) ? p.disciplines : [];
  const audit = p?.id ? getAuditMetaForProduct(p.id) : null;
  const inStock = p.inStock !== false && (p.stock === undefined || p.stock > 0);
  const isQuoteOnly = p.isQuoteOnly === true || rawPrice === 0;

  const tags = Array.isArray(p.tags) ? p.tags : [];
  const tagsStr = tags.join(' ');
  const auditSearch = audit
    ? `${HELD_INTERNAL_DOMAINS.has(audit.domain) ? "" : `${audit.domain} ${audit.subdomain}`} ${audit.discoveryCues.join(" ")}`
    : "";
  const searchText = `${rawName} ${category} ${department} ${auditSearch} ${p.description || ''} ${tagsStr} ${p.id || ''}`.toLowerCase();

  const normalized = {
    id: String(p.id),
    name: rawName,
    category,
    department,
    disciplines,
    ...(audit?.domain && !HELD_INTERNAL_DOMAINS.has(audit.domain)
      ? {
          auditDomain: audit.domain,
          auditSubdomain: audit.subdomain,
          discoveryCues: audit.discoveryCues,
        }
      : audit?.discoveryCues?.length
        ? { discoveryCues: audit.discoveryCues }
        : {}),
    price: rawPrice,
    image: p.image || p.imageUrl || "/og-image.jpg",
    inStock: inStock && !isQuoteOnly,
    bulkDiscountAvailable: false,
    maxDiscount: 0,
    description: p.description || "",
    tags,
    packagingUnit: p.packagingUnit ?? null,
    variants: Array.isArray(p.variants) ? p.variants : [],
    tiers: [],
    isQuoteOnly,
    ...(p.displayAlias ? { displayAlias: String(p.displayAlias) } : {}),
    ...(p.availabilityStatus ? { availabilityStatus: String(p.availabilityStatus) } : {}),
    ...(p.availabilityReason ? { availabilityReason: String(p.availabilityReason) } : {}),
    _isNormalized: true,
    _searchText: searchText,
  } as any;

  if (p && typeof p === 'object') {
    try {
      (p as any)._normalizedProduct = normalized;
    } catch {}
  }

  return normalized;
}

export interface CatalogFacetCounts {
  departments: Record<string, number>;
  categories: Record<string, number>;
  disciplines: Record<string, number>;
  auditDomains?: Record<string, number>;
  subdomains?: Record<string, number>;
  discoveryCues?: Record<string, number>;
  referenceHouses?: Record<string, number>;
  scentFamilies?: Record<string, number>;
}

const FACET_CACHE = new WeakMap<object, Map<string, CatalogFacetCounts>>();
const MAX_FACET_CACHE_KEYS_PER_CATALOG = 64;

/**
 * Computes accurate facet counts across the full catalog respecting active search,
 * price, and availability filters (never artificially zeroed by pagination or other facet tabs).
 * Memoized per catalog array reference to avoid repeated O(N) scans across SSR/API calls.
 */
export function computeCatalogFacets(
  rawProducts: any[],
  params: ProductFilterParams = {}
): CatalogFacetCounts {
  const inStockOnly = params.inStockOnly === true || params.inStockOnly === "true";
  const bounds = parsePriceBounds(params.priceOption, params.minPrice, params.maxPrice);
  const rawQ = params.q ? String(params.q).trim() : null;
  const normalizedQ = sanitizeSearchQuery(rawQ);
  const tokenGroups = normalizedQ ? expandQueryTokenGroups(normalizedQ) : [];
  const hasSearch = normalizedQ !== null && normalizedQ.length > 0 && tokenGroups.length > 0;
  const activeAuditDomain = (params.auditDomain || params.domain || "").trim().toLowerCase() || null;

  const cacheKey = `${inStockOnly ? 1 : 0}|${bounds.min ?? ""}|${bounds.max ?? ""}|${normalizedQ ?? ""}|${activeAuditDomain ?? ""}`;
  let bucket = FACET_CACHE.get(rawProducts);
  if (bucket) {
    const hit = bucket.get(cacheKey);
    if (hit) return hit;
  }

  const normalized: NormalizedProduct[] =
    rawProducts.length > 0 && rawProducts[0]?._isNormalized
      ? (rawProducts as NormalizedProduct[])
      : rawProducts.map(normalizeProduct);

  const departments: Record<string, number> = {};
  const categories: Record<string, number> = {};
  const disciplines: Record<string, number> = {};
  const auditDomains: Record<string, number> = {};
  const subdomains: Record<string, number> = {};
  const discoveryCues: Record<string, number> = {};
  const referenceHouses: Record<string, number> = {};
  const scentFamilies: Record<string, number> = {};

  for (const p of normalized) {
    if (inStockOnly && !p.inStock) continue;
    if (bounds.min !== undefined && p.price < bounds.min) continue;
    if (bounds.max !== undefined && p.price > bounds.max) continue;

    if (hasSearch) {
      const searchable = getSearchableText(p);
      const matchesAll = tokenGroups.every((group) =>
        group.some((token) => searchable.includes(token))
      );
      if (!matchesAll) continue;
    }

    if (p.department) {
      departments[p.department] = (departments[p.department] || 0) + 1;
    }
    if (p.category) {
      categories[p.category] = (categories[p.category] || 0) + 1;
      if (p.category === "Skin Safe Fragrances") {
        categories["Fragrance Oils"] = (categories["Fragrance Oils"] || 0) + 1;
      }
      if (UNIFIED_BASE_CATEGORY_SET.has(p.category.toLowerCase())) {
        categories[PERFUME_AND_DIFFUSER_BASES_LABEL] =
          (categories[PERFUME_AND_DIFFUSER_BASES_LABEL] || 0) + 1;
      }
      for (const secCat of getSecondaryCategories(p)) {
        categories[secCat] = (categories[secCat] || 0) + 1;
      }
    }
    if (Array.isArray(p.disciplines)) {
      for (const d of p.disciplines) {
        disciplines[d] = (disciplines[d] || 0) + 1;
      }
    }

    const audit = getAuditMetaForProduct(p.id);
    if (audit) {
      if (audit.domain && !HELD_INTERNAL_DOMAINS.has(audit.domain)) {
        auditDomains[audit.domain] = (auditDomains[audit.domain] || 0) + 1;
        if (
          audit.subdomain &&
          (!activeAuditDomain || audit.domain.toLowerCase() === activeAuditDomain)
        ) {
          subdomains[audit.subdomain] = (subdomains[audit.subdomain] || 0) + 1;
        }
      }
      for (const cue of audit.discoveryCues) {
        discoveryCues[cue] = (discoveryCues[cue] || 0) + 1;
      }
    }

    const house = extractReferenceHouse(p);
    if (house) {
      referenceHouses[house] = (referenceHouses[house] || 0) + 1;
    }
    for (const fam of extractFragranceFamilies(p)) {
      scentFamilies[fam] = (scentFamilies[fam] || 0) + 1;
    }
  }

  const result: CatalogFacetCounts = {
    departments,
    categories,
    disciplines,
    auditDomains,
    subdomains,
    discoveryCues,
    referenceHouses,
    scentFamilies,
  };

  if (!bucket) {
    bucket = new Map<string, CatalogFacetCounts>();
    FACET_CACHE.set(rawProducts, bucket);
  }
  if (bucket.size >= MAX_FACET_CACHE_KEYS_PER_CATALOG) {
    const oldestKey = bucket.keys().next().value;
    if (oldestKey !== undefined) bucket.delete(oldestKey);
  }
  bucket.set(cacheKey, result);

  return result;
}

/**
 * Pure, non-mutating filtering and sorting function for in-memory catalogs (products.json).
 */
export function filterAndSortCatalogProducts(
  rawProducts: any[],
  params: ProductFilterParams
): { items: NormalizedProduct[]; total: number; totalPages: number; page: number; limit: number } {
  const sortKey = normalizeSortKey(params.sort || params.sortBy || params.order);
  const rawCategory = params.category ? String(params.category).trim() : null;
  const normalizedCategory = rawCategory ? normalizeCategoryName(rawCategory) : null;
  const department = params.department ? String(params.department).trim().toLowerCase() : null;
  const discipline = params.discipline ? String(params.discipline).trim() : null;
  const auditDomain = (params.auditDomain || params.domain || "").trim().toLowerCase() || null;
  const subdomain = params.subdomain ? String(params.subdomain).trim().toLowerCase() : null;
  const cue = params.cue ? String(params.cue).trim().toLowerCase() : null;
  const audience = params.audience ? String(params.audience).trim().toLowerCase() : null;
  const season = params.season ? String(params.season).trim().toLowerCase() : null;
  const style = params.style ? String(params.style).trim().toLowerCase() : null;
  const baseType = params.baseType ? String(params.baseType).trim().toLowerCase() : null;
  const scentFormat = params.scentFormat ? String(params.scentFormat).trim().toLowerCase() : null;
  const houseFilter = params.house ? normalizeReferenceHouseAlias(String(params.house)).toLowerCase() : null;
  const scentFamilyFilter = params.scentFamily ? String(params.scentFamily).trim().toLowerCase() : null;
  const compatFilter = params.compat ? String(params.compat).trim().toLowerCase() : null;
  const inStockOnly = params.inStockOnly === true || params.inStockOnly === "true";
  const bounds = parsePriceBounds(params.priceOption, params.minPrice, params.maxPrice);

  const rawQ = params.q ? String(params.q).trim() : null;
  const normalizedQ = sanitizeSearchQuery(rawQ);
  const searchTokens = normalizedQ ? expandQueryTokens(normalizedQ) : [];
  const hasSearch = normalizedQ !== null && normalizedQ.length > 0;

  // 1. Normalize all products (bypass re-mapping if products are already normalized singletons)
  const normalized: NormalizedProduct[] =
    rawProducts.length > 0 && rawProducts[0]?._isNormalized
      ? (rawProducts as NormalizedProduct[])
      : rawProducts.map(normalizeProduct);

  const passesFacetFilters = (p: NormalizedProduct) => {
    const pCat = (p.category || "").toLowerCase();
    if (normalizedCategory) {
      const catTokens = normalizedCategory.split(",").map((c) => normalizeCategoryName(c).toLowerCase()).filter(Boolean);
      const matchesAnyCat = catTokens.some((targetCat) => {
        if (targetCat === "fragrance oils") {
          return pCat === "fragrance oils" || pCat === "skin safe fragrances";
        }
        if (targetCat === "perfume & diffuser bases") {
          return UNIFIED_BASE_CATEGORY_SET.has(pCat);
        }
        if (pCat === targetCat) return true;
        const secondaryLower = getSecondaryCategories(p).map((c) => c.toLowerCase());
        return secondaryLower.includes(targetCat);
      });
      if (!matchesAnyCat) return false;
    }

    if (baseType || scentFormat) {
      if (!UNIFIED_BASE_CATEGORY_SET.has(pCat)) {
        return false;
      }
      const nameLower = (p.name || "").toLowerCase();
      if (baseType && !matchesBaseType(pCat, nameLower, baseType)) return false;
      if (scentFormat === "unscented" && pCat !== "perfume bases") return false;
      if (scentFormat === "scented" && pCat === "perfume bases") return false;
    }

    if (department && p.department && p.department.toLowerCase() !== department) {
      return false;
    }

    if (discipline && (!p.disciplines || !p.disciplines.includes(discipline))) {
      return false;
    }

    if (auditDomain || subdomain || cue) {
      const audit = getAuditMetaForProduct(p.id);
      if (auditDomain) {
        const pDom = (audit?.domain || "").toLowerCase();
        if (pDom !== auditDomain) return false;
      }
      if (subdomain) {
        const pSub = (audit?.subdomain || "").toLowerCase();
        if (pSub !== subdomain) return false;
      }
      if (cue) {
        const hasCue = (audit?.discoveryCues || []).some((c) => c.toLowerCase() === cue);
        if (!hasCue) return false;
      }
    }

    if (audience || season || style) {
      const pTags = Array.isArray((p as any).tags)
        ? (p as any).tags.map((t: string) => String(t).trim().toLowerCase())
        : [];
      const auditLow = (getAuditMetaForProduct(p.id)?.subdomain || "").toLowerCase();
      if (audience && !pTags.includes(audience)) return false;
      if (season && !pTags.includes(season)) return false;
      if (style) {
        const matchesStyleTag =
          pTags.includes(style) ||
          (style === "niche" && (auditLow.includes("niche") || isNicheStyleFineFragrance(p)));
        if (!matchesStyleTag) return false;
      }
    }

    if (houseFilter) {
      const pHouse = extractReferenceHouse(p);
      if (!pHouse || pHouse.toLowerCase() !== houseFilter) {
        return false;
      }
    }

    if (scentFamilyFilter) {
      const famTokens = scentFamilyFilter.split(",").map((f) => f.trim().toLowerCase()).filter(Boolean);
      const pFams = extractFragranceFamilies(p).map((f) => f.toLowerCase());
      if (!famTokens.some((f) => pFams.includes(f))) {
        return false;
      }
    }

    if (compatFilter) {
      const compatTokens = compatFilter.split(",").map((c) => c.trim()).filter(Boolean);
      if (!compatTokens.every((c) => matchesCompatibilityFilter(p, c))) {
        return false;
      }
    }

    if (inStockOnly && !p.inStock) {
      return false;
    }

    if (bounds.min !== undefined && p.price < bounds.min) {
      return false;
    }
    if (bounds.max !== undefined && p.price > bounds.max) {
      return false;
    }

    return true;
  };

  const tokenGroups = normalizedQ ? expandQueryTokenGroups(normalizedQ) : [];

  // 2. Filter (pure predicate) with concept group matching
  let filtered = normalized.filter((p) => {
    if (!passesFacetFilters(p)) return false;

    if (hasSearch && tokenGroups.length > 0) {
      const searchable = getSearchableText(p);
      // Must match at least one token from EVERY query concept group
      const matchesAll = tokenGroups.every((group) =>
        group.some((token) => searchable.includes(token))
      );
      if (!matchesAll) return false;
    }

    return true;
  });

  // Fallback to partial group matching if strict AND yields 0 on a multi-concept query
  if (hasSearch && filtered.length === 0 && tokenGroups.length > 1) {
    filtered = normalized.filter((p) => {
      if (!passesFacetFilters(p)) return false;
      const searchable = getSearchableText(p);
      return tokenGroups.some((group) => group.some((token) => searchable.includes(token)));
    });
  }

  // 3. Sort (pure copy)
  let sorted = [...filtered];
  if (hasSearch && normalizedQ && sortKey === "recommended") {
    const scored = sorted.map((product) => ({
      product,
      score: scoreProduct(product as any, normalizedQ, tokenGroups),
    }));
    scored.sort((a, b) => b.score - a.score);
    sorted = scored.map((s) => s.product);
  } else {
    const comparator = SORT_COMPARATORS[sortKey] || SORT_COMPARATORS.recommended;
    sorted.sort(comparator);
  }

  // 4. Paginate
  const page = Math.max(parseInt(String(params.page || "1"), 10) || 1, 1);
  const rawLimit = params.limit;
  let limit = 48;
  if (rawLimit === "all") {
    limit = 5000;
  } else if (rawLimit) {
    const parsed = parseInt(String(rawLimit), 10);
    if (!isNaN(parsed) && parsed > 0) limit = Math.min(parsed, 5000);
  }

  const total = sorted.length;
  const totalPages = Math.ceil(total / limit) || 1;
  const skip = (page - 1) * limit;
  const paginated = sorted.slice(skip, skip + limit);

  return {
    items: paginated,
    total,
    totalPages,
    page,
    limit,
  };
}

/**
 * Projects a catalog product onto the minimal card DTO serialized to `/shop` HTML and `/api/products`.
 * Strips heavy server-only fields (`_searchText`, `_isNormalized`, `description`, `tags`, `tiers`)
 * while preserving variant count/first-label semantics required by `ShopClient`.
 */
export function toProductCardDto(p: NormalizedProduct): NormalizedProduct {
  const variants = Array.isArray(p.variants) && p.variants.length > 0
    ? p.variants.map((v, idx) =>
        idx === 0
          ? { id: v?.id, size: v?.size, price: v?.price }
          : { size: v?.size, price: v?.price }
      )
    : [];

  return {
    id: p.id,
    name: p.name,
    category: p.category,
    department: p.department,
    disciplines: Array.isArray(p.disciplines) ? p.disciplines : [],
    price: p.price,
    ...(p.mrp !== undefined ? { mrp: p.mrp } : {}),
    image: p.image,
    inStock: p.inStock,
    bulkDiscountAvailable: p.bulkDiscountAvailable,
    maxDiscount: p.maxDiscount,
    packagingUnit: p.packagingUnit ?? null,
    ...(Number((p as any).moq) > 1 ? { moq: Number((p as any).moq) } : {}),
    variants,
    isQuoteOnly: p.isQuoteOnly,
    ...(p.displayAlias ? { displayAlias: p.displayAlias } : {}),
    ...(p.availabilityStatus ? { availabilityStatus: p.availabilityStatus } : {}),
    ...(p.availabilityReason ? { availabilityReason: p.availabilityReason } : {}),
  };
}

/**
 * Translates HTTP query parameters into Prisma where, orderBy, take, skip clauses.
 */
export function buildPrismaProductQuery(params: ProductFilterParams): {
  where: Prisma.ProductWhereInput;
  orderBy: Prisma.ProductOrderByWithRelationInput;
  take: number;
  skip: number;
  page: number;
  limit: number;
} {
  const sortKey = normalizeSortKey(params.sort || params.sortBy || params.order);
  const rawCategory = params.category ? String(params.category).trim() : null;
  const normalizedCategory = rawCategory ? normalizeCategoryName(rawCategory) : null;
  const department = params.department ? String(params.department).trim() : null;
  const inStockOnly = params.inStockOnly === true || params.inStockOnly === "true";
  const bounds = parsePriceBounds(params.priceOption, params.minPrice, params.maxPrice);

  const where: Prisma.ProductWhereInput = {
    status: "PUBLISHED" as any,
    OR: [
      { sellerId: null },
      { seller: { accountStatus: "ACTIVE" as any } },
    ],
  };

  if (params.q) {
    where.title = { contains: String(params.q).trim(), mode: "insensitive" as any };
  }

  if (normalizedCategory) {
    if (normalizedCategory.toLowerCase() === "fragrance oils") {
      where.OR = [
        { category: { equals: "Fragrance Oils", mode: "insensitive" as any } },
        { category: { equals: "Skin Safe Fragrances", mode: "insensitive" as any } },
      ];
    } else {
      where.category = { equals: normalizedCategory, mode: "insensitive" as any };
    }
  } else if (department) {
    const deptConfig = DEPARTMENTS.find(d => d.name.toLowerCase() === department.toLowerCase());
    if (deptConfig && deptConfig.subcategories.length > 0) {
      where.category = { in: deptConfig.subcategories };
    }
  }

  if (bounds.min !== undefined || bounds.max !== undefined) {
    where.price = {};
    if (bounds.min !== undefined) {
      where.price.gte = Math.round(bounds.min * 100); // Convert Rupees to Paise for DB
    }
    if (bounds.max !== undefined) {
      where.price.lte = Math.round(bounds.max * 100); // Convert Rupees to Paise for DB
    }
  }

  if (inStockOnly) {
    where.stock = { gt: 0 };
  }

  let orderBy: Prisma.ProductOrderByWithRelationInput = { createdAt: "desc" };
  if (sortKey === "price_asc") {
    orderBy = { price: "asc" };
  } else if (sortKey === "price_desc") {
    orderBy = { price: "desc" };
  } else if (sortKey === "newest") {
    orderBy = { createdAt: "desc" };
  } else {
    orderBy = { createdAt: "desc" };
  }

  const page = Math.max(parseInt(String(params.page || "1"), 10) || 1, 1);
  const rawLimit = params.limit;
  let limit = 48;
  if (rawLimit === "all") {
    limit = 5000;
  } else if (rawLimit) {
    const parsed = parseInt(String(rawLimit), 10);
    if (!isNaN(parsed) && parsed > 0) limit = Math.min(parsed, 5000);
  }
  const skip = (page - 1) * limit;

  return {
    where,
    orderBy,
    take: limit,
    skip,
    page,
    limit,
  };
}
