import prisma from "@/lib/db";
import { ProductStatus } from "@prisma/client";
import { getDepartmentForCategory } from "@/lib/taxonomy";
import { normalizeCategoryName } from "@/lib/categories";
import { findCatalogJsonProductById, getCatalogJsonProducts } from "@/lib/catalog-json";
import { getDeletedProductIds, getDeletedProductCount } from "@/lib/deleted-products";
import { isDeprecatedProductId } from "@/lib/product-redirects";
import { NormalizedProduct } from "@/lib/product-filters";
import { normalizeProductTitle } from "@/lib/product-title";
import { invalidateSearchVocabCache } from "@/lib/search";
import {
  normalizeProductBasePriceToINR,
  normalizeProductMrpToINR,
} from "@/lib/pricing";
import { resolveAvailabilityMeta } from "@/lib/availability";
import {
  extractPackagingUnitFromProduct,
  resolveProductVariantsAndUnit,
} from "@/lib/variants";

export interface CatalogFacets {
  departments: Record<string, number>;
  categories: Record<string, number>;
  disciplines: Record<string, number>;
}

// Process-wide base catalog singleton on globalThis so separate Next.js route chunks
// share one normalized array and facet map instead of duplicating 7,400+ items.
const globalForBaseCatalog = globalThis as unknown as {
  __ekoraCatalogBaseCache?: {
    catalog: NormalizedProduct[];
    facets: CatalogFacets;
  };
};

// DB overlay cache stored on globalThis so /api/* route handlers and /shop Server Components
// share the same cache & invalidation state across Next.js route chunks.
const globalForCatalogCache = globalThis as unknown as {
  __ekoraCatalogDbCache?: {
    rows: any[] | null;
    unpublishedIds: Set<string> | null;
    mergedCatalog: NormalizedProduct[] | null;
    mergedById: Map<string, NormalizedProduct> | null;
    mergedFacets: CatalogFacets | null;
    at: number;
    dbStamp: string | null;
    lastStampCheckAt: number;
    epoch: number;
    inflight: Promise<{ rows: any[]; unpublishedIds: Set<string> }> | null;
    swrPromise: Promise<void> | null;
  };
};

function getDbCacheState() {
  if (!globalForCatalogCache.__ekoraCatalogDbCache) {
    globalForCatalogCache.__ekoraCatalogDbCache = {
      rows: null,
      unpublishedIds: null,
      mergedCatalog: null,
      mergedById: null,
      mergedFacets: null,
      at: 0,
      dbStamp: null,
      lastStampCheckAt: 0,
      epoch: 0,
      inflight: null,
      swrPromise: null,
    };
  }
  return globalForCatalogCache.__ekoraCatalogDbCache;
}

export function invalidateCatalogCache() {
  const state = getDbCacheState();
  state.rows = null;
  state.unpublishedIds = null;
  state.mergedCatalog = null;
  state.mergedById = null;
  state.mergedFacets = null;
  state.at = 0;
  state.dbStamp = null;
  state.lastStampCheckAt = 0;
  state.epoch += 1;
  state.inflight = null;
  state.swrPromise = null;
  invalidateSearchVocabCache();
}

/**
 * Safely triggers on-demand ISR revalidation for product pages and /shop after
 * inventory changes (checkout, restoration, reconciliation) without breaking non-Next test runners.
 */
export async function revalidateCatalogProductPaths(productIds: string[]) {
  if (!Array.isArray(productIds) || productIds.length === 0) return;
  try {
    const { revalidatePath } = await import("next/cache");
    revalidatePath("/shop");
    const uniqueIds = Array.from(new Set(productIds.map((id) => String(id)).filter(Boolean))).slice(0, 25);
    for (const id of uniqueIds) {
      revalidatePath(`/products/${id}`);
    }
  } catch {
    // No-op outside Next.js request/server runtime (e.g. Vitest)
  }
}

const DB_STAMP_CHECK_INTERVAL_MS = 2000;

async function fetchCatalogDbStamp(): Promise<string | null> {
  if (typeof prisma.product?.aggregate !== "function") return null;
  try {
    const [agg, deletedCount] = await Promise.race([
      Promise.all([
        prisma.product.aggregate({
          _max: { updatedAt: true },
          _count: { _all: true },
        }),
        getDeletedProductCount(),
      ]),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("stamp timeout")), 1500)),
    ]);
    const maxTs = agg?._max?.updatedAt ? new Date(agg._max.updatedAt).getTime() : 0;
    const count = agg?._count?._all ?? 0;
    return `${maxTs}:${count}:${deletedCount}`;
  } catch {
    return null;
  }
}

async function isCatalogCacheStaleAcrossWorkers(): Promise<boolean> {
  const state = getDbCacheState();
  const now = Date.now();
  if (now - state.lastStampCheckAt < DB_STAMP_CHECK_INTERVAL_MS) {
    return false;
  }
  state.lastStampCheckAt = now;
  const liveStamp = await fetchCatalogDbStamp();
  if (!liveStamp) return false;
  if (!state.dbStamp) {
    state.dbStamp = liveStamp;
    return false;
  }
  if (liveStamp !== state.dbStamp) {
    invalidateCatalogCache();
    const refreshed = getDbCacheState();
    refreshed.dbStamp = liveStamp;
    refreshed.lastStampCheckAt = now;
    return true;
  }
  return false;
}

export function normalizeProductCore(text: string): string {
  // Only split on pipe ("|") SEO subtitles — never strip em-dash ("—") or en-dash ("–"),
  // which carry distinct product types/designs (e.g., Reed vs Car vs Attar blends, UV sticker designs).
  const base = (text || "").split("|")[0].toUpperCase();
  return base
    .replace(/\b(VEDINI|JINDEAL|LYBA|EKORA\s*BAZAAR|EKORA)\b/g, "")
    .replace(/\b(WITH\s+MARKINGS|WITH\s+JUG\s+BEAKER\s+MARKINGS|WITH\s+BEAKER\s+MARKINGS)\b/g, "")
    .replace(/\b(FOR\s+DIY\s+CANDLE\s+MAKING|FOR\s+CANDLE\s+MAKING|FOR\s+SOAP\s+MAKING|FOR\s+RESIN\s+ART)\b/g, "")
    .replace(/[^A-Z0-9]/g, "");
}

export function getSingletonCatalog(): { catalog: NormalizedProduct[]; facets: CatalogFacets } {
  if (globalForBaseCatalog.__ekoraCatalogBaseCache) {
    return globalForBaseCatalog.__ekoraCatalogBaseCache;
  }

  const deptCounts: Record<string, number> = {};
  const catCounts: Record<string, number> = {};
  const discCounts: Record<string, number> = {};
  const seenCores = new Set<string>();

  const catalog: NormalizedProduct[] = [];

  for (const p of (getCatalogJsonProducts() as any[])) {
    if (isDeprecatedProductId(String(p.id))) continue;
    const rawName = normalizeProductTitle(p.name || p.title || "Untitled Product");
    const core = normalizeProductCore(rawName);
    if (core.length >= 8) {
      if (seenCores.has(core)) continue;
      seenCores.add(core);
    }

    let priceVal = typeof p.price === "number" ? p.price : parseFloat(p.price || "0");
    if (isNaN(priceVal) || priceVal < 0) priceVal = 0;
    
    const isQuoteOnly = p.isQuoteOnly === true || priceVal === 0 || p.inStock === false;
    const category = normalizeCategoryName(p.category) || "General Silicone Moulds";
    const department = p.department || getDepartmentForCategory(category) || "Precision Studio Moulds";
    const disciplines = Array.isArray(p.disciplines) ? p.disciplines : [];

    deptCounts[department] = (deptCounts[department] || 0) + 1;
    catCounts[category] = (catCounts[category] || 0) + 1;
    if (category === "Skin Safe Fragrances") {
      catCounts["Fragrance Oils"] = (catCounts["Fragrance Oils"] || 0) + 1;
    }
    disciplines.forEach((d: string) => {
      discCounts[d] = (discCounts[d] || 0) + 1;
    });

    const tagsArr = Array.isArray(p.tags) ? p.tags : [];
    const desc = p.description || "";
    const searchText = `${rawName} ${category} ${department} ${tagsArr.join(' ')} ${desc} ${p.id}`.toLowerCase();

    catalog.push({
      id: String(p.id),
      name: rawName,
      category,
      department,
      disciplines,
      price: priceVal,
      image: p.image || p.imageUrl || "/og-image.jpg",
      inStock: p.inStock !== false && !isQuoteOnly,
      bulkDiscountAvailable: false,
      maxDiscount: 0,
      description: desc,
      tags: tagsArr,
      packagingUnit: extractPackagingUnitFromProduct(null, p, Array.isArray(p.variants) ? p.variants : []),
      tiers: [],
      variants: Array.isArray(p.variants) ? p.variants : [],
      isQuoteOnly,
      _isNormalized: true,
      _searchText: searchText
    } as any);
  }

  globalForBaseCatalog.__ekoraCatalogBaseCache = {
    catalog,
    facets: { departments: deptCounts, categories: catCounts, disciplines: discCounts },
  };

  return globalForBaseCatalog.__ekoraCatalogBaseCache;
}

function normalizeJsonProductFast(p: Record<string, unknown>): NormalizedProduct {
  const rawName = normalizeProductTitle(String(p.name || p.title || "Untitled Product"));
  let priceVal = typeof p.price === "number" ? p.price : parseFloat(String(p.price || "0"));
  if (isNaN(priceVal) || priceVal < 0) priceVal = 0;
  const isQuoteOnly = p.isQuoteOnly === true || priceVal === 0 || p.inStock === false;
  const category = normalizeCategoryName(p.category as string) || "General Silicone Moulds";
  const department = (p.department as string) || getDepartmentForCategory(category) || "Precision Studio Moulds";
  const variants = Array.isArray(p.variants) ? p.variants : [];
  const tiers: NormalizedProduct["tiers"] = [];

  return {
    id: String(p.id),
    name: rawName,
    category,
    department,
    disciplines: Array.isArray(p.disciplines) ? (p.disciplines as string[]) : [],
    price: priceVal,
    image: String(p.image || p.imageUrl || "/og-image.jpg"),
    inStock: p.inStock !== false && !isQuoteOnly,
    bulkDiscountAvailable: false,
    maxDiscount: 0,
    description: String(p.description || ""),
    tags: Array.isArray(p.tags) ? (p.tags as string[]) : [],
    packagingUnit: extractPackagingUnitFromProduct(null, p, variants),
    tiers,
    variants,
    isQuoteOnly,
  } as NormalizedProduct;
}

const DEFAULT_CATALOG_CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutes
const CATALOG_CACHE_TTL_MS = Math.max(
  15 * 60 * 1000,
  Number(process.env.CATALOG_CACHE_TTL_MS) || DEFAULT_CATALOG_CACHE_TTL_MS
);
const CATALOG_FALLBACK_COOLDOWN_MS = 60 * 1000; // 60s retry cooldown on DB failure/timeout

/**
 * Fetches only the requested product IDs (plus any linked JSON variant IDs) without
 * scanning or merging the entire 2,000+ item catalog. Used by the homepage trending section.
 */
export async function getCatalogProductsByIds(ids: string[]): Promise<NormalizedProduct[]> {
  const targetIds = Array.from(new Set(ids.map((id) => String(id))));
  if (targetIds.length === 0) return [];

  const dbCache = getDbCacheState();
  const now = Date.now();
  if (dbCache.mergedCatalog) {
    const stale = await isCatalogCacheStaleAcrossWorkers();
    if (!stale && (now - dbCache.at <= CATALOG_CACHE_TTL_MS || dbCache.inflight)) {
      if (!dbCache.mergedById) {
        dbCache.mergedById = new Map(dbCache.mergedCatalog.map((p) => [String(p.id), p]));
      }
      return targetIds.map((id) => dbCache.mergedById!.get(id)).filter((p): p is NormalizedProduct => Boolean(p));
    }
    if (!stale) {
      void getUnifiedCatalog().catch(() => {});
      if (!dbCache.mergedById) {
        dbCache.mergedById = new Map(dbCache.mergedCatalog.map((p) => [String(p.id), p]));
      }
      return targetIds.map((id) => dbCache.mergedById!.get(id)).filter((p): p is NormalizedProduct => Boolean(p));
    }
  }

  const jsonItemsById = new Map<string, Record<string, unknown>>();
  const linkedVariantIds = new Set<string>();
  for (const id of targetIds) {
    const item = findCatalogJsonProductById(id);
    if (item) {
      jsonItemsById.set(id, item);
      if (Array.isArray(item.variants)) {
        for (const v of item.variants as Array<Record<string, unknown>>) {
          if (v?.id) linkedVariantIds.add(String(v.id));
        }
      }
    }
  }

  const queryIds = Array.from(new Set([...targetIds, ...linkedVariantIds]));
  const dbMap = new Map<string, any>();

  try {
    const timeoutMs = process.env.NEXT_PHASE === "phase-production-build" ? 2000 : 5000;
    const rows = await Promise.race([
      prisma.product.findMany({
        where: { id: { in: queryIds } },
        select: {
          id: true,
          title: true,
          description: true,
          price: true,
          customerPrice: true,
          mrp: true,
          moq: true,
          displayAlias: true,
          imageUrl: true,
          images: true,
          category: true,
          stock: true,
          status: true,
          isActive: true,
          source: true,
          adminManaged: true,
          wholesaleTiers: true,
          sellerId: true,
          categoryRef: { select: { name: true } },
          seller: { select: { accountStatus: true } },
        },
      }),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("DB timeout")), timeoutMs)),
    ]);

    for (const row of rows || []) {
      dbMap.set(String(row.id), row);
    }
  } catch {
    // Graceful fallback to JSON catalog items
  }

  const deletedIds = await getDeletedProductIds();
  const results: NormalizedProduct[] = [];
  for (const id of targetIds) {
    if (deletedIds.has(id)) continue;
    const dbRow = dbMap.get(id);
    const jsonItem = jsonItemsById.get(id) || null;

    if (dbRow) {
      const isPublishedAndActive =
        dbRow.status === ProductStatus.PUBLISHED &&
        dbRow.isActive !== false &&
        (!dbRow.sellerId || dbRow.seller?.accountStatus === "ACTIVE");
      if (!isPublishedAndActive) continue;

      const effectivePriceINR = normalizeProductBasePriceToINR(dbRow);
      const mrpINR = normalizeProductMrpToINR(dbRow);
      const cat = dbRow.categoryRef?.name || normalizeCategoryName(dbRow.category) || String(jsonItem?.category || "General Silicone Moulds");
      const dept = getDepartmentForCategory(cat) || String(jsonItem?.department || "Precision Studio Moulds");
      const availMeta = resolveAvailabilityMeta({
        id,
        category: cat,
        stock: dbRow.stock,
        inStock: dbRow.stock > 0,
        price: effectivePriceINR,
        isQuoteOnly: effectivePriceINR <= 0,
      });
      const isQuoteOnly = availMeta.status === "QUOTE_ONLY" || effectivePriceINR <= 0;
      const title = normalizeProductTitle(dbRow.title || String(jsonItem?.name || jsonItem?.title || "Untitled Product"));
      const dbImages = Array.isArray(dbRow.images) ? dbRow.images.filter(Boolean) : [];
      const image = dbRow.imageUrl || dbImages[0] || String(jsonItem?.image || "/og-image.jpg");

      const {
        tiers: resolvedTiers,
        variants: resolvedVariants,
        packagingUnit,
      } = resolveProductVariantsAndUnit({
        product: dbRow as Record<string, unknown>,
        catalogItem: jsonItem,
        variantDbMap: dbMap as unknown as Map<string, Record<string, unknown>>,
      });
      const tiers = isQuoteOnly ? [] : resolvedTiers;

      results.push({
        id,
        name: title,
        displayAlias: (dbRow as any).displayAlias ?? (jsonItem?.displayAlias as string | undefined) ?? null,
        availabilityStatus: availMeta.status,
        availabilityReason: availMeta.reason,
        category: cat,
        department: dept,
        disciplines: Array.isArray(jsonItem?.disciplines) ? (jsonItem.disciplines as string[]) : [],
        price: effectivePriceINR,
        mrp: mrpINR,
        image,
        inStock: availMeta.isPurchasable,
        bulkDiscountAvailable: false,
        maxDiscount: 0,
        description: dbRow.description || String(jsonItem?.description || ""),
        tags: Array.isArray(jsonItem?.tags) ? (jsonItem.tags as string[]) : [],
        packagingUnit,
        tiers: [],
        variants: resolvedVariants as unknown as NormalizedProduct['variants'],
        isQuoteOnly: availMeta.status === "QUOTE_ONLY" || effectivePriceINR <= 0,
      } as NormalizedProduct);
    } else if (jsonItem) {
      results.push(normalizeJsonProductFast(jsonItem));
    }
  }

  return results;
}

async function fetchCatalogSnapshotFromDb(_baseCatalogIds: string[]): Promise<{ rows: any[]; unpublishedIds: Set<string> }> {
  const dbCache = getDbCacheState();
  if (!dbCache.inflight) {
    const timeoutMs = process.env.NEXT_PHASE === "phase-production-build" ? 2000 : 10000;
    dbCache.inflight = Promise.race([
      (async () => {
        const [pubRows, nonPubRows, deletedIds] = await Promise.all([
          prisma.product.findMany({
            where: {
              status: ProductStatus.PUBLISHED,
              isActive: true,
            },
            select: {
              id: true,
              title: true,
              price: true,
              customerPrice: true,
              mrp: true,
              moq: true,
              displayAlias: true,
              imageUrl: true,
              category: true,
              stock: true,
              status: true,
              isActive: true,
              source: true,
              adminManaged: true,
              wholesaleTiers: true,
              sellerId: true,
              categoryRef: { select: { name: true } },
              seller: { select: { accountStatus: true } },
            },
          }),
          prisma.product.findMany({
            where: {
              OR: [{ status: { not: ProductStatus.PUBLISHED } }, { isActive: false }],
            },
            select: { id: true },
          }),
          getDeletedProductIds(),
        ]);
        const unpubSet = new Set<string>(deletedIds);
        for (const row of nonPubRows || []) {
          if (row?.id) {
            unpubSet.add(String(row.id));
          }
        }
        return { rows: pubRows || [], unpublishedIds: unpubSet };
      })(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("DB timeout")), timeoutMs)
      ),
    ]).finally(() => {
      dbCache.inflight = null;
    });
  }
  return dbCache.inflight;
}

function buildMergedCatalogSnapshot(
  baseCatalog: NormalizedProduct[],
  dbRows: any[],
  unpublishedIds: Set<string>
): { catalog: NormalizedProduct[]; facets: CatalogFacets } {
  const dbMap = new Map<string, any>();
  for (const row of dbRows) {
    dbMap.set(String(row.id), row);
  }

  const baseIds = new Set<string>();
  const seenCores = new Set<string>();
  const mergedIdxByCore = new Map<string, number>();
  const mergedBaseCatalog: NormalizedProduct[] = [];

  for (const baseProd of baseCatalog) {
    const idStr = String(baseProd.id);
    baseIds.add(idStr);
    if (unpublishedIds.has(idStr) || isDeprecatedProductId(idStr)) {
      continue;
    }
    const dbRow = dbMap.get(idStr);

    if (!dbRow) {
      const core = normalizeProductCore(baseProd.name);
      if (core.length >= 8) {
        const prevIdx = mergedIdxByCore.get(core);
        if (prevIdx !== undefined) {
          if (!baseProd.inStock || baseProd.isQuoteOnly) {
            mergedBaseCatalog[prevIdx] = {
              ...mergedBaseCatalog[prevIdx],
              inStock: false,
              isQuoteOnly: true,
              tiers: [],
            };
          }
          continue;
        }
        seenCores.add(core);
        mergedIdxByCore.set(core, mergedBaseCatalog.length);
      }
      mergedBaseCatalog.push(baseProd);
      continue;
    }

    const isPublishedAndActive =
      dbRow.status === ProductStatus.PUBLISHED &&
      dbRow.isActive !== false &&
      (!dbRow.sellerId || dbRow.seller?.accountStatus === "ACTIVE");

    if (!isPublishedAndActive) {
      continue;
    }

    const effectivePriceINR = normalizeProductBasePriceToINR(dbRow);
    const mrpINR = normalizeProductMrpToINR(dbRow);
    const cat = dbRow.categoryRef?.name || normalizeCategoryName(dbRow.category) || baseProd.category;
    const dept = getDepartmentForCategory(cat) || baseProd.department || "Precision Studio Moulds";
    const availMeta = resolveAvailabilityMeta({
      id: idStr,
      category: cat,
      stock: dbRow.stock,
      inStock: dbRow.stock > 0,
      price: effectivePriceINR,
      isQuoteOnly: effectivePriceINR <= 0,
    });
    const isQuoteOnly = availMeta.status === "QUOTE_ONLY" || effectivePriceINR <= 0;
    const desc = baseProd.description || "";
    const title = normalizeProductTitle(dbRow.title || baseProd.name);
    const image = dbRow.imageUrl || baseProd.image;

    const {
      tiers: resolvedTiers,
      variants: resolvedVariants,
      packagingUnit,
    } = resolveProductVariantsAndUnit({
      product: dbRow as Record<string, unknown>,
      catalogItem: baseProd as unknown as Record<string, unknown>,
      variantDbMap: dbMap as unknown as Map<string, Record<string, unknown>>,
    });
    const tiers = isQuoteOnly ? [] : resolvedTiers;

    const tagsArr = Array.isArray(baseProd.tags) ? baseProd.tags : [];
    const searchText = `${title} ${cat} ${dept} ${tagsArr.join(" ")} ${desc} ${idStr}`.toLowerCase();

    const core = normalizeProductCore(title);
    if (core.length >= 8) {
      const prevIdx = mergedIdxByCore.get(core);
      if (prevIdx !== undefined) {
        if (dbRow.stock <= 0 || isQuoteOnly) {
          mergedBaseCatalog[prevIdx] = {
            ...mergedBaseCatalog[prevIdx],
            inStock: false,
            isQuoteOnly: true,
            tiers: [],
          };
        }
        continue;
      }
      seenCores.add(core);
      mergedIdxByCore.set(core, mergedBaseCatalog.length);
    }

    mergedBaseCatalog.push({
      ...baseProd,
      name: title,
      displayAlias: (dbRow as any).displayAlias ?? baseProd.displayAlias ?? null,
      availabilityStatus: availMeta.status,
      availabilityReason: availMeta.reason,
      category: cat,
      department: dept,
      price: effectivePriceINR,
      mrp: mrpINR,
      image,
      inStock: availMeta.isPurchasable,
      bulkDiscountAvailable: false,
      description: desc,
      packagingUnit,
      tiers: [],
      variants: resolvedVariants,
      isQuoteOnly,
      _isNormalized: true,
      _searchText: searchText,
    } as any);
  }

  // Sort extra DB products so out-of-stock truth, adminManaged, and numeric canonical IDs win deduplication
  const sortedExtraCandidates = [...dbRows].sort((a, b) => {
    const scoreA = (a.adminManaged ? 4 : 0) + (Number(a.stock) <= 0 ? 2 : 0) + (/^\d+$/.test(String(a.id)) ? 1 : 0);
    const scoreB = (b.adminManaged ? 4 : 0) + (Number(b.stock) <= 0 ? 2 : 0) + (/^\d+$/.test(String(b.id)) ? 1 : 0);
    return scoreB - scoreA;
  });

  const extraDbProducts: NormalizedProduct[] = [];
  for (const p of sortedExtraCandidates) {
    const idStr = String(p.id);
    if (baseIds.has(idStr) || unpublishedIds.has(idStr) || isDeprecatedProductId(idStr)) continue;
    const isPublishedAndActive =
      p.status === ProductStatus.PUBLISHED &&
      p.isActive !== false &&
      (!p.sellerId || p.seller?.accountStatus === "ACTIVE");
    if (!isPublishedAndActive) continue;

    if (
      !p.sellerId &&
      p.source !== "ADMIN" &&
      p.source !== "SCRAPER" &&
      p.source !== "SELLER" &&
      p.source !== "CATALOG" &&
      p.source !== "EKORA_OFFICIAL" &&
      !p.adminManaged
    ) {
      continue;
    }

    const normalizedTitle = normalizeProductTitle(p.title);
    const core = normalizeProductCore(normalizedTitle);
    if (core.length >= 8) {
      if (seenCores.has(core)) continue;
      seenCores.add(core);
    }
    const effectivePriceINR = normalizeProductBasePriceToINR(p);
    const mrpINR = normalizeProductMrpToINR(p);
    const cat = p.categoryRef?.name || normalizeCategoryName(p.category) || "General Silicone Moulds";
    const dept = getDepartmentForCategory(cat) || "Precision Studio Moulds";
    const availMeta = resolveAvailabilityMeta({
      id: idStr,
      category: cat,
      stock: p.stock,
      inStock: p.stock > 0,
      price: effectivePriceINR,
      isQuoteOnly: effectivePriceINR <= 0,
    });
    const isQuoteOnly = availMeta.status === "QUOTE_ONLY" || effectivePriceINR <= 0;
    const desc = "";
    const searchText = `${normalizedTitle} ${cat} ${dept} ${idStr}`.toLowerCase();
    const image = p.imageUrl || "/og-image.jpg";
    const {
      tiers: resolvedExtraTiers,
      variants: resolvedExtraVariants,
      packagingUnit: extraPackagingUnit,
    } = resolveProductVariantsAndUnit({
      product: p as Record<string, unknown>,
      catalogItem: null,
    });
    const tiers = isQuoteOnly ? [] : resolvedExtraTiers;

    extraDbProducts.push({
      id: idStr,
      name: normalizedTitle,
      displayAlias: (p as any).displayAlias ?? null,
      availabilityStatus: availMeta.status,
      availabilityReason: availMeta.reason,
      category: cat,
      department: dept,
      disciplines: [],
      price: effectivePriceINR,
      mrp: mrpINR,
      image,
      inStock: availMeta.isPurchasable,
      bulkDiscountAvailable: false,
      maxDiscount: 0,
      description: desc,
      tags: [],
      packagingUnit: extraPackagingUnit,
      tiers: [],
      variants: resolvedExtraVariants,
      isQuoteOnly,
      _isNormalized: true,
      _searchText: searchText,
    } as any);
  }

  const mergedCatalog = [...extraDbProducts, ...mergedBaseCatalog];
  const deptCounts: Record<string, number> = {};
  const catCounts: Record<string, number> = {};
  const discCounts: Record<string, number> = {};
  for (const item of mergedCatalog) {
    if (item.department) deptCounts[item.department] = (deptCounts[item.department] || 0) + 1;
    if (item.category) catCounts[item.category] = (catCounts[item.category] || 0) + 1;
    if (Array.isArray(item.disciplines)) {
      for (const d of item.disciplines) {
        discCounts[d] = (discCounts[d] || 0) + 1;
      }
    }
  }

  return {
    catalog: mergedCatalog,
    facets: {
      departments: deptCounts,
      categories: catCounts,
      disciplines: discCounts,
    },
  };
}

export async function getUnifiedCatalog(): Promise<{ catalog: NormalizedProduct[]; facets: CatalogFacets }> {
  const dbCache = getDbCacheState();
  const now = Date.now();
  const { catalog: baseCatalog, facets: baseFacets } = getSingletonCatalog();
  const baseCatalogIds = baseCatalog.map((p) => String(p.id));

  // Cross-worker freshness guard: invalidate in-memory catalog immediately if Product updatedAt/count changed
  if (dbCache.mergedCatalog && dbCache.mergedFacets) {
    const stale = await isCatalogCacheStaleAcrossWorkers();
    if (!stale && now - dbCache.at <= CATALOG_CACHE_TTL_MS) {
      return { catalog: dbCache.mergedCatalog, facets: dbCache.mergedFacets };
    }
  }

  // Warm stale-while-revalidate path: deduplicate background refresh and commit atomically
  // only if no explicit invalidation occurred while the DB fetch was in flight.
  if (dbCache.mergedCatalog && dbCache.mergedFacets) {
    if (!dbCache.swrPromise) {
      const startEpoch = dbCache.epoch;
      dbCache.swrPromise = (async () => {
        try {
          const fetched = await fetchCatalogSnapshotFromDb(baseCatalogIds);
          if (fetched && Array.isArray(fetched.rows) && dbCache.epoch === startEpoch) {
            const next = buildMergedCatalogSnapshot(baseCatalog, fetched.rows, fetched.unpublishedIds);
            if (dbCache.epoch === startEpoch) {
              dbCache.mergedCatalog = next.catalog;
              dbCache.mergedById = new Map(next.catalog.map((p) => [String(p.id), p]));
              dbCache.mergedFacets = next.facets;
              // Free raw DB snapshot rows once mergedCatalog is committed
              dbCache.rows = null;
              dbCache.unpublishedIds = null;
              dbCache.at = Date.now();
            }
          }
        } catch {
          // Keep serving last known good catalog snapshot with a 60s retry cooldown
          if (dbCache.epoch === startEpoch) {
            dbCache.at = Date.now() - CATALOG_CACHE_TTL_MS + CATALOG_FALLBACK_COOLDOWN_MS;
          }
        } finally {
          dbCache.swrPromise = null;
        }
      })();
    }
    return { catalog: dbCache.mergedCatalog, facets: dbCache.mergedFacets };
  }

  let dbRows: any[] = [];
  let unpublishedIds = new Set<string>();
  let fetchFailed = false;
  const coldEpoch = dbCache.epoch;

  if (!dbCache.rows || !dbCache.unpublishedIds || now - dbCache.at > CATALOG_CACHE_TTL_MS) {
    try {
      const fetched = await fetchCatalogSnapshotFromDb(baseCatalogIds);

      if (fetched && Array.isArray(fetched.rows)) {
        dbRows = fetched.rows;
        unpublishedIds = fetched.unpublishedIds;
        if (dbCache.epoch === coldEpoch) {
          dbCache.rows = dbRows;
          dbCache.unpublishedIds = unpublishedIds;
          dbCache.mergedCatalog = null;
          dbCache.mergedFacets = null;
          dbCache.at = Date.now();
        }
      }
    } catch (_err) {
      fetchFailed = true;
      if (dbCache.epoch === coldEpoch) {
        dbCache.at = Date.now() - CATALOG_CACHE_TTL_MS + CATALOG_FALLBACK_COOLDOWN_MS;
      }
      if (dbCache.mergedCatalog && dbCache.mergedFacets) {
        return { catalog: dbCache.mergedCatalog, facets: dbCache.mergedFacets };
      }
      if (dbCache.rows && dbCache.unpublishedIds) {
        dbRows = dbCache.rows;
        unpublishedIds = dbCache.unpublishedIds;
      }
    }
  } else {
    dbRows = dbCache.rows;
    unpublishedIds = dbCache.unpublishedIds;
  }

  if (dbRows.length === 0 && unpublishedIds.size === 0) {
    const fallbackCatalog = [...baseCatalog];
    if (dbCache.epoch === coldEpoch && (fetchFailed || dbCache.at === 0)) {
      dbCache.mergedCatalog = fallbackCatalog;
      dbCache.mergedById = new Map(fallbackCatalog.map((p) => [String(p.id), p]));
      dbCache.mergedFacets = baseFacets;
      dbCache.rows = null;
      dbCache.unpublishedIds = null;
      dbCache.at = Date.now() - CATALOG_CACHE_TTL_MS + CATALOG_FALLBACK_COOLDOWN_MS;
    }
    return { catalog: fallbackCatalog, facets: baseFacets };
  }

  const built = buildMergedCatalogSnapshot(baseCatalog, dbRows, unpublishedIds);
  if (dbCache.epoch === coldEpoch) {
    dbCache.mergedCatalog = built.catalog;
    dbCache.mergedById = new Map(built.catalog.map((p) => [String(p.id), p]));
    dbCache.mergedFacets = built.facets;
    // Free raw DB snapshot rows once mergedCatalog is built
    dbCache.rows = null;
    dbCache.unpublishedIds = null;
    dbCache.lastStampCheckAt = Date.now();
    if (!dbCache.dbStamp) {
      dbCache.dbStamp = await fetchCatalogDbStamp();
    }
  }

  return built;
}
