import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import crypto from 'crypto';
import prisma from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import {
  validateBody,
  AdminProductCreateSchema,
  AdminProductUpdateSchema,
  AdminProductPricingUnitUpdateSchema,
} from '@/lib/validation';
import { ALL_CATEGORIES, normalizeCategoryName } from '@/lib/categories';
import {
  findCatalogJsonProductById,
  getCatalogJsonProducts,
  getLinkedVariantChildIds,
  getLinkedVariantParentId,
  getLinkedVariantChildIdsForParent,
} from '@/lib/catalog-json';
import {
  normalizeProductBasePriceToINR,
  normalizeProductMrpToINR,
  convertINRToProductStorageUnit,
  syncWholesaleTiersWithSellingPrice,
} from '@/lib/pricing';
import {
  resolveProductVariantsAndUnit,
  extractExplicitDbUnit,
  normalizePackagingUnitLabel,
} from '@/lib/variants';
import { invalidateCatalogCache } from '@/lib/catalog';
import {
  ADMIN_DELETE_PRODUCT_ACTION,
  getDeletedProductIds,
  isProductDeleted,
  clearDeletedProductTombstone,
} from '@/lib/deleted-products';
import { logAudit } from '@/lib/audit';
import { supabaseServer, isSupabaseConfigured } from '@/lib/supabase';
import { ProductStatus, Prisma } from '@prisma/client';
import { RouteContext, handleAuthError } from '../types';

function slugifyCategory(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

const ADMIN_PRODUCT_SOURCE = 'ADMIN';
const IDEMPOTENCY_TTL_MS = 5 * 60 * 1000;
const recentCreateIdempotency = new Map<string, { productId: string; createdAt: number }>();
const inFlightCreateKeys = new Set<string>();

function pruneExpiredIdempotencyEntries(now: number) {
  for (const [key, entry] of recentCreateIdempotency.entries()) {
    if (now - entry.createdAt > IDEMPOTENCY_TTL_MS) {
      recentCreateIdempotency.delete(key);
    }
  }
}

async function resolveAdminProductCategory(rawCategory: string) {
  const trimmed = rawCategory.trim();
  const normalizedCategory = normalizeCategoryName(trimmed) || trimmed;

  // Prefer exact DB match on the submitted category before applying legacy aliases,
  // and fall back to normalized category name (creating the Category row if missing).
  let matchedCat = await prisma.category.findFirst({
    where: { name: { equals: trimmed, mode: 'insensitive' } },
    select: { id: true, name: true },
  });

  if (!matchedCat && normalizedCategory.toLowerCase() !== trimmed.toLowerCase()) {
    matchedCat = await prisma.category.findFirst({
      where: { name: { equals: normalizedCategory, mode: 'insensitive' } },
      select: { id: true, name: true },
    });
  }

  const resolvedName = matchedCat?.name || normalizedCategory;
  if (!matchedCat && typeof prisma.category.upsert === 'function') {
    const slug = slugifyCategory(resolvedName);
    try {
      matchedCat = await prisma.category.upsert({
        where: { name: resolvedName },
        update: {},
        create: { name: resolvedName, slug },
        select: { id: true, name: true },
      });
    } catch {
      matchedCat = await prisma.category.findFirst({
        where: {
          OR: [
            { name: { equals: resolvedName, mode: 'insensitive' } },
            { slug },
          ],
        },
        select: { id: true, name: true },
      });
    }
  }

  return {
    categoryName: matchedCat?.name || resolvedName,
    categoryId: matchedCat?.id || null,
  };
}

function resolveProductImageFields(
  dataImages: string[] | undefined,
  dataImageUrl: string | null | undefined,
  existingImages: string[] = [],
  existingImageUrl: string | null = null
) {
  let nextImages = existingImages;
  let nextImageUrl = existingImageUrl;

  if (dataImages !== undefined) {
    nextImages = Array.from(new Set(dataImages.map((u) => u.trim()).filter(Boolean)));
    nextImageUrl = nextImages[0] || (dataImageUrl ? dataImageUrl.trim() : null) || null;
  } else if (dataImageUrl !== undefined) {
    nextImageUrl = dataImageUrl ? dataImageUrl.trim() : null;
    nextImages = nextImageUrl
      ? Array.from(new Set([nextImageUrl, ...existingImages.filter((u) => u !== existingImageUrl)]))
      : [];
  }

  return { nextImages, nextImageUrl };
}

function revalidateStorefrontForProduct(
  productId: string,
  categoryName?: string | null,
  previousCategoryName?: string | null
) {
  invalidateCatalogCache();
  try {
    revalidatePath('/');
    revalidatePath('/shop');
    revalidatePath('/wholesale');
    revalidatePath('/wholesale', 'layout');
    revalidatePath(`/products/${productId}`);
    if (categoryName) {
      revalidatePath(`/wholesale/${slugifyCategory(categoryName)}`);
    }
    if (
      previousCategoryName &&
      previousCategoryName.toLowerCase() !== (categoryName || '').toLowerCase()
    ) {
      revalidatePath(`/wholesale/${slugifyCategory(previousCategoryName)}`);
    }
  } catch {}
}

interface AdminWholesaleTierInput {
  minQty: number;
  maxQty?: number | null;
  price: number;
  discountPct?: number;
}

interface AdminVariantInput {
  id?: string;
  size: string;
  price: number;
  stock?: number;
  inStock?: boolean;
  weightKg?: number | null;
  tiers?: AdminWholesaleTierInput[];
}

async function fetchVariantDbMapForProducts(
  productIds: string[]
): Promise<Map<string, Record<string, unknown>>> {
  const childIds = new Set<string>();
  for (const id of productIds) {
    for (const cid of getLinkedVariantChildIdsForParent(id)) {
      childIds.add(cid);
    }
  }
  if (childIds.size === 0 || typeof prisma.product.findMany !== 'function') {
    return new Map();
  }
  const rows = await prisma.product.findMany({
    where: { id: { in: Array.from(childIds) } },
  });
  return new Map(rows.map((r) => [String(r.id), r as unknown as Record<string, unknown>]));
}

function extractBaseTiersArray(rawWholesale: unknown): unknown[] {
  if (Array.isArray(rawWholesale)) return rawWholesale;
  if (
    rawWholesale &&
    typeof rawWholesale === 'object' &&
    Array.isArray((rawWholesale as Record<string, unknown>).tiers)
  ) {
    return (rawWholesale as Record<string, unknown>).tiers as unknown[];
  }
  return [];
}

function normalizeAdminUnitValue(raw?: string | null): string | null {
  if (raw === undefined || raw === null) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return normalizePackagingUnitLabel(trimmed) || trimmed;
}

function normalizeAdminTiersForStorage(
  tiersInput: AdminWholesaleTierInput[],
  basePriceINR: number,
  contextLabel = 'Bulk tier'
): {
  error?: string;
  tiers: Array<{ minQty: number; maxQty: number | null; price: number; discountPct: number }>;
} {
  const out: Array<{ minQty: number; maxQty: number | null; price: number; discountPct: number }> = [];
  for (let i = 0; i < tiersInput.length; i++) {
    const t = tiersInput[i];
    const minQty = Math.max(1, Math.floor(Number(t.minQty)));
    const maxQty =
      t.maxQty !== undefined && t.maxQty !== null ? Math.floor(Number(t.maxQty)) : null;
    if (maxQty !== null && maxQty < minQty) {
      return {
        error: `${contextLabel} #${i + 1}: Max Qty (${maxQty}) cannot be less than Min Qty (${minQty}).`,
        tiers: [],
      };
    }
    const rawPrice = Number(t.price);
    if (!Number.isFinite(rawPrice) || rawPrice <= 0) {
      return {
        error: `${contextLabel} #${i + 1}: Tier price must be greater than ₹0.`,
        tiers: [],
      };
    }
    const cleanPrice = rawPrice % 1 === 0 ? Math.round(rawPrice) : Number(rawPrice.toFixed(2));
    const discountPct =
      basePriceINR > 0 && cleanPrice < basePriceINR
        ? Number((((basePriceINR - cleanPrice) / basePriceINR) * 100).toFixed(1))
        : 0;
    out.push({ minQty, maxQty, price: cleanPrice, discountPct });
  }
  out.sort((a, b) => a.minQty - b.minQty);
  return { tiers: out };
}

function buildStoredWholesaleTiersState(params: {
  existingRaw: unknown;
  wholesaleTiersInput?: AdminWholesaleTierInput[];
  unitInput?: string | null;
  variantsInput?: AdminVariantInput[];
  oldSellingPriceINR: number;
  newSellingPriceINR: number;
  source?: string | null;
  productId?: string;
}): {
  error?: string;
  value: Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput | undefined;
} {
  const {
    existingRaw,
    wholesaleTiersInput,
    unitInput,
    variantsInput,
    oldSellingPriceINR,
    newSellingPriceINR,
    source,
    productId,
  } = params;

  const existingUnit = extractExplicitDbUnit({ wholesaleTiers: existingRaw });
  const nextUnit = unitInput !== undefined ? normalizeAdminUnitValue(unitInput) : existingUnit;

  let nextBaseTiers: unknown[] = [];
  if (wholesaleTiersInput !== undefined) {
    const norm = normalizeAdminTiersForStorage(wholesaleTiersInput, newSellingPriceINR);
    if (norm.error) return { error: norm.error, value: undefined };
    nextBaseTiers = norm.tiers;
  } else {
    const baseArr = extractBaseTiersArray(existingRaw);
    if (baseArr.length > 0) {
      const synced = syncWholesaleTiersWithSellingPrice(
        baseArr,
        oldSellingPriceINR,
        newSellingPriceINR,
        source
      );
      nextBaseTiers = Array.isArray(synced) ? synced : [];
    }
  }

  const existingVariantsMap = new Map<string, Record<string, unknown>>();
  const existingObjVariants =
    existingRaw &&
    typeof existingRaw === 'object' &&
    !Array.isArray(existingRaw) &&
    Array.isArray((existingRaw as Record<string, unknown>).variants)
      ? ((existingRaw as Record<string, unknown>).variants as Array<Record<string, unknown>>)
      : null;

  if (existingObjVariants) {
    for (const ev of existingObjVariants) {
      if (ev?.id) existingVariantsMap.set(`id:${String(ev.id)}`, ev);
      if (ev?.size) existingVariantsMap.set(`size:${String(ev.size).trim().toLowerCase()}`, ev);
    }
  }

  let nextStoredVariants: Array<Record<string, unknown>> | null = null;
  if (variantsInput !== undefined) {
    if (variantsInput.length > 0) {
      nextStoredVariants = [];
      for (const v of variantsInput) {
        const cleanSize = normalizeAdminUnitValue(v.size) || v.size.trim();
        const matchedExisting =
          (v.id && existingVariantsMap.get(`id:${v.id}`)) ||
          existingVariantsMap.get(`size:${cleanSize.toLowerCase()}`) ||
          null;
        const storedPrice = convertINRToProductStorageUnit(v.price, source);
        let nextVarTiers: unknown[] = [];
        if (v.tiers !== undefined) {
          const normVar = normalizeAdminTiersForStorage(
            v.tiers,
            v.price,
            `Variant "${cleanSize}" tier`
          );
          if (normVar.error) return { error: normVar.error, value: undefined };
          nextVarTiers = normVar.tiers;
        } else {
          const prevTiers =
            matchedExisting && Array.isArray(matchedExisting.tiers) ? matchedExisting.tiers : [];
          const oldVarINR =
            matchedExisting && Number(matchedExisting.price) > 0
              ? normalizeProductBasePriceToINR({
                  price: matchedExisting.price,
                  source,
                  wholesaleTiers: prevTiers,
                })
              : v.price;
          if (prevTiers.length > 0) {
            const syncedVar = syncWholesaleTiersWithSellingPrice(
              prevTiers,
              oldVarINR,
              v.price,
              source
            );
            nextVarTiers = Array.isArray(syncedVar) ? syncedVar : [];
          }
        }
        const isParentVariant = Boolean(productId && v.id === productId);
        nextStoredVariants.push({
          ...(v.id ? { id: v.id } : {}),
          size: cleanSize,
          price: storedPrice,
          inStock: v.inStock !== false,
          ...(v.stock !== undefined ? { stock: v.stock } : {}),
          ...(v.weightKg !== undefined && v.weightKg !== null ? { weightKg: v.weightKg } : {}),
          ...(nextVarTiers.length > 0
            ? { tiers: nextVarTiers }
            : isParentVariant && nextBaseTiers.length > 0
            ? { tiers: nextBaseTiers }
            : {}),
        });
      }
    }
  } else if (existingObjVariants) {
    nextStoredVariants = existingObjVariants;
  }

  if (nextStoredVariants !== null || nextUnit !== null) {
    return {
      value: {
        ...(nextUnit ? { unit: nextUnit } : {}),
        tiers: nextBaseTiers,
        ...(nextStoredVariants !== null ? { variants: nextStoredVariants } : {}),
      } as unknown as Prisma.InputJsonValue,
    };
  }

  if (nextBaseTiers.length > 0) {
    return { value: nextBaseTiers as unknown as Prisma.InputJsonValue };
  }

  return { value: Prisma.JsonNull };
}

const TRAILING_PACK_SIZE_RE =
  /^(.*?)(?:\s*[-–—|,]\s*|\s*\(\s*|\s+)(\d+(?:\.\d+)?)\s*(kg|kgs|g|gm|gms|gram|grams|ml|l|ltr|litre|litres|liter|liters)(?:\s*(?:slab|box|carton|batch|master\s*pack|pack|bag|bottle|jar|pouch))?\s*\)?\s*$/i;

function parseSizeRank(label: string): number {
  const m = (label || '').trim().match(/^(\d+(?:\.\d+)?)\s*(kg|kgs|g|gm|gms|gram|grams|ml|l|ltr|litre|litres|liter|liters)/i);
  if (!m) return Number.MAX_SAFE_INTEGER;
  const num = parseFloat(m[1]);
  if (!Number.isFinite(num)) return Number.MAX_SAFE_INTEGER;
  const u = m[2].toLowerCase();
  return u.startsWith('k') || u.startsWith('l') ? num * 1000 : num;
}

function extractTitleVariantFamily(title: string): {
  baseKey: string;
  sizeLabel: string;
  weightRank: number;
} | null {
  const trimmed = (title || '').trim();
  const match = trimmed.match(TRAILING_PACK_SIZE_RE);
  if (!match) return null;
  const rawBase = match[1].replace(/[-–—|,(\s]+$/, '').trim();
  const baseKey = rawBase.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  if (baseKey.length < 6) return null;
  const num = parseFloat(match[2]);
  if (!Number.isFinite(num) || num <= 0) return null;
  const unit = match[3].toLowerCase();
  let unitLabel = unit;
  let multiplier = 1;
  if (unit === 'kg' || unit === 'kgs') {
    unitLabel = 'Kg';
    multiplier = 1000;
  } else if (unit === 'g' || unit === 'gm' || unit === 'gms' || unit === 'gram' || unit === 'grams') {
    unitLabel = 'g';
    multiplier = 1;
  } else if (unit === 'ml') {
    unitLabel = 'ml';
    multiplier = 1;
  } else {
    unitLabel = num === 1 ? 'Litre' : 'Litres';
    multiplier = 1000;
  }
  return {
    baseKey,
    sizeLabel: `${match[2]} ${unitLabel}`,
    weightRank: num * multiplier,
  };
}

function consolidateTitleVariantFamilies<
  T extends {
    id: string;
    title: string;
    category: string;
    sellingPriceINR: number;
    stock: number;
    isActive: boolean;
    weightKg: number | null;
    wholesaleTiers?: unknown[];
    variants: Array<{
      id?: string;
      size: string;
      priceINR: number;
      inStock: boolean;
      stock?: number;
      weightKg?: number;
      tiers?: unknown[];
    }>;
  },
>(dtos: T[]): T[] {
  const groups = new Map<string, Array<{ dto: T; family: NonNullable<ReturnType<typeof extractTitleVariantFamily>>; index: number }>>();
  dtos.forEach((dto, index) => {
    const family = extractTitleVariantFamily(dto.title);
    if (!family) return;
    const key = `${(dto.category || '').trim().toLowerCase()}::${family.baseKey}`;
    const arr = groups.get(key) || [];
    arr.push({ dto, family, index });
    groups.set(key, arr);
  });

  const hiddenIndices = new Set<number>();
  const replacedByIndex = new Map<number, T>();

  for (const members of groups.values()) {
    if (members.length < 2) continue;
    const distinctSizes = new Set(members.map((m) => m.family.sizeLabel.toLowerCase()));
    if (distinctSizes.size < 2) continue;

    // Prefer an entry that already has variants, otherwise smallest pack (e.g. 1 Kg)
    const sorted = [...members].sort((a, b) => {
      const aHasVars = a.dto.variants.length > 1 ? 1 : 0;
      const bHasVars = b.dto.variants.length > 1 ? 1 : 0;
      if (aHasVars !== bHasVars) return bHasVars - aHasVars;
      return a.family.weightRank - b.family.weightRank;
    });

    const parent = sorted[0];
    const mergedVariants: T['variants'] = [];
    const seenIds = new Set<string>();
    const seenSizes = new Set<string>();

    const pushVariant = (v: T['variants'][number]) => {
      const idKey = v.id ? String(v.id) : '';
      const sizeKey = (v.size || '').trim().toLowerCase();
      if (idKey && seenIds.has(idKey)) return;
      if (sizeKey && seenSizes.has(sizeKey)) return;
      if (idKey) seenIds.add(idKey);
      if (sizeKey) seenSizes.add(sizeKey);
      mergedVariants.push(v);
    };

    if (parent.dto.variants.length > 0) {
      for (const v of parent.dto.variants) pushVariant(v);
    } else {
      pushVariant({
        id: parent.dto.id,
        size: parent.family.sizeLabel,
        priceINR: parent.dto.sellingPriceINR,
        inStock: parent.dto.isActive && parent.dto.stock > 0,
        stock: parent.dto.stock,
        tiers: parent.dto.wholesaleTiers || [],
        ...(parent.dto.weightKg && parent.dto.weightKg > 0 ? { weightKg: parent.dto.weightKg } : {}),
      });
    }

    for (let i = 1; i < sorted.length; i++) {
      const sib = sorted[i];
      hiddenIndices.add(sib.index);
      if (sib.dto.variants.length > 0) {
        for (const v of sib.dto.variants) pushVariant(v);
      } else {
        pushVariant({
          id: sib.dto.id,
          size: sib.family.sizeLabel,
          priceINR: sib.dto.sellingPriceINR,
          inStock: sib.dto.isActive && sib.dto.stock > 0,
          stock: sib.dto.stock,
          tiers: sib.dto.wholesaleTiers || [],
          ...(sib.dto.weightKg && sib.dto.weightKg > 0 ? { weightKg: sib.dto.weightKg } : {}),
        });
      }
    }

    mergedVariants.sort((a, b) => parseSizeRank(a.size) - parseSizeRank(b.size));
    replacedByIndex.set(parent.index, {
      ...parent.dto,
      variants: mergedVariants,
    });
  }

  const out: T[] = [];
  dtos.forEach((dto, idx) => {
    if (hiddenIndices.has(idx)) return;
    out.push(replacedByIndex.get(idx) || dto);
  });
  return out;
}

function buildAdminProductDto(
  p: Record<string, unknown>,
  inDb: boolean,
  variantDbMap?: Map<string, Record<string, unknown>>
) {
  const sellingPriceINR = normalizeProductBasePriceToINR(p);
  const mrpINR = normalizeProductMrpToINR(p);
  const rawImages = Array.isArray(p.images) ? (p.images as unknown[]).filter((x): x is string => typeof x === 'string' && Boolean(x)) : [];
  const rawPrimary = (p.imageUrl as string) || (p.image as string) || rawImages[0] || '';
  const primaryImg = rawPrimary || '/og-image.jpg';
  const galleryImages = rawPrimary
    ? Array.from(
        new Set([rawPrimary, ...rawImages].filter((x) => typeof x === 'string' && x.trim().length > 0))
      )
    : [];

  const sellerObj = p.seller as { brandName?: string } | null | undefined;
  const categoryRefObj = p.categoryRef as { name?: string } | null | undefined;
  const sourceStr = typeof p.source === 'string' ? p.source : (inDb ? ADMIN_PRODUCT_SOURCE : 'EKORA_OFFICIAL');
  const resolvedCat =
    categoryRefObj?.name ||
    normalizeCategoryName(p.category as string) ||
    (p.category as string) ||
    'General Silicone Moulds';

  const productIdStr = String(p.id);
  const catalogItem = findCatalogJsonProductById(productIdStr);
  const {
    tiers: resolvedTiers,
    variants: resolvedVariants,
    packagingUnit,
  } = resolveProductVariantsAndUnit({
    product: inDb ? p : null,
    catalogItem,
    variantDbMap,
  });

  const adminVariants = resolvedVariants.map((v) => {
    const childDbRow = v.id && variantDbMap?.has(v.id) ? variantDbMap.get(v.id) : null;
    const rawStock =
      childDbRow && typeof childDbRow.stock === 'number'
        ? childDbRow.stock
        : v.id === productIdStr && typeof p.stock === 'number'
        ? p.stock
        : undefined;
    return {
      ...(v.id ? { id: v.id } : {}),
      size: v.size,
      priceINR: v.price,
      inStock: v.inStock,
      tiers: v.tiers || [],
      ...(rawStock !== undefined ? { stock: rawStock } : {}),
      ...(typeof v.weightKg === 'number' && v.weightKg > 0 ? { weightKg: v.weightKg } : {}),
    };
  });

  return {
    id: productIdStr,
    title: (p.title as string) || (p.name as string) || 'Untitled Product',
    description: (p.description as string) || '',
    category: resolvedCat,
    source: sourceStr,
    status: inDb ? (p.status as string) : ProductStatus.PUBLISHED,
    isActive: inDb ? p.isActive !== false : true,
    isLiveOnStorefront: inDb
      ? p.status === ProductStatus.PUBLISHED && p.isActive !== false && Number(p.stock) > 0
      : p.inStock !== false && !p.isQuoteOnly,
    stock: typeof p.stock === 'number' ? p.stock : p.inStock === false ? 0 : 500,
    moq: (p.moq as number) || 1,
    unit: packagingUnit || null,
    explicitUnit: inDb ? extractExplicitDbUnit(p) : null,
    wholesaleTiers: resolvedTiers,
    lengthCm: typeof p.lengthCm === 'number' ? p.lengthCm : null,
    breadthCm: typeof p.breadthCm === 'number' ? p.breadthCm : null,
    heightCm: typeof p.heightCm === 'number' ? p.heightCm : null,
    weightKg: typeof p.weightKg === 'number' ? p.weightKg : null,
    sellingPriceINR,
    mrpINR,
    imageUrl: primaryImg,
    images: galleryImages,
    variants: adminVariants,
    sellerId: (p.sellerId as string) || null,
    sellerName:
      sellerObj?.brandName ||
      (sourceStr === 'CATALOG' || sourceStr === 'EKORA_OFFICIAL' || !inDb
        ? 'Ekora Official'
        : sourceStr === ADMIN_PRODUCT_SOURCE
        ? 'Ekora Admin'
        : sourceStr || 'Admin'),
    inDb,
    createdAt: p.createdAt ? new Date(p.createdAt as string | Date).toISOString() : null,
    updatedAt: p.updatedAt ? new Date(p.updatedAt as string | Date).toISOString() : null,
  };
}

// ---------------------------------------------------------------------------
// GET /api/admin/product-management/categories
// ---------------------------------------------------------------------------
export async function handleGetAdminProductCategories() {
  try {
    await requireAdmin();

    const hiddenChildIds = getLinkedVariantChildIds();
    const deletedIds = await getDeletedProductIds();
    const excludedIds = Array.from(new Set([...hiddenChildIds, ...deletedIds]));

    const [dbCategories, dbProductGroups, dbIdsRows] = await Promise.all([
      prisma.category.findMany({ orderBy: { name: 'asc' } }),
      prisma.product.groupBy({
        by: ['category'],
        ...(excludedIds.length > 0 ? { where: { id: { notIn: excludedIds } } } : {}),
        _count: { _all: true },
      }),
      prisma.product.findMany({
        select: { id: true },
      }),
    ]);

    const dbIdSet = new Set(dbIdsRows.map((r) => String(r.id)));
    const countsByName = new Map<string, number>();

    for (const grp of dbProductGroups) {
      const catName = normalizeCategoryName(grp.category) || grp.category || 'Uncategorized';
      countsByName.set(catName, (countsByName.get(catName) || 0) + grp._count._all);
    }

    for (const item of getCatalogJsonProducts()) {
      const itemIdStr = String(item.id);
      if (dbIdSet.has(itemIdStr) || hiddenChildIds.has(itemIdStr) || deletedIds.has(itemIdStr)) {
        continue;
      }
      const itemCat = typeof item.category === 'string' ? item.category : '';
      const catName = normalizeCategoryName(itemCat) || itemCat || 'General Silicone Moulds';
      countsByName.set(catName, (countsByName.get(catName) || 0) + 1);
    }

    const categorySet = new Set<string>();
    for (const c of dbCategories) categorySet.add(c.name);
    for (const c of ALL_CATEGORIES) categorySet.add(c.id);
    for (const key of countsByName.keys()) categorySet.add(key);

    const categories = Array.from(categorySet)
      .map((name) => ({
        name,
        slug: slugifyCategory(name),
        count: countsByName.get(name) || 0,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    const totalProducts = Array.from(countsByName.values()).reduce((sum, n) => sum + n, 0);

    return NextResponse.json({ categories, totalProducts });
  } catch (error: unknown) {
    console.error('Admin product categories fetch error:', error);
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    return NextResponse.json({ error: 'Failed to load categories' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// GET /api/admin/product-management/products
// ---------------------------------------------------------------------------
export async function handleGetAdminManageProducts(req: NextRequest) {
  try {
    await requireAdmin();

    const { searchParams } = new URL(req.url);
    const category = searchParams.get('category')?.trim() || '';
    const q = searchParams.get('q')?.trim().toLowerCase() || '';
    const statusFilter = searchParams.get('status')?.trim().toUpperCase() || 'ALL';
    const sourceFilter = searchParams.get('source')?.trim().toUpperCase() || 'ALL';
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '24', 10)));

    const hiddenChildIds = getLinkedVariantChildIds();
    const hiddenChildIdList = Array.from(hiddenChildIds);
    const deletedIds = await getDeletedProductIds();
    const excludedIdList = Array.from(new Set([...hiddenChildIdList, ...deletedIds]));
    const matchedParentIdsFromChildQuery = new Set<string>();
    if (q) {
      const exactParent = getLinkedVariantParentId(q);
      if (exactParent && !deletedIds.has(exactParent)) {
        matchedParentIdsFromChildQuery.add(exactParent);
      }
      for (const cid of hiddenChildIdList) {
        if (cid.toLowerCase().includes(q)) {
          const parentId = getLinkedVariantParentId(cid);
          if (parentId && !deletedIds.has(parentId)) {
            matchedParentIdsFromChildQuery.add(parentId);
          }
        }
      }
    }

    const where: Prisma.ProductWhereInput = {};
    if (excludedIdList.length > 0) {
      where.id = { notIn: excludedIdList };
    }
    if (category && category !== 'ALL') {
      where.category = { equals: category, mode: 'insensitive' };
    }
    if (sourceFilter !== 'ALL') {
      where.source = sourceFilter;
    }
    if (q) {
      const orClauses: Prisma.ProductWhereInput[] = [
        { title: { contains: q, mode: 'insensitive' } },
        { id: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
      ];
      if (matchedParentIdsFromChildQuery.size > 0) {
        orClauses.push({ id: { in: Array.from(matchedParentIdsFromChildQuery) } });
      }
      where.OR = orClauses;
    }

    if (statusFilter === 'PUBLISHED' || statusFilter === 'ACTIVE') {
      where.status = ProductStatus.PUBLISHED;
      where.isActive = true;
    } else if (statusFilter === 'REJECTED') {
      where.status = ProductStatus.REJECTED;
    } else if (statusFilter === 'OUT_OF_STOCK') {
      where.stock = { lte: 0 };
    }

    const shouldIncludeJson =
      (statusFilter === 'ALL' || statusFilter === 'PUBLISHED' || statusFilter === 'ACTIVE') &&
      (sourceFilter === 'ALL' || sourceFilter === 'EKORA_OFFICIAL');

    const countProducts = (whereInput: Prisma.ProductWhereInput) =>
      typeof prisma.product.count === 'function'
        ? prisma.product.count({ where: whereInput })
        : prisma.product.findMany({ where: whereInput, select: { id: true } }).then((rows) => rows.length);

    const shouldGroupCategoryFull = Boolean(category && category !== 'ALL');

    if (!shouldIncludeJson) {
      if (shouldGroupCategoryFull) {
        const dbRows = await prisma.product.findMany({
          where,
          include: {
            seller: { select: { id: true, brandName: true } },
            categoryRef: { select: { id: true, name: true } },
          },
          orderBy: [{ adminManaged: 'desc' }, { updatedAt: 'desc' }],
        });
        const variantDbMap = await fetchVariantDbMapForProducts(dbRows.map((r) => String(r.id)));
        const grouped = consolidateTitleVariantFamilies(
          dbRows.map((p) => buildAdminProductDto(p as unknown as Record<string, unknown>, true, variantDbMap))
        );
        const total = grouped.length;
        const offset = (page - 1) * limit;
        return NextResponse.json({
          products: grouped.slice(offset, offset + limit),
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.max(1, Math.ceil(total / limit)),
          },
        });
      }

      const [dbRows, total] = await Promise.all([
        prisma.product.findMany({
          where,
          include: {
            seller: { select: { id: true, brandName: true } },
            categoryRef: { select: { id: true, name: true } },
          },
          orderBy: [{ adminManaged: 'desc' }, { updatedAt: 'desc' }],
          skip: (page - 1) * limit,
          take: limit,
        }),
        countProducts(where),
      ]);
      const variantDbMap = await fetchVariantDbMapForProducts(dbRows.map((r) => String(r.id)));
      const products = consolidateTitleVariantFamilies(
        dbRows.map((p) =>
          buildAdminProductDto(p as unknown as Record<string, unknown>, true, variantDbMap)
        )
      );
      return NextResponse.json({
        products,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      });
    }

    const [dbTotal, existingDbIdRows] = await Promise.all([
      countProducts(where),
      prisma.product.findMany({ select: { id: true } }),
    ]);

    const existingDbIds = new Set(existingDbIdRows.map((r) => String(r.id)));
    const matchingJsonItems: Array<Record<string, unknown>> = [];

    for (const item of getCatalogJsonProducts()) {
      const idStr = String(item.id);
      if (existingDbIds.has(idStr) || hiddenChildIds.has(idStr) || deletedIds.has(idStr)) continue;

      const rawCat = typeof item.category === 'string' ? item.category : '';
      const normCat = normalizeCategoryName(rawCat) || rawCat || 'General Silicone Moulds';
      if (
        category &&
        category !== 'ALL' &&
        normCat.toLowerCase() !== category.toLowerCase() &&
        rawCat.toLowerCase() !== category.toLowerCase()
      ) {
        continue;
      }

      const title = (item.name as string) || (item.title as string) || '';
      if (q) {
        const hay = `${idStr} ${title} ${(item.description as string) || ''}`.toLowerCase();
        if (!hay.includes(q) && !matchedParentIdsFromChildQuery.has(idStr)) continue;
      }

      matchingJsonItems.push(item);
    }

    if (shouldGroupCategoryFull) {
      const allDbRows = await prisma.product.findMany({
        where,
        include: {
          seller: { select: { id: true, brandName: true } },
          categoryRef: { select: { id: true, name: true } },
        },
        orderBy: [{ adminManaged: 'desc' }, { updatedAt: 'desc' }],
      });
      const allIds = [
        ...allDbRows.map((p) => String(p.id)),
        ...matchingJsonItems.map((item) => String(item.id)),
      ];
      const variantDbMap = await fetchVariantDbMapForProducts(allIds);
      const dbDtos = allDbRows.map((p) =>
        buildAdminProductDto(p as unknown as Record<string, unknown>, true, variantDbMap)
      );
      const jsonDtos = matchingJsonItems.map((item) =>
        buildAdminProductDto(item, false, variantDbMap)
      );
      const grouped = consolidateTitleVariantFamilies([...dbDtos, ...jsonDtos]);
      const total = grouped.length;
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const offset = (page - 1) * limit;
      return NextResponse.json({
        products: grouped.slice(offset, offset + limit),
        pagination: {
          page,
          limit,
          total,
          totalPages,
        },
      });
    }

    const total = dbTotal + matchingJsonItems.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const offset = (page - 1) * limit;

    const dbRows =
      offset < dbTotal
        ? await prisma.product.findMany({
            where,
            include: {
              seller: { select: { id: true, brandName: true } },
              categoryRef: { select: { id: true, name: true } },
            },
            orderBy: [{ adminManaged: 'desc' }, { updatedAt: 'desc' }],
            skip: offset,
            take: limit,
          })
        : [];

    const remainingSlots = Math.max(0, limit - dbRows.length);
    const jsonOffset = Math.max(0, offset - dbTotal);
    const jsonSlice =
      remainingSlots > 0
        ? matchingJsonItems.slice(jsonOffset, jsonOffset + remainingSlots)
        : [];
    const pageIds = [
      ...dbRows.map((p) => String(p.id)),
      ...jsonSlice.map((item) => String(item.id)),
    ];
    const variantDbMap = await fetchVariantDbMapForProducts(pageIds);

    const dbDtos = dbRows.map((p) =>
      buildAdminProductDto(p as unknown as Record<string, unknown>, true, variantDbMap)
    );
    const jsonDtos = jsonSlice.map((item) => buildAdminProductDto(item, false, variantDbMap));

    const products = consolidateTitleVariantFamilies([...dbDtos, ...jsonDtos]);

    return NextResponse.json({
      products,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    });
  } catch (error: unknown) {
    console.error('Admin manage products fetch error:', error);
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    return NextResponse.json({ error: 'Failed to load products' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// GET /api/admin/product-management/products/:id
// ---------------------------------------------------------------------------
export async function handleGetAdminManageProductById(_req: NextRequest, { params }: RouteContext) {
  try {
    await requireAdmin();
    const { id } = await params;

    const dbProduct = await prisma.product.findUnique({
      where: { id },
      include: {
        seller: { select: { id: true, brandName: true } },
        categoryRef: true,
      },
    });

    const variantDbMap = await fetchVariantDbMapForProducts([id]);

    if (dbProduct) {
      return NextResponse.json({
        product: buildAdminProductDto(dbProduct as unknown as Record<string, unknown>, true, variantDbMap),
      });
    }

    if (await isProductDeleted(id)) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    const jsonItem = findCatalogJsonProductById(id);
    if (jsonItem) {
      return NextResponse.json({
        product: buildAdminProductDto(jsonItem, false, variantDbMap),
      });
    }

    return NextResponse.json({ error: 'Product not found' }, { status: 404 });
  } catch (error: unknown) {
    console.error('Admin manage product detail error:', error);
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    return NextResponse.json({ error: 'Failed to load product' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// POST /api/admin/product-management/products
// ---------------------------------------------------------------------------
export async function handlePostAdminManageProduct(req: NextRequest) {
  let activeTitleLock: string | null = null;
  let activeIdemLock: string | null = null;

  try {
    const admin = await requireAdmin();

    const rawBody = await req.json().catch(() => ({}));
    const validation = validateBody(AdminProductCreateSchema, rawBody);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }
    const data = validation.data;

    const now = Date.now();
    pruneExpiredIdempotencyEntries(now);

    const idemKey = data.idempotencyKey?.trim();
    if (idemKey) {
      if (recentCreateIdempotency.has(idemKey)) {
        const prev = recentCreateIdempotency.get(idemKey)!;
        return NextResponse.json(
          {
            error: 'This product submission was already processed.',
            duplicate: true,
            existingProductId: prev.productId,
          },
          { status: 409 }
        );
      }
      if (inFlightCreateKeys.has(idemKey)) {
        return NextResponse.json(
          { error: 'Submission is already in progress. Please wait.' },
          { status: 409 }
        );
      }
      inFlightCreateKeys.add(idemKey);
      activeIdemLock = idemKey;
    }

    const titleLockKey = `title:${data.title.toLowerCase()}`;
    if (inFlightCreateKeys.has(titleLockKey)) {
      return NextResponse.json(
        { error: `A product named "${data.title}" is already being created.` },
        { status: 409 }
      );
    }
    inFlightCreateKeys.add(titleLockKey);
    activeTitleLock = titleLockKey;

    const existingDuplicate = await prisma.product.findFirst({
      where: { title: { equals: data.title, mode: 'insensitive' } },
      select: { id: true, title: true },
    });
    if (existingDuplicate) {
      return NextResponse.json(
        {
          error: `A product named "${existingDuplicate.title}" already exists (ID: ${existingDuplicate.id}). Please edit the existing product or use a distinct name.`,
          duplicate: true,
          existingProductId: existingDuplicate.id,
        },
        { status: 409 }
      );
    }

    const storedSellingPrice = convertINRToProductStorageUnit(data.sellingPrice, ADMIN_PRODUCT_SOURCE);
    if (storedSellingPrice <= 0) {
      return NextResponse.json({ error: 'Selling price must be at least ₹1.' }, { status: 400 });
    }
    const storedMrp =
      data.mrp !== undefined && data.mrp !== null
        ? convertINRToProductStorageUnit(data.mrp, ADMIN_PRODUCT_SOURCE)
        : null;

    const { categoryName, categoryId } = await resolveAdminProductCategory(data.category);
    const { nextImages, nextImageUrl } = resolveProductImageFields(data.images, data.imageUrl);

    const nextStatus =
      (data.status as ProductStatus | undefined) ??
      (data.isActive === false ? ProductStatus.REJECTED : ProductStatus.PUBLISHED);
    const nextIsActive =
      data.isActive !== undefined ? data.isActive : nextStatus === ProductStatus.PUBLISHED;
    const nextStock = data.stock ?? 0;

    const tiersBuild = buildStoredWholesaleTiersState({
      existingRaw: null,
      wholesaleTiersInput: data.wholesaleTiers,
      unitInput: data.unit,
      variantsInput: data.variants,
      oldSellingPriceINR: data.sellingPrice,
      newSellingPriceINR: data.sellingPrice,
      source: ADMIN_PRODUCT_SOURCE,
    });
    if (tiersBuild.error) {
      return NextResponse.json({ error: tiersBuild.error }, { status: 400 });
    }
    const storedWholesaleTiers =
      tiersBuild.value !== Prisma.JsonNull ? tiersBuild.value : undefined;

    const created = await prisma.product.create({
      data: {
        title: data.title,
        description: data.description?.trim() || null,
        category: categoryName,
        categoryId,
        price: storedSellingPrice,
        customerPrice: storedSellingPrice,
        mrp: storedMrp,
        ...(storedWholesaleTiers !== undefined ? { wholesaleTiers: storedWholesaleTiers } : {}),
        stock: nextStock,
        moq: data.moq ?? 1,
        lengthCm: data.lengthCm ?? null,
        breadthCm: data.breadthCm ?? null,
        heightCm: data.heightCm ?? null,
        weightKg: data.weightKg ?? null,
        isActive: nextIsActive,
        status: nextStatus,
        supplierAvailable: nextIsActive && nextStock > 0,
        imageUrl: nextImageUrl,
        images: nextImages,
        sellerId: null,
        createdByAdminId: admin.userId || null,
        source: ADMIN_PRODUCT_SOURCE,
        adminManaged: true,
        classificationConfidence: categoryId ? 'HIGH' : 'LOW',
        classificationStatus: categoryId ? 'CLASSIFIED' : 'NEEDS_REVIEW',
        lockedFields: ['title', 'price', 'customerPrice', 'mrp', 'category', 'imageUrl', ...(storedWholesaleTiers !== undefined ? ['wholesaleTiers'] : [])],
      },
      include: { seller: { select: { id: true, brandName: true } } },
    });

    if (idemKey) {
      recentCreateIdempotency.set(idemKey, { productId: created.id, createdAt: Date.now() });
    }

    await logAudit(admin.userId!, 'ADMIN_CREATE_PRODUCT', created.id, {
      title: created.title,
      sellingPriceINR: data.sellingPrice,
      mrpINR: data.mrp ?? null,
      stock: created.stock,
      category: created.category,
      isActive: created.isActive,
      status: created.status,
    });

    revalidateStorefrontForProduct(created.id, created.category);

    return NextResponse.json(
      {
        success: true,
        product: buildAdminProductDto(created as unknown as Record<string, unknown>, true),
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    console.error('Admin create product error:', error);
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    return NextResponse.json({ error: 'Failed to create product' }, { status: 500 });
  } finally {
    if (activeTitleLock) inFlightCreateKeys.delete(activeTitleLock);
    if (activeIdemLock) inFlightCreateKeys.delete(activeIdemLock);
  }
}

async function findOrMaterializeProductForAdmin(id: string) {
  let product = await prisma.product.findUnique({
    where: { id },
    include: { seller: { select: { id: true, brandName: true } } },
  });

  // If product currently only exists in static catalog JSON, materialize it into DB safely
  if (!product) {
    const catalogItem = findCatalogJsonProductById(id);
    if (!catalogItem) {
      return null;
    }

    const officialUser = await prisma.user.upsert({
      where: { email: 'official@ekorabazaar.in' },
      update: {},
      create: { email: 'official@ekorabazaar.in', role: 'SELLER' },
    });
    const officialSeller = await prisma.seller.upsert({
      where: { id: 'EKO-OFFICIAL-01' },
      update: {},
      create: {
        id: 'EKO-OFFICIAL-01',
        userId: officialUser.id,
        brandName: 'Ekora Official Supplier',
        accountStatus: 'ACTIVE',
        applicationStatus: 'APPROVED',
      },
    });

    const rawPricePaise = Math.round(
      (typeof catalogItem.price === 'number'
        ? catalogItem.price
        : parseFloat(String(catalogItem.price || '0'))) * 100
    );
    const itemCat = typeof catalogItem.category === 'string' ? catalogItem.category : '';
    const itemImages = Array.isArray(catalogItem.images) ? (catalogItem.images as string[]) : [];
    const itemTiers = Array.isArray(catalogItem.tiers)
      ? (catalogItem.tiers as Array<Record<string, unknown>>)
      : [];

    product = await prisma.product.create({
      data: {
        id: String(catalogItem.id),
        title: (catalogItem.name as string) || 'Untitled Product',
        description: (catalogItem.description as string) || null,
        price: rawPricePaise,
        customerPrice: rawPricePaise,
        stock: catalogItem.inStock === false ? 0 : 500,
        status: ProductStatus.PUBLISHED,
        isActive: true,
        sellerId: officialSeller.id,
        source: 'EKORA_OFFICIAL',
        category: normalizeCategoryName(itemCat) || itemCat || 'General Silicone Moulds',
        imageUrl: (catalogItem.image as string) || '/og-image.jpg',
        images:
          itemImages.length > 0 ? itemImages : catalogItem.image ? [String(catalogItem.image)] : [],
        wholesaleTiers: itemTiers.map((t) => ({
          ...t,
          price: Math.round((Number(t.price) || 0) * 100),
        })),
      },
      include: { seller: { select: { id: true, brandName: true } } },
    });
  }

  return product;
}

async function syncLinkedChildVariantRows(params: {
  parentId: string;
  variants: AdminVariantInput[];
  parentStock: number;
  categoryName?: string;
  categoryId?: string | null;
  previousCategory?: string | null;
  nextImageUrl?: string | null;
  nextImages?: string[];
  nextIsActive?: boolean;
  nextStatus?: ProductStatus;
}) {
  const {
    parentId,
    variants,
    parentStock,
    categoryName,
    categoryId,
    previousCategory,
    nextImageUrl,
    nextImages,
    nextIsActive,
    nextStatus,
  } = params;

  const linkedVariantUpdates = variants.filter((v) => v.id && v.id !== parentId);
  for (const v of linkedVariantUpdates) {
    const childRow = await prisma.product.findUnique({
      where: { id: v.id! },
      select: {
        id: true,
        category: true,
        source: true,
        price: true,
        customerPrice: true,
        stock: true,
        isActive: true,
        wholesaleTiers: true,
        lockedFields: true,
      },
    });
    if (!childRow) continue;

    const oldChildINR = normalizeProductBasePriceToINR(childRow);
    const storedChildPrice = convertINRToProductStorageUnit(v.price, childRow.source);
    const childNextStock =
      v.stock !== undefined
        ? v.stock
        : v.inStock === false
        ? 0
        : childRow.stock > 0
        ? childRow.stock
        : parentStock;

    let childNextTiers: Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput | undefined;
    if (v.tiers !== undefined) {
      const norm = normalizeAdminTiersForStorage(v.tiers, v.price, `Variant "${v.size}" tier`);
      childNextTiers =
        !norm.error && norm.tiers.length > 0
          ? (norm.tiers as unknown as Prisma.InputJsonValue)
          : Prisma.JsonNull;
    } else if (Array.isArray(childRow.wholesaleTiers)) {
      childNextTiers = syncWholesaleTiersWithSellingPrice(
        childRow.wholesaleTiers,
        oldChildINR,
        v.price,
        childRow.source
      );
    }

    const effectiveActive = nextIsActive !== undefined ? nextIsActive : childRow.isActive;
    await prisma.product.update({
      where: { id: childRow.id },
      data: {
        price: storedChildPrice,
        customerPrice: storedChildPrice,
        ...(childNextTiers !== undefined ? { wholesaleTiers: childNextTiers } : {}),
        stock: childNextStock,
        ...(v.weightKg !== undefined ? { weightKg: v.weightKg } : {}),
        ...(categoryName !== undefined ? { category: categoryName, categoryId: categoryId ?? null } : {}),
        ...(nextImageUrl !== undefined ? { imageUrl: nextImageUrl } : {}),
        ...(nextImages !== undefined ? { images: nextImages } : {}),
        ...(nextIsActive !== undefined ? { isActive: nextIsActive } : {}),
        ...(nextStatus !== undefined ? { status: nextStatus } : {}),
        supplierAvailable: effectiveActive && childNextStock > 0,
        adminManaged: true,
        lockedFields: Array.from(
          new Set([
            ...(childRow.lockedFields || []),
            'price',
            'customerPrice',
            ...(v.tiers !== undefined ? ['wholesaleTiers'] : []),
            ...(categoryName !== undefined ? ['category'] : []),
            ...(nextImageUrl !== undefined ? ['imageUrl'] : []),
          ])
        ),
      },
    });
    revalidateStorefrontForProduct(
      childRow.id,
      categoryName ?? childRow.category,
      previousCategory ?? childRow.category
    );
  }
}

// ---------------------------------------------------------------------------
// PATCH /api/admin/product-management/products/:id
// ---------------------------------------------------------------------------
export async function handlePatchAdminManageProduct(req: NextRequest, { params }: RouteContext) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;

    const rawBody = await req.json().catch(() => ({}));
    const validation = validateBody(AdminProductUpdateSchema, rawBody);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }
    const data = validation.data;

    const product = await findOrMaterializeProductForAdmin(id);
    if (!product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    // Only block duplicate titles when explicitly renaming to a different title so legacy
    // duplicate rows (SELLER UUID vs SCRAPER numeric) never block category/price/stock edits.
    const isRenamingTitle =
      data.title.trim().toLowerCase() !== (product.title || '').trim().toLowerCase();
    if (isRenamingTitle) {
      const duplicateTitle = await prisma.product.findFirst({
        where: {
          id: { not: product.id },
          title: { equals: data.title, mode: 'insensitive' },
        },
        select: { id: true, title: true },
      });
      if (duplicateTitle) {
        return NextResponse.json(
          {
            error: `Another product named "${duplicateTitle.title}" already exists (ID: ${duplicateTitle.id}). Please choose a distinct name.`,
            duplicate: true,
            existingProductId: duplicateTitle.id,
          },
          { status: 409 }
        );
      }
    }

    const oldSellingPriceINR = normalizeProductBasePriceToINR(product);
    const storedSellingPrice = convertINRToProductStorageUnit(data.sellingPrice, product.source);
    const storedMrp =
      data.mrp !== undefined && data.mrp !== null
        ? convertINRToProductStorageUnit(data.mrp, product.source)
        : null;

    const tiersBuild = buildStoredWholesaleTiersState({
      existingRaw: product.wholesaleTiers,
      wholesaleTiersInput: data.wholesaleTiers,
      unitInput: data.unit,
      variantsInput: data.variants,
      oldSellingPriceINR,
      newSellingPriceINR: data.sellingPrice,
      source: product.source,
      productId: product.id,
    });
    if (tiersBuild.error) {
      return NextResponse.json({ error: tiersBuild.error }, { status: 400 });
    }
    const updatedTiers = tiersBuild.value;

    const { categoryName, categoryId } = await resolveAdminProductCategory(data.category);
    const { nextImages, nextImageUrl } = resolveProductImageFields(
      data.images,
      data.imageUrl,
      product.images || [],
      product.imageUrl
    );

    const nextIsActive =
      data.isActive !== undefined
        ? data.isActive
        : data.status !== undefined
        ? data.status === ProductStatus.PUBLISHED
        : product.isActive;

    const nextStatus =
      data.status !== undefined
        ? (data.status as ProductStatus)
        : nextIsActive
        ? ProductStatus.PUBLISHED
        : ProductStatus.REJECTED;

    const nextStock = data.stock !== undefined ? data.stock : product.stock;

    const previousCategory = product.category;
    const updated = await prisma.product.update({
      where: { id: product.id },
      data: {
        title: data.title,
        description: data.description !== undefined ? (data.description?.trim() || null) : product.description,
        category: categoryName,
        categoryId: categoryId ?? null,
        price: storedSellingPrice,
        customerPrice: storedSellingPrice,
        mrp: storedMrp,
        ...(updatedTiers !== undefined ? { wholesaleTiers: updatedTiers } : {}),
        stock: nextStock,
        ...(data.moq !== undefined ? { moq: data.moq } : {}),
        ...(data.lengthCm !== undefined ? { lengthCm: data.lengthCm } : {}),
        ...(data.breadthCm !== undefined ? { breadthCm: data.breadthCm } : {}),
        ...(data.heightCm !== undefined ? { heightCm: data.heightCm } : {}),
        ...(data.weightKg !== undefined ? { weightKg: data.weightKg } : {}),
        isActive: nextIsActive,
        status: nextStatus,
        supplierAvailable: nextIsActive && nextStock > 0,
        imageUrl: nextImageUrl,
        images: nextImages,
        adminManaged: true,
        lockedFields: Array.from(
          new Set([
            ...(product.lockedFields || []),
            'title',
            'price',
            'customerPrice',
            'mrp',
            'category',
            'imageUrl',
            ...(data.variants !== undefined || data.wholesaleTiers !== undefined || data.unit !== undefined
              ? ['wholesaleTiers']
              : []),
          ])
        ),
      },
      include: {
        seller: { select: { id: true, brandName: true } },
        categoryRef: { select: { id: true, name: true } },
      },
    });

    if (data.variants && data.variants.length > 0) {
      await syncLinkedChildVariantRows({
        parentId: product.id,
        variants: data.variants,
        parentStock: nextStock,
        categoryName,
        categoryId,
        previousCategory,
        nextImageUrl,
        nextImages,
        nextIsActive,
        nextStatus,
      });
    }

    // Keep any pre-existing exact-title duplicate siblings (e.g. SELLER UUID + SCRAPER numeric)
    // synced on category when an admin explicitly re-categorizes a product.
    if (
      typeof prisma.product.updateMany === 'function' &&
      (previousCategory || '').toLowerCase() !== categoryName.toLowerCase()
    ) {
      await prisma.product.updateMany({
        where: {
          id: { not: product.id },
          title: { equals: updated.title, mode: 'insensitive' },
          category: { not: categoryName },
        },
        data: {
          category: categoryName,
          categoryId: categoryId ?? null,
        },
      }).catch(() => {});
    }

    await logAudit(admin.userId!, 'ADMIN_UPDATE_PRODUCT', product.id, {
      oldTitle: product.title,
      newTitle: updated.title,
      oldSellingPriceINR,
      newSellingPriceINR: data.sellingPrice,
      newMrpINR: data.mrp ?? null,
      unit: data.unit ?? null,
      oldCategory: previousCategory,
      category: updated.category,
      isActive: updated.isActive,
      status: updated.status,
    });

    await clearDeletedProductTombstone(product.id);
    const updatedVariantDbMap = await fetchVariantDbMapForProducts([product.id]);
    revalidateStorefrontForProduct(product.id, updated.category, previousCategory);

    return NextResponse.json({
      success: true,
      product: buildAdminProductDto(
        updated as unknown as Record<string, unknown>,
        true,
        updatedVariantDbMap
      ),
    });
  } catch (error: unknown) {
    console.error('Admin update product error:', error);
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    return NextResponse.json({ error: 'Failed to update product' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// PATCH /api/admin/product-management/products/:id/pricing-unit
// Direct quick-edit endpoint for bulk tier pricing, unit, and variant pricing/units
// ---------------------------------------------------------------------------
export async function handlePatchAdminManageProductPricingUnit(
  req: NextRequest,
  { params }: RouteContext
) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;

    const rawBody = await req.json().catch(() => ({}));
    const validation = validateBody(AdminProductPricingUnitUpdateSchema, rawBody);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }
    const data = validation.data;

    const product = await findOrMaterializeProductForAdmin(id);
    if (!product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    const oldSellingPriceINR = normalizeProductBasePriceToINR(product);
    const nextSellingPriceINR =
      data.sellingPrice !== undefined ? data.sellingPrice : oldSellingPriceINR;

    const existingMrpINR = normalizeProductMrpToINR(product);
    const effectiveMrpINR = data.mrp !== undefined ? data.mrp : existingMrpINR;
    if (
      effectiveMrpINR !== null &&
      effectiveMrpINR !== undefined &&
      nextSellingPriceINR > 0 &&
      effectiveMrpINR < nextSellingPriceINR
    ) {
      return NextResponse.json(
        { error: 'MRP must be greater than or equal to Selling Price' },
        { status: 400 }
      );
    }

    const tiersBuild = buildStoredWholesaleTiersState({
      existingRaw: product.wholesaleTiers,
      wholesaleTiersInput: data.wholesaleTiers,
      unitInput: data.unit,
      variantsInput: data.variants,
      oldSellingPriceINR,
      newSellingPriceINR: nextSellingPriceINR,
      source: product.source,
      productId: product.id,
    });
    if (tiersBuild.error) {
      return NextResponse.json({ error: tiersBuild.error }, { status: 400 });
    }

    const storedSellingPrice =
      data.sellingPrice !== undefined
        ? convertINRToProductStorageUnit(data.sellingPrice, product.source)
        : undefined;
    const storedMrp =
      data.mrp !== undefined
        ? data.mrp !== null
          ? convertINRToProductStorageUnit(data.mrp, product.source)
          : null
        : undefined;

    const updated = await prisma.product.update({
      where: { id: product.id },
      data: {
        ...(storedSellingPrice !== undefined
          ? { price: storedSellingPrice, customerPrice: storedSellingPrice }
          : {}),
        ...(storedMrp !== undefined ? { mrp: storedMrp } : {}),
        ...(data.moq !== undefined ? { moq: data.moq } : {}),
        ...(tiersBuild.value !== undefined ? { wholesaleTiers: tiersBuild.value } : {}),
        adminManaged: true,
        lockedFields: Array.from(
          new Set([
            ...(product.lockedFields || []),
            'wholesaleTiers',
            ...(storedSellingPrice !== undefined ? ['price', 'customerPrice'] : []),
            ...(storedMrp !== undefined ? ['mrp'] : []),
          ])
        ),
      },
      include: {
        seller: { select: { id: true, brandName: true } },
        categoryRef: { select: { id: true, name: true } },
      },
    });

    if (data.variants && data.variants.length > 0) {
      await syncLinkedChildVariantRows({
        parentId: product.id,
        variants: data.variants,
        parentStock: product.stock,
      });
    }

    await logAudit(admin.userId!, 'ADMIN_UPDATE_PRODUCT_PRICING_UNIT', product.id, {
      title: updated.title,
      oldSellingPriceINR,
      newSellingPriceINR: nextSellingPriceINR,
      unit: data.unit ?? null,
      tiersCount: data.wholesaleTiers?.length ?? null,
      variantsCount: data.variants?.length ?? null,
    });

    await clearDeletedProductTombstone(product.id);
    const updatedVariantDbMap = await fetchVariantDbMapForProducts([product.id]);
    revalidateStorefrontForProduct(product.id, updated.category);

    return NextResponse.json({
      success: true,
      product: buildAdminProductDto(
        updated as unknown as Record<string, unknown>,
        true,
        updatedVariantDbMap
      ),
    });
  } catch (error: unknown) {
    console.error('Admin update product pricing/unit error:', error);
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    return NextResponse.json({ error: 'Failed to update pricing and unit' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// DELETE /api/admin/product-management/products/:id
// ---------------------------------------------------------------------------
export async function handleDeleteAdminManageProduct(
  _req: NextRequest,
  { params }: RouteContext
) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;

    const catalogItem = findCatalogJsonProductById(id);
    const linkedChildIds = catalogItem ? getLinkedVariantChildIdsForParent(id) : [];
    const targetIds = Array.from(new Set([id, ...linkedChildIds]));

    const product = await prisma.product.findUnique({
      where: { id },
      select: { id: true, title: true, category: true, source: true, sellerId: true },
    });

    if (!product && !catalogItem) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    const displayTitle =
      product?.title || (catalogItem?.name as string) || (catalogItem?.title as string) || id;
    const categoryName =
      product?.category ||
      (typeof catalogItem?.category === 'string'
        ? normalizeCategoryName(catalogItem.category) || catalogItem.category
        : null);

    let persistedTombstoneInTx = false;
    let deletedCount = 0;

    if (catalogItem) {
      // Hard-delete Product row(s) from PostgreSQL and atomically record AuditLog tombstone(s)
      // so static products.json fallback entries never reappear on storefront or admin pages.
      try {
        await prisma.$transaction(async (tx) => {
          const txAudit = (
            tx as unknown as {
              auditLog?: { create?: (args: { data: Record<string, unknown> }) => Promise<unknown> };
            }
          ).auditLog;
          if (!txAudit || typeof txAudit.create !== 'function') {
            throw new Error('AUDIT_LOG_UNAVAILABLE');
          }
          await tx.priceChangeRequest.deleteMany({ where: { productId: { in: targetIds } } });
          if (typeof tx.product.deleteMany === 'function') {
            const res = await tx.product.deleteMany({ where: { id: { in: targetIds } } });
            deletedCount = res?.count ?? 0;
          } else if (product) {
            await tx.product.delete({ where: { id } });
            deletedCount = 1;
          }
          for (const targetId of targetIds) {
            await txAudit.create({
              data: {
                adminId: admin.userId!,
                action: ADMIN_DELETE_PRODUCT_ACTION,
                targetId,
                details: {
                  mode: 'hard_delete_with_tombstone',
                  parentId: id,
                  title: displayTitle,
                  category: categoryName,
                  source: product?.source || 'EKORA_OFFICIAL',
                  sellerId: product?.sellerId || null,
                },
              },
            });
          }
        });
        persistedTombstoneInTx = true;
      } catch (txErr) {
        // Fallback if AuditLog table is unavailable: hide in DB so products.json cannot re-expose it.
        if (product) {
          await prisma.product.updateMany({
            where: { id: { in: targetIds } },
            data: {
              isActive: false,
              status: ProductStatus.REJECTED,
              supplierAvailable: false,
              adminManaged: true,
            },
          });
        } else {
          const officialUser = await prisma.user.upsert({
            where: { email: 'official@ekorabazaar.in' },
            update: {},
            create: { email: 'official@ekorabazaar.in', role: 'SELLER' },
          });
          const officialSeller = await prisma.seller.upsert({
            where: { id: 'EKO-OFFICIAL-01' },
            update: {},
            create: {
              id: 'EKO-OFFICIAL-01',
              userId: officialUser.id,
              brandName: 'Ekora Official Supplier',
              accountStatus: 'ACTIVE',
              applicationStatus: 'APPROVED',
            },
          });
          const rawPricePaise = Math.round(
            (typeof catalogItem.price === 'number'
              ? catalogItem.price
              : parseFloat(String(catalogItem.price || '0'))) * 100
          );
          await prisma.product.create({
            data: {
              id: String(catalogItem.id),
              title: displayTitle,
              description: (catalogItem.description as string) || null,
              price: rawPricePaise,
              customerPrice: rawPricePaise,
              stock: 0,
              status: ProductStatus.REJECTED,
              isActive: false,
              supplierAvailable: false,
              adminManaged: true,
              sellerId: officialSeller.id,
              source: 'EKORA_OFFICIAL',
              category: categoryName || 'General Silicone Moulds',
              imageUrl: (catalogItem.image as string) || '/og-image.jpg',
            },
          });
        }
        console.warn(
          'Admin delete static product fell back to deactivation (AuditLog unavailable):',
          (txErr as Error)?.message || txErr
        );
      }
    } else {
      await prisma.$transaction(async (tx) => {
        await tx.priceChangeRequest.deleteMany({ where: { productId: id } });
        await tx.product.delete({ where: { id } });
      });
      deletedCount = 1;
    }

    if (!persistedTombstoneInTx) {
      await logAudit(admin.userId!, ADMIN_DELETE_PRODUCT_ACTION, id, {
        mode: catalogItem ? 'deactivate_static_catalog_fallback' : 'hard_delete',
        title: displayTitle,
        category: categoryName,
        source: product?.source || 'EKORA_OFFICIAL',
        sellerId: product?.sellerId || null,
      });
    }

    for (const tid of targetIds) {
      revalidateStorefrontForProduct(tid, categoryName);
    }

    const fullyDeleted = !catalogItem || persistedTombstoneInTx;
    return NextResponse.json({
      success: true,
      deleted: fullyDeleted,
      deactivated: !fullyDeleted,
      deletedFromDbCount: deletedCount,
      id,
      message: fullyDeleted
        ? `Deleted "${displayTitle}" from database and storefront.`
        : `Hidden "${displayTitle}" from storefront.`,
    });
  } catch (error: unknown) {
    console.error('Admin delete product error:', error);
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    return NextResponse.json({ error: 'Failed to delete product' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// POST /api/admin/upload-image
// ---------------------------------------------------------------------------
export async function handlePostAdminUploadImage(req: NextRequest) {
  try {
    await requireAdmin();

    if (!isSupabaseConfigured) {
      return NextResponse.json(
        { error: 'Image storage (Supabase) is not configured on this server.' },
        { status: 500 }
      );
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No image file provided' }, { status: 400 });
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: 'Image must be less than 5MB' }, { status: 400 });
    }

    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', ''];
    if (!validTypes.includes((file.type || '').toLowerCase())) {
      return NextResponse.json(
        { error: 'Only JPG, JPEG, PNG, and WEBP files are allowed.' },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const magicBytes = buffer.slice(0, 12);
    const isJpeg = magicBytes[0] === 0xff && magicBytes[1] === 0xd8 && magicBytes[2] === 0xff;
    const isPng =
      magicBytes[0] === 0x89 &&
      magicBytes[1] === 0x50 &&
      magicBytes[2] === 0x4e &&
      magicBytes[3] === 0x47;
    const isWebp =
      magicBytes[0] === 0x52 &&
      magicBytes[1] === 0x49 &&
      magicBytes[2] === 0x46 &&
      magicBytes[3] === 0x46 &&
      magicBytes[8] === 0x57 &&
      magicBytes[9] === 0x45 &&
      magicBytes[10] === 0x42 &&
      magicBytes[11] === 0x50;

    if (!isJpeg && !isPng && !isWebp) {
      return NextResponse.json(
        { error: 'File content does not match a valid image format.' },
        { status: 400 }
      );
    }

    const safeFilename = file.name.replace(/[^a-zA-Z0-9.\-_]/g, '') || 'product.jpg';
    const timestamp = Date.now();
    const random = crypto.randomUUID().slice(0, 8);
    const filePath = `admin/${timestamp}-${random}-${safeFilename}`;

    const { error: uploadError } = await supabaseServer.storage
      .from('product-images')
      .upload(filePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      console.error('Supabase storage upload error:', uploadError);
      return NextResponse.json({ error: 'Failed to upload image to storage' }, { status: 500 });
    }

    const {
      data: { publicUrl },
    } = supabaseServer.storage.from('product-images').getPublicUrl(filePath);

    return NextResponse.json({
      success: true,
      url: publicUrl,
    });
  } catch (error: unknown) {
    console.error('Admin upload product image error:', error);
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
