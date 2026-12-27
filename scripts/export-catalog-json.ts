import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import prisma from '../src/lib/db';
import { getDepartmentForCategory } from '../src/lib/taxonomy';
import { normalizeProductBasePriceToINR, normalizeProductMrpToINR, resolveDbProductTiersToINR } from '../src/lib/pricing';
import { normalizeVariantOptionLabel, resolveProductVariantsAndUnit } from '../src/lib/variants';
import { normalizeProductTitle } from '../src/lib/product-title';
import { resolveCleanProductDescription } from '../src/lib/product-description';
import { isDeprecatedProductId } from '../src/lib/product-redirects';
import { getDeletedProductIds } from '../src/lib/deleted-products';
import { resolveAvailabilityMeta } from '../src/lib/availability';
import dotenv from 'dotenv';
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PRODUCTS_JSON_PATH = path.join(ROOT_DIR, 'src/lib/data/products.json');

export async function exportCatalogJson(): Promise<number> {
  console.log('[Export] Fetching published products from PostgreSQL...');
  const dbProducts = await prisma.product.findMany({
    where: {
      status: 'PUBLISHED',
      isActive: true,
    },
    select: {
      id: true,
      title: true,
      category: true,
      price: true,
      customerPrice: true,
      source: true,
      stock: true,
      supplierAvailable: true,
      imageUrl: true,
      images: true,
      tags: true,
      adminManaged: true,
      lockedFields: true,
      description: true,
      wholesaleTiers: true,
      weightKg: true,
      lengthCm: true,
      breadthCm: true,
      heightCm: true,
      mrp: true,
      displayAlias: true,
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

  console.log(`[Export] Fetched ${dbProducts.length} published products. Filtering deprecated/deleted & formatting JSON...`);
  const deletedIds = await getDeletedProductIds();
  const eligibleProducts = dbProducts.filter((p) => {
    const pid = String(p.id);
    return !isDeprecatedProductId(pid) && !deletedIds.has(pid);
  });
  console.log(`[Export] Keeping ${eligibleProducts.length} non-deprecated active products.`);

  // Load existing products.json to preserve curated studio photos and custom variants
  const existingMap = new Map<string, any>();
  if (fs.existsSync(PRODUCTS_JSON_PATH)) {
    try {
      const existingData = JSON.parse(fs.readFileSync(PRODUCTS_JSON_PATH, 'utf-8'));
      if (Array.isArray(existingData)) {
        for (const item of existingData) {
          if (item.id) existingMap.set(String(item.id), item);
        }
      }
    } catch (e) {
      console.warn('[Export] Note: Could not read existing products.json:', e);
    }
  }

  const isProtectedPhoto = (url?: string | null) =>
    Boolean(
      url &&
      (url.startsWith('/images/') ||
        url.startsWith('/placeholder') ||
        url === '/og-image.jpg' ||
        url.includes('supabase.co/storage'))
    );

  const formatted = eligibleProducts.map((p) => {
    const existing = existingMap.get(String(p.id));
    const isOutOfStock = p.supplierAvailable === false || p.stock <= 0;
    const categoryName = p.category || 'General Silicone Moulds';
    const departmentName = getDepartmentForCategory(categoryName) || 'Precision Studio Moulds';
    const priceRupees = Math.round(normalizeProductBasePriceToINR(p));
    const availMeta = resolveAvailabilityMeta({
      id: p.id,
      category: categoryName,
      stock: p.stock,
      inStock: !isOutOfStock,
      supplierAvailable: p.supplierAvailable,
      price: priceRupees,
      isQuoteOnly: priceRupees <= 0,
    });

    // Wholesale tiers normalized to Rupees from authoritative DB storage — never fabricate fake 5%/10% discounts
    const resolvedTiers = resolveDbProductTiersToINR(p);
    const hasExplicitEmptyTiers = Array.isArray(p.wholesaleTiers) && (p.wholesaleTiers as any[]).length === 0;
    const tiers = hasExplicitEmptyTiers ? [] : resolvedTiers;

    const bulkDiscountAvailable = !isOutOfStock && tiers.length > 1;
    const maxDiscountPct = bulkDiscountAvailable
      ? Math.max(0, ...tiers.map((t: any) => Number(t?.discountPct) || 0))
      : 0;

    // Photo Protection: Preserve user-added placeholders, studio photos, and locked media
    const locked = Array.isArray((p as any).lockedFields) ? ((p as any).lockedFields as string[]) : [];
    const dbImages = Array.isArray((p as any).images) ? ((p as any).images as string[]).filter(Boolean) : [];
    const existingImages = Array.isArray(existing?.images) ? (existing.images as string[]).filter(Boolean) : [];

    const finalImage = isProtectedPhoto(existing?.image)
      ? (isProtectedPhoto(p.imageUrl) ? p.imageUrl! : existing.image)
      : (p.imageUrl || existing?.image || '');

    const hasProtectedMedia =
      isProtectedPhoto(finalImage) ||
      existingImages.some((im) => isProtectedPhoto(im)) ||
      locked.includes('imageUrl') ||
      locked.includes('images');

    const finalImages =
      p.adminManaged && locked.includes('images') && dbImages.length > 0
        ? Array.from(new Set([finalImage, ...dbImages].filter(Boolean)))
        : hasProtectedMedia
          ? (dbImages.some((im) => isProtectedPhoto(im))
              ? Array.from(new Set([finalImage, ...dbImages].filter(Boolean)))
              : existingImages.length > 0
                ? existingImages
                : (dbImages.length > 0 ? Array.from(new Set([finalImage, ...dbImages].filter(Boolean))) : [finalImage].filter(Boolean)))
          : (dbImages.length > 0
              ? Array.from(new Set([finalImage, ...dbImages].filter(Boolean)))
              : (existingImages.length > 0 ? existingImages : [finalImage].filter(Boolean)));

    // Variant Protection: Prefer normalized DB wholesaleTiers.variants when present (canonical source of truth),
    // falling back to existing products.json variants (which are ALREADY in INR Rupees — never speculatively divide by 100).
    const resolvedVariantMeta = resolveProductVariantsAndUnit({
      product: p as Record<string, unknown>,
      catalogItem: existing || null,
    });
    const dbObjVariants =
      p.wholesaleTiers &&
      !Array.isArray(p.wholesaleTiers) &&
      Array.isArray((p.wholesaleTiers as any).variants) &&
      (p.wholesaleTiers as any).variants.length > 0
        ? resolvedVariantMeta.variants
        : undefined;

    const existingVars = Array.isArray(existing?.variants) && existing.variants.length > 0 ? existing.variants : undefined;
    const existingVarByLabel = new Map<string, any>();
    if (existingVars) {
      for (const ev of existingVars) {
        const key = (normalizeVariantOptionLabel(String(ev?.size || '')) || String(ev?.size || '')).toLowerCase();
        if (key && !existingVarByLabel.has(key)) existingVarByLabel.set(key, ev);
      }
    }

    const variants = dbObjVariants
      ? dbObjVariants.map((v: any) => {
          const ev = existingVarByLabel.get((v.size || '').toLowerCase());
          return {
            ...v,
            ...(!v.id && ev?.id ? { id: ev.id } : {}),
            ...(!v.weightKg && ev?.weightKg ? { weightKg: ev.weightKg } : {}),
            ...(!v.image && ev?.image ? { image: ev.image } : {}),
            ...(!v.color && ev?.color ? { color: ev.color } : {}),
            ...(!v.hex && ev?.hex ? { hex: ev.hex } : {}),
          };
        })
      : existingVars;

    // Preserve DB 30 hyper-specific tags or existing curated tags
    const dbTags = Array.isArray((p as any).tags) ? ((p as any).tags as string[]).filter(Boolean) : [];
    const existingTags = Array.isArray(existing?.tags) ? (existing.tags as string[]).filter(Boolean) : [];
    const resolvedTags =
      dbTags.length > 0
        ? dbTags
        : (existingTags.length > 0 ? existingTags : [categoryName.toLowerCase()]);

    const normalizedName = normalizeProductTitle(p.title);
    const positiveNum = (val: unknown): number | undefined => {
      const n = Number(val);
      return Number.isFinite(n) && n > 0 ? n : undefined;
    };
    const resolvedWeightKg = positiveNum(p.weightKg) ?? positiveNum(existing?.weightKg);
    const resolvedLengthCm = positiveNum(p.lengthCm) ?? positiveNum(existing?.lengthCm);
    const resolvedBreadthCm = positiveNum(p.breadthCm) ?? positiveNum(existing?.breadthCm);
    const resolvedHeightCm = positiveNum(p.heightCm) ?? positiveNum(existing?.heightCm);
    const resolvedMrp = positiveNum(normalizeProductMrpToINR(p)) ?? positiveNum(existing?.mrp);

    return {
      id: p.id,
      name: normalizedName,
      category: categoryName,
      description: resolveCleanProductDescription({
        title: normalizedName,
        category: categoryName,
        department: departmentName,
        description: p.description || existing?.description || '',
      }),
      price: priceRupees,
      ...(resolvedMrp !== undefined ? { mrp: resolvedMrp } : {}),
      ...(resolvedWeightKg !== undefined ? { weightKg: resolvedWeightKg } : {}),
      ...(resolvedLengthCm !== undefined ? { lengthCm: resolvedLengthCm } : {}),
      ...(resolvedBreadthCm !== undefined ? { breadthCm: resolvedBreadthCm } : {}),
      ...(resolvedHeightCm !== undefined ? { heightCm: resolvedHeightCm } : {}),
      bulkDiscountAvailable,
      maxDiscount: maxDiscountPct,
      image: finalImage,
      ...(finalImages.length > 1 ? { images: finalImages } : {}),
      tiers,
      ...(resolvedVariantMeta.packagingUnit ? { packagingUnit: resolvedVariantMeta.packagingUnit } : {}),
      ...(variants && variants.length > 0 ? { variants } : {}),
      tags: resolvedTags,
      department: departmentName,
      disciplines: Array.isArray(existing?.disciplines) && existing.disciplines.length > 0
        ? existing.disciplines
        : [],
      ...(existing?.fragranceNotes ? { fragranceNotes: existing.fragranceNotes } : {}),
      ...(existing?.usageLevels ? { usageLevels: existing.usageLevels } : {}),
      ...(existing?.weightIncludesGlass ? { weightIncludesGlass: existing.weightIncludesGlass } : {}),
      ...((p as any).displayAlias ? { displayAlias: (p as any).displayAlias } : {}),
      isQuoteOnly: availMeta.status === 'QUOTE_ONLY' || priceRupees <= 0,
      inStock: availMeta.isPurchasable,
      availabilityStatus: availMeta.status,
      availabilityReason: availMeta.reason,
    };
  });

  // Atomic write via temp file
  const tmpPath = `${PRODUCTS_JSON_PATH}.tmp`;
  fs.mkdirSync(path.dirname(PRODUCTS_JSON_PATH), { recursive: true });
  fs.writeFileSync(tmpPath, JSON.stringify(formatted, null, 2), 'utf-8');
  fs.renameSync(tmpPath, PRODUCTS_JSON_PATH);

  console.log(`[Export] Successfully exported ${formatted.length} products to ${PRODUCTS_JSON_PATH}`);
  return formatted.length;
}

if (process.argv[1] && process.argv[1].endsWith('export-catalog-json.ts')) {
  exportCatalogJson()
    .then((count) => {
      console.log(`Export finished. Total: ${count}`);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Export error:', err);
      process.exit(1);
    });
}
