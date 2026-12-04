import prisma from "@/lib/db";
import { ProductStatus } from "@prisma/client";
import { getDepartmentForCategory } from "@/lib/taxonomy";
import { normalizeCategoryName } from "@/lib/categories";
import catalogProducts from "@/lib/data/products.json";
import { NormalizedProduct } from "@/lib/product-filters";
import { normalizeProductTitle } from "@/lib/product-title";
import {
  normalizeProductBasePriceToINR,
  normalizeProductMrpToINR,
} from "@/lib/pricing";
import {
  extractPackagingUnitFromProduct,
  resolveProductVariantsAndUnit,
} from "@/lib/variants";

export interface CatalogFacets {
  departments: Record<string, number>;
  categories: Record<string, number>;
  disciplines: Record<string, number>;
}

// Module-Level In-Memory Singleton: parsed once across warm serverless invocations
let cachedCatalog: NormalizedProduct[] | null = null;
let cachedFacets: CatalogFacets | null = null;

// DB overlay cache stored on globalThis so /api/* route handlers and /shop Server Components
// share the same cache & invalidation state across Next.js route chunks.
const globalForCatalogCache = globalThis as unknown as {
  __ekoraCatalogDbCache?: {
    rows: any[] | null;
    unpublishedIds: Set<string> | null;
    at: number;
    inflight: Promise<{ rows: any[]; unpublishedIds: Set<string> }> | null;
  };
};

function getDbCacheState() {
  if (!globalForCatalogCache.__ekoraCatalogDbCache) {
    globalForCatalogCache.__ekoraCatalogDbCache = {
      rows: null,
      unpublishedIds: null,
      at: 0,
      inflight: null,
    };
  }
  return globalForCatalogCache.__ekoraCatalogDbCache;
}

export function invalidateCatalogCache() {
  const state = getDbCacheState();
  state.rows = null;
  state.unpublishedIds = null;
  state.at = 0;
  state.inflight = null;
}

export function normalizeProductCore(text: string): string {
  const base = (text || "").split(/[|—–]/)[0].toUpperCase();
  return base
    .replace(/\b(VEDINI|JINDEAL|LYBA|EKORA\s*BAZAAR|EKORA)\b/g, "")
    .replace(/\b(WITH\s+MARKINGS|WITH\s+JUG\s+BEAKER\s+MARKINGS|WITH\s+BEAKER\s+MARKINGS)\b/g, "")
    .replace(/\b(FOR\s+DIY\s+CANDLE\s+MAKING|FOR\s+CANDLE\s+MAKING|FOR\s+SOAP\s+MAKING|FOR\s+RESIN\s+ART)\b/g, "")
    .replace(/[^A-Z0-9]/g, "");
}

export function getSingletonCatalog(): { catalog: NormalizedProduct[]; facets: CatalogFacets } {
  if (cachedCatalog && cachedFacets) {
    return { catalog: cachedCatalog, facets: cachedFacets };
  }

  const deptCounts: Record<string, number> = {};
  const catCounts: Record<string, number> = {};
  const discCounts: Record<string, number> = {};
  const seenCores = new Set<string>();

  const catalog: NormalizedProduct[] = [];

  for (const p of (catalogProducts as any[])) {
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
      bulkDiscountAvailable: isQuoteOnly ? false : (p.bulkDiscountAvailable ?? (Array.isArray(p.tiers) && p.tiers.length > 1)),
      maxDiscount: isQuoteOnly ? 0 : (p.maxDiscount ?? 0),
      description: desc,
      tags: tagsArr,
      packagingUnit: extractPackagingUnitFromProduct(null, p, Array.isArray(p.variants) ? p.variants : []),
      tiers: isQuoteOnly ? [] : (Array.isArray(p.tiers) ? p.tiers : []),
      variants: Array.isArray(p.variants) ? p.variants : [],
      isQuoteOnly,
      _isNormalized: true,
      _searchText: searchText
    } as any);
  }

  cachedCatalog = catalog;
  cachedFacets = { departments: deptCounts, categories: catCounts, disciplines: discCounts };

  return { catalog: cachedCatalog, facets: cachedFacets };
}

export async function getUnifiedCatalog(): Promise<{ catalog: NormalizedProduct[]; facets: CatalogFacets }> {
  const { catalog: baseCatalog, facets: baseFacets } = getSingletonCatalog();
  const now = Date.now();
  let dbRows: any[] = [];
  let unpublishedIds = new Set<string>();

  const dbCache = getDbCacheState();

  if (!dbCache.rows || !dbCache.unpublishedIds || now - dbCache.at > 60_000) {
    try {
      if (!dbCache.inflight) {
        const timeoutMs = process.env.NEXT_PHASE === "phase-production-build" ? 2000 : 12000;
        dbCache.inflight = Promise.race([
          Promise.all([
            prisma.product.findMany({
              where: {
                status: ProductStatus.PUBLISHED,
                isActive: true,
              },
              select: {
                id: true,
                title: true,
                description: true,
                price: true,
                customerPrice: true,
                mrp: true,
                moq: true,
                imageUrl: true,
                images: true,
                tags: true,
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
              orderBy: { updatedAt: "desc" },
            }),
            prisma.product.findMany({
              where: {
                OR: [{ status: { not: ProductStatus.PUBLISHED } }, { isActive: false }],
              },
              select: { id: true, status: true, isActive: true },
            }),
          ]).then(([pubRows, nonPubRows]) => {
            const unpubSet = new Set<string>();
            for (const row of nonPubRows || []) {
              if (row && (row.status !== ProductStatus.PUBLISHED || row.isActive === false)) {
                unpubSet.add(String(row.id));
              }
            }
            return { rows: pubRows || [], unpublishedIds: unpubSet };
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error("DB timeout")), timeoutMs)
          ),
        ]).finally(() => {
          dbCache.inflight = null;
        });
      }

      const fetched = await dbCache.inflight;

      if (fetched && Array.isArray(fetched.rows)) {
        dbRows = fetched.rows;
        unpublishedIds = fetched.unpublishedIds;
        dbCache.rows = dbRows;
        dbCache.unpublishedIds = unpublishedIds;
        dbCache.at = Date.now();
      }
    } catch (_err) {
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
    return { catalog: [...baseCatalog], facets: baseFacets };
  }

  const dbMap = new Map<string, any>();
  for (const row of dbRows) {
    dbMap.set(String(row.id), row);
  }

  const baseIds = new Set<string>();
  const mergedBaseCatalog: NormalizedProduct[] = [];

  for (const baseProd of baseCatalog) {
    const idStr = String(baseProd.id);
    baseIds.add(idStr);
    if (unpublishedIds.has(idStr)) {
      // Excluded from storefront when unpublished or deactivated by admin
      continue;
    }
    const dbRow = dbMap.get(idStr);

    if (!dbRow) {
      mergedBaseCatalog.push(baseProd);
      continue;
    }

    const isPublishedAndActive =
      dbRow.status === ProductStatus.PUBLISHED &&
      dbRow.isActive !== false &&
      (!dbRow.sellerId || dbRow.seller?.accountStatus === "ACTIVE");

    if (!isPublishedAndActive) {
      // Excluded from storefront when unpublished or deactivated by admin
      continue;
    }

    // Admin-managed or DB-overridden product: prefer DB fields over static JSON
    const effectivePriceINR = normalizeProductBasePriceToINR(dbRow);
    const mrpINR = normalizeProductMrpToINR(dbRow);
    const cat = dbRow.categoryRef?.name || normalizeCategoryName(dbRow.category) || baseProd.category;
    const dept = getDepartmentForCategory(cat) || baseProd.department || "Precision Studio Moulds";
    const isQuoteOnly = dbRow.stock <= 0 || effectivePriceINR <= 0;
    const desc = dbRow.description || baseProd.description || "";
    const title = normalizeProductTitle(dbRow.title || baseProd.name);
    const dbImages = Array.isArray(dbRow.images) ? dbRow.images.filter(Boolean) : [];
    const image = dbRow.imageUrl || dbImages[0] || baseProd.image;

    // DB-backed product: DB price & DB wholesaleTiers govern base offer,
    // while valid multi-size/pack variants and packaging units remain preserved.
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

    const dbTags = Array.isArray((dbRow as any).tags) ? ((dbRow as any).tags as string[]).filter(Boolean) : [];
    const tagsArr = dbTags.length > 0 ? dbTags : (Array.isArray(baseProd.tags) ? baseProd.tags : []);
    const searchText = `${title} ${cat} ${dept} ${tagsArr.join(" ")} ${desc} ${idStr}`.toLowerCase();

    mergedBaseCatalog.push({
      ...baseProd,
      name: title,
      category: cat,
      department: dept,
      price: effectivePriceINR,
      mrp: mrpINR,
      image,
      ...(dbImages.length > 1 ? { images: dbImages } : {}),
      tags: tagsArr,
      inStock: dbRow.stock > 0 && !isQuoteOnly,
      bulkDiscountAvailable: isQuoteOnly ? false : tiers.length > 1,
      description: desc,
      packagingUnit,
      tiers,
      variants: resolvedVariants,
      isQuoteOnly,
      _isNormalized: true,
      _searchText: searchText,
    } as any);
  }

  const extraDbProducts: NormalizedProduct[] = [];
  for (const p of dbRows) {
    const idStr = String(p.id);
    if (baseIds.has(idStr)) continue;
    const isPublishedAndActive =
      p.status === ProductStatus.PUBLISHED &&
      p.isActive !== false &&
      (!p.sellerId || p.seller?.accountStatus === "ACTIVE");
    if (!isPublishedAndActive) continue;

    // Include published active seller, admin, scraper, catalog, official, and adminManaged products not in baseCatalog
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

    const effectivePriceINR = normalizeProductBasePriceToINR(p);
    const mrpINR = normalizeProductMrpToINR(p);
    const cat = p.categoryRef?.name || normalizeCategoryName(p.category) || "General Silicone Moulds";
    const dept = getDepartmentForCategory(cat) || "Precision Studio Moulds";
    const isQuoteOnly = p.stock <= 0 || effectivePriceINR <= 0;
    const desc = p.description || "";
    const normalizedTitle = normalizeProductTitle(p.title);
    const dbTags = Array.isArray((p as any).tags) ? ((p as any).tags as string[]).filter(Boolean) : [];
    const searchText = `${normalizedTitle} ${cat} ${dept} ${dbTags.join(" ")} ${desc} ${idStr}`.toLowerCase();
    const dbImages = Array.isArray(p.images) ? p.images.filter(Boolean) : [];
    const image = p.imageUrl || dbImages[0] || "/og-image.jpg";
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
      category: cat,
      department: dept,
      disciplines: [],
      price: effectivePriceINR,
      mrp: mrpINR,
      image,
      ...(dbImages.length > 1 ? { images: dbImages } : {}),
      inStock: p.stock > 0 && !isQuoteOnly,
      bulkDiscountAvailable: isQuoteOnly ? false : tiers.length > 1,
      maxDiscount: 0,
      description: desc,
      tags: dbTags,
      packagingUnit: extraPackagingUnit,
      tiers,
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
