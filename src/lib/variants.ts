import {
  normalizeProductBasePriceToINR,
  resolveDbProductTiersToINR,
  type NormalizedWholesaleTier,
} from '@/lib/pricing';
import { normalizeProductTitle } from '@/lib/product-title';

export interface ProductVariantNormalized {
  id?: string;
  size: string;
  price: number;
  tiers: NormalizedWholesaleTier[];
  inStock: boolean;
  image?: string;
  color?: string;
  hex?: string;
  weightKg?: number;
}

export interface VariantResolutionResult {
  tiers: NormalizedWholesaleTier[];
  variants: ProductVariantNormalized[];
  packagingUnit: string | null;
}

const VALID_UNIT_TOKEN_RE =
  /^(ml|l|ltr|litre|litres|liter|liters|mg|g|gm|gms|gram|grams|kg|kgs|pc|pcs|piece|pieces|pack|packs|pair|pairs|set|sets)$/i;

const GENERIC_NON_UNIT_LABELS = new Set([
  '',
  'unit',
  'default',
  'standard',
  'regular',
]);

/**
 * Normalizes unit casing cleanly for customer display (e.g. "100ML" -> "100 ml",
 * "1 KG" -> "1 Kg", "1 L" -> "1 Litre", "500PC" -> "500 pcs", "25GM" -> "25 g").
 * Leaves descriptive non-measurement variant names (e.g. "Peony (3380A)", "SILVER") intact.
 */
export function normalizePackagingUnitLabel(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';

  const match = trimmed.match(
    /^(\d+(?:\.\d+)?)\s*(ml|l|ltr|litre|litres|liter|liters|mg|g|gm|gms|gram|grams|kg|kgs|pc|pcs|piece|pieces|pack|packs|pair|pairs|set|sets)(?:\s*(\([^)]+\)))?$/i
  );
  if (!match) {
    const setPackMatch = trimmed.match(/^(set|pack|pair)\s+of\s+(\d+)\s*(?:pcs|pc|pieces|piece)?$/i);
    if (setPackMatch) {
      const noun = setPackMatch[1].charAt(0).toUpperCase() + setPackMatch[1].slice(1).toLowerCase();
      return `${noun} of ${setPackMatch[2]} pcs`;
    }
    return trimmed;
  }

  const numStr = match[1];
  const numVal = parseFloat(numStr);
  const rawUnit = match[2].toLowerCase();
  const suffix = match[3] ? ` ${match[3].trim()}` : '';

  let normUnit = rawUnit;
  if (rawUnit === 'ml') normUnit = 'ml';
  else if (rawUnit === 'mg') normUnit = 'mg';
  else if (rawUnit === 'g' || rawUnit === 'gm' || rawUnit === 'gms' || rawUnit === 'gram' || rawUnit === 'grams') normUnit = 'g';
  else if (rawUnit === 'kg' || rawUnit === 'kgs') normUnit = 'Kg';
  else if (rawUnit === 'l' || rawUnit === 'ltr' || rawUnit === 'litre' || rawUnit === 'litres' || rawUnit === 'liter' || rawUnit === 'liters') {
    normUnit = numVal === 1 ? 'Litre' : 'Litres';
  } else if (rawUnit === 'pc' || rawUnit === 'pcs' || rawUnit === 'piece' || rawUnit === 'pieces') {
    normUnit = numVal === 1 ? 'pc' : 'pcs';
  } else if (rawUnit === 'pack' || rawUnit === 'packs') {
    normUnit = numVal === 1 ? 'Pack' : 'Packs';
  } else if (rawUnit === 'pair' || rawUnit === 'pairs') {
    normUnit = numVal === 1 ? 'Pair' : 'Pairs';
  } else if (rawUnit === 'set' || rawUnit === 'sets') {
    normUnit = numVal === 1 ? 'Set' : 'Sets';
  }

  return `${numStr} ${normUnit}${suffix}`;
}

function isMeasurementUnitLabel(label?: string | null): boolean {
  if (!label) return false;
  const trimmed = label.trim();
  if (GENERIC_NON_UNIT_LABELS.has(trimmed.toLowerCase())) return false;
  if (/^\d+(?:\.\d+)?\s*[a-zA-Z]+/.test(trimmed)) {
    const tokenMatch = trimmed.match(/^\d+(?:\.\d+)?\s*([a-zA-Z]+)/);
    return Boolean(tokenMatch && VALID_UNIT_TOKEN_RE.test(tokenMatch[1]));
  }
  return /^(?:set|pack|pair)\s+of\s+\d+/i.test(trimmed);
}

/**
 * Reads an admin- or DB-explicit packaging unit from a Product record
 * (stored inside `wholesaleTiers.unit` or top-level unit fields).
 */
export function extractExplicitDbUnit(product?: Record<string, unknown> | null): string | null {
  if (!product || typeof product !== 'object') return null;
  const rawWholesale = product.wholesaleTiers as Record<string, unknown> | unknown[] | null | undefined;
  const wholesaleUnit =
    rawWholesale && !Array.isArray(rawWholesale) && typeof rawWholesale === 'object'
      ? (rawWholesale.unit ?? rawWholesale.packagingUnit)
      : undefined;

  const explicitFields = [
    wholesaleUnit,
    product.unit,
    product.packSize,
    product.netWeight,
    product.volume,
    product.size,
  ];
  for (const field of explicitFields) {
    if (typeof field === 'string' && field.trim()) {
      const normalized = normalizePackagingUnitLabel(field);
      if (
        normalized &&
        normalized.toLowerCase() !== 'paise' &&
        !GENERIC_NON_UNIT_LABELS.has(normalized.toLowerCase())
      ) {
        return normalized;
      }
    }
  }
  return null;
}

/**
 * Extracts an explicit packaging size/weight/count from existing product metadata,
 * title, or explicit description packaging clauses. Never invents missing sizes.
 */
export function extractPackagingUnitFromProduct(
  product?: Record<string, unknown> | null,
  catalogItem?: Record<string, unknown> | null,
  resolvedVariants?: ProductVariantNormalized[]
): string | null {
  const explicitDbUnit = extractExplicitDbUnit(product);
  if (explicitDbUnit && !(Array.isArray(resolvedVariants) && resolvedVariants.length > 1)) {
    return explicitDbUnit;
  }

  if (Array.isArray(resolvedVariants) && resolvedVariants.length === 1) {
    const onlySize = normalizePackagingUnitLabel(resolvedVariants[0]?.size);
    if (onlySize && !GENERIC_NON_UNIT_LABELS.has(onlySize.toLowerCase())) {
      return onlySize;
    }
  }

  const explicitFields = [
    catalogItem?.packSize,
    catalogItem?.netWeight,
    catalogItem?.volume,
    catalogItem?.unit,
    catalogItem?.size,
  ];
  for (const field of explicitFields) {
    if (typeof field === 'string' && field.trim()) {
      const normalized = normalizePackagingUnitLabel(field);
      if (normalized && normalized.toLowerCase() !== 'paise' && !GENERIC_NON_UNIT_LABELS.has(normalized.toLowerCase())) {
        return normalized;
      }
    }
  }

  const title = String(product?.title || product?.name || catalogItem?.name || catalogItem?.title || '');
  const description = String(product?.description || catalogItem?.description || '');
  const isMouldOrContainerTitle = /\b(mould|mold|cavity|cavities|cutter|stamp)\b/i.test(title);

  // Clean out hyphenated output-weight ranges like "(20-25GM)" or "(110GM TO 125GM APOX.)" on moulds
  // so cavity casting estimates are not mistaken for sold unit weight.
  const scrubbedTitle = isMouldOrContainerTitle
    ? title
        .replace(/\(\s*\d+(?:\.\d+)?\s*(?:-|to)\s*\d+(?:\.\d+)?\s*(?:g|gm|gms|gram|grams|ml|oz)[^)]*\)/gi, ' ')
        .replace(/\(\s*\d+(?:\.\d+)?\s*(?:g|gm|gms|gram|grams)\s*(?:approx|apox)\.?\s*\)/gi, ' ')
    : title;

  // 1. Explicit Set / Pack of N pcs in title (e.g. "SET OF 12 PC", "PACK OF 12", "PACK OF 25G")
  const packWeightMatch = scrubbedTitle.match(
    /\bpack\s+of\s+(\d+(?:\.\d+)?)\s*(ml|l|ltr|litre|litres|liter|liters|mg|g|gm|gms|gram|grams|kg|kgs)\b/i
  );
  if (packWeightMatch) {
    return normalizePackagingUnitLabel(`${packWeightMatch[1]} ${packWeightMatch[2]}`);
  }

  const setPackCountMatch = scrubbedTitle.match(/\b(set|pack|pair)\s+of\s+(\d+)\s*(pcs|pc|pieces|piece)?\b/i);
  if (setPackCountMatch) {
    const noun = setPackCountMatch[1].charAt(0).toUpperCase() + setPackCountMatch[1].slice(1).toLowerCase();
    return `${noun} of ${setPackCountMatch[2]} pcs`;
  }

  // 2. Volume / weight measurements in title (ml, Litre, g, gm, Kg, mg)
  const measureMatch = scrubbedTitle.match(
    /(?:^|[\s(|–—\-\/,])(\d+(?:\.\d+)?)\s*(ml|ltr|litres|litre|liters|liter|kgs|kg|mg|gms|gm|grams|gram|g)\b/i
  );
  if (measureMatch) {
    return normalizePackagingUnitLabel(`${measureMatch[1]} ${measureMatch[2]}`);
  }

  // Case-sensitive standalone uppercase/capital L for Litre (e.g. "1L", "5 L", avoiding "Large")
  const litreLMatch = scrubbedTitle.match(/(?:^|[\s(|–—\-\/,])(\d+(?:\.\d+)?)\s*L(?:\b|$)/);
  if (litreLMatch) {
    return normalizePackagingUnitLabel(`${litreLMatch[1]} Litre`);
  }

  // 3. Explicit piece/pack counts in title (e.g. "500PC PER ROLL", "10 PCS", "| 1 PC")
  const pieceMatch = scrubbedTitle.match(/(?:^|[\s(|–—\-\/,])(\d+)\s*(pcs|pc|pieces|piece|packs|pack)\b/i);
  if (pieceMatch) {
    return normalizePackagingUnitLabel(`${pieceMatch[1]} ${pieceMatch[2]}`);
  }

  // 4. Explicit packaging phrases in description (never dimensions or general copy)
  if (description) {
    const descPackMatch = description.match(
      /\b(?:set|pack)\s+of\s+(\d+)\s*(pcs|pc|pieces|piece)\b/i
    );
    if (descPackMatch) {
      return `Set of ${descPackMatch[1]} pcs`;
    }
    const descNetMatch = description.match(
      /\b(?:net\s*(?:wt|weight|vol|volume)|pack\s*size|quantity)\s*[:\-–]\s*(\d+(?:\.\d+)?)\s*(ml|l|ltr|litre|litres|liter|liters|kg|kgs|gm|gms|g|mg|pcs|pc|pieces)\b/i
    );
    if (descNetMatch) {
      return normalizePackagingUnitLabel(`${descNetMatch[1]} ${descNetMatch[2]}`);
    }
  }

  return null;
}

function roundVariantPriceINR(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return value % 1 === 0 ? Math.round(value) : Number(value.toFixed(2));
}

function normalizeRawTierList(
  rawTiers: unknown,
  variantBaseINR: number,
  moq = 1,
  containerInPaise = false
): NormalizedWholesaleTier[] {
  if (!Array.isArray(rawTiers) || rawTiers.length === 0) {
    return variantBaseINR > 0
      ? [{ minQty: moq, maxQty: null, price: variantBaseINR, discountPct: 0 }]
      : [];
  }

  const validRawTiers = rawTiers.filter(
    (t): t is Record<string, unknown> => Boolean(t) && Number((t as Record<string, unknown>).price) > 0
  );
  const firstTierRaw = validRawTiers.length > 0 ? Number(validRawTiers[0].price) : 0;
  const tiersInPaise = containerInPaise || (variantBaseINR > 0 && firstTierRaw >= variantBaseINR * 50);

  const normalized = validRawTiers
    .map((t) => {
      const rawTPrice = Number(t.price);
      const priceINR = roundVariantPriceINR(tiersInPaise ? rawTPrice / 100 : rawTPrice);
      const minQty = Number(t.minQty) || moq;
      const maxQty = t.maxQty !== null && t.maxQty !== undefined ? Number(t.maxQty) : null;
      const discountPct =
        typeof t.discountPct === 'number'
          ? t.discountPct
          : variantBaseINR > 0 && priceINR < variantBaseINR
          ? Number((((variantBaseINR - priceINR) / variantBaseINR) * 100).toFixed(1))
          : 0;
      return {
        ...t,
        minQty,
        maxQty,
        price: priceINR,
        discountPct,
      };
    })
    .filter((t) => t.price > 0)
    .sort((a, b) => a.minQty - b.minQty);

  return normalized.length > 0
    ? normalized
    : variantBaseINR > 0
    ? [{ minQty: moq, maxQty: null, price: variantBaseINR, discountPct: 0 }]
    : [];
}

/**
 * Resolves authoritative wholesale tiers, variants, and single packaging unit
 * across all 5 product sources while keeping PostgreSQL Product.price and explicit
 * variant prices authoritative (no speculative proportional scaling).
 */
export function resolveProductVariantsAndUnit(params: {
  product: Record<string, unknown> | null;
  catalogItem?: Record<string, unknown> | null;
  variantDbMap?: Map<string, Record<string, unknown>>;
}): VariantResolutionResult {
  const { product, catalogItem, variantDbMap } = params;
  const dbBaseInr = product ? normalizeProductBasePriceToINR(product) : 0;
  const dbTiers = product ? resolveDbProductTiersToINR(product, dbBaseInr) : [];
  const moq = Math.max(1, Number(product?.moq || catalogItem?.moq) || 1);

  const rawWholesale = product?.wholesaleTiers as Record<string, unknown> | unknown[] | null | undefined;
  const dbObjVariants =
    rawWholesale && !Array.isArray(rawWholesale) && Array.isArray(rawWholesale.variants)
      ? (rawWholesale.variants as Array<Record<string, unknown>>)
      : null;

  let resolvedVariants: ProductVariantNormalized[] = [];

  // 1. Explicit DB-stored object variants (e.g. wholesaleTiers: { tiers, variants })
  if (dbObjVariants && dbObjVariants.length > 0) {
    const firstVarRaw = Number(dbObjVariants[0]?.price || 0);
    const objVariantsInPaise = dbBaseInr > 0 && firstVarRaw >= dbBaseInr * 50;
    resolvedVariants = dbObjVariants
      .map((v, idx) => {
        const size = normalizePackagingUnitLabel(String(v?.size || '')) || String(v?.size || `Option ${idx + 1}`);
        const rawPrice = Number(v?.price || 0);
        const price = roundVariantPriceINR(
          rawPrice > 0 ? (objVariantsInPaise ? rawPrice / 100 : rawPrice) : dbBaseInr
        );
        const hasExplicitVariantTiers = Array.isArray(v?.tiers) && v.tiers.length > 0;
        const tiers = hasExplicitVariantTiers
          ? normalizeRawTierList(v?.tiers, price, moq, objVariantsInPaise)
          : idx === 0 && dbTiers.length > 0 && Math.abs(price - dbBaseInr) <= 1
          ? dbTiers
          : normalizeRawTierList(v?.tiers, price, moq, objVariantsInPaise);
        return {
          ...(v?.id ? { id: String(v.id) } : {}),
          size,
          price,
          tiers,
          inStock: v?.inStock !== false && (product ? Number(product.stock ?? 0) > 0 : true),
          ...(typeof v?.image === 'string' ? { image: v.image } : {}),
          ...(typeof v?.color === 'string' ? { color: v.color } : {}),
          ...(typeof v?.hex === 'string' ? { hex: v.hex } : {}),
          ...(typeof v?.weightKg === 'number' && v.weightKg > 0 ? { weightKg: v.weightKg } : {}),
        };
      })
      .filter((v) => v.size && v.price > 0);
  } else if (catalogItem && Array.isArray(catalogItem.variants) && catalogItem.variants.length > 0) {
    // 2. Catalog variants synced with live PostgreSQL rows when linked via variant ID (`v.id`)
    const rawVariants = catalogItem.variants as Array<Record<string, unknown>>;
    const productIdStr = product?.id ? String(product.id) : null;

    resolvedVariants = rawVariants
      .map((v, idx): ProductVariantNormalized | null => {
        const size = normalizePackagingUnitLabel(String(v?.size || '')) || String(v?.size || '');
        const vid = v?.id ? String(v.id) : undefined;
        const dbVariantRow =
          vid && vid === productIdStr
            ? product
            : vid && variantDbMap?.has(vid)
            ? variantDbMap.get(vid)!
            : null;

        if (dbVariantRow) {
          // Variant maps directly to a real DB product row (SELLER / SCRAPER grouped items)
          const vDbInr = normalizeProductBasePriceToINR(dbVariantRow);
          const vDbTiers = resolveDbProductTiersToINR(dbVariantRow, vDbInr);
          const vInStock =
            dbVariantRow.isActive !== false &&
            Number(dbVariantRow.stock ?? 0) > 0 &&
            vDbInr > 0 &&
            (!product || Number(product.stock ?? 0) > 0);
          return {
            ...(vid ? { id: vid } : {}),
            size,
            price: vDbInr,
            tiers: vDbTiers,
            inStock: vInStock,
            ...(typeof dbVariantRow.weightKg === 'number' && dbVariantRow.weightKg > 0
              ? { weightKg: dbVariantRow.weightKg }
              : {}),
            ...(typeof v?.image === 'string' ? { image: v.image } : {}),
            ...(typeof v?.color === 'string' ? { color: v.color } : {}),
            ...(typeof v?.hex === 'string' ? { hex: v.hex } : {}),
          };
        }

        const rawJsonPrice = Number(v?.price || 0);
        if (!size || !Number.isFinite(rawJsonPrice) || rawJsonPrice <= 0) {
          return null;
        }

        // Preserve explicit variant prices without speculative scaling.
        // Apply DB base price/tiers only when this variant explicitly matches the parent DB pack
        // (matching `vid === productIdStr`, or Variant 0 without a separate variant ID whose JSON
        // price already aligns with the DB base or matches catalogItem.price).
        const matchesParentPack =
          Boolean(product) &&
          (vid === productIdStr ||
            (!vid && idx === 0 && dbBaseInr > 0 && Math.abs(rawJsonPrice - dbBaseInr) <= 1));

        const price = matchesParentPack ? dbBaseInr : roundVariantPriceINR(rawJsonPrice);
        const tiers =
          matchesParentPack && dbTiers.length > 0
            ? dbTiers
            : normalizeRawTierList(v?.tiers, price, moq, false);

        return {
          ...(vid ? { id: vid } : {}),
          size,
          price,
          tiers,
          inStock: v?.inStock !== false && (product ? Number(product.stock ?? 0) > 0 : true),
          ...(typeof v?.image === 'string' ? { image: v.image } : {}),
          ...(typeof v?.color === 'string' ? { color: v.color } : {}),
          ...(typeof v?.hex === 'string' ? { hex: v.hex } : {}),
          ...(typeof v?.weightKg === 'number' && v.weightKg > 0 ? { weightKg: v.weightKg } : {}),
        };
      })
      .filter((v): v is ProductVariantNormalized => v !== null && v.price > 0);
  }

  const explicitDbUnit = extractExplicitDbUnit(product);
  if (
    explicitDbUnit &&
    (!dbObjVariants || dbObjVariants.length === 0) &&
    resolvedVariants.length === 1
  ) {
    resolvedVariants = [{ ...resolvedVariants[0], size: explicitDbUnit }];
  }

  const effectiveBaseTiers =
    dbTiers.length > 0
      ? dbTiers
      : !product && Array.isArray(catalogItem?.tiers) && catalogItem.tiers.length > 0
      ? normalizeRawTierList(catalogItem.tiers, Number(catalogItem.price || 0), moq, false)
      : [];

  const packagingUnit = extractPackagingUnitFromProduct(product, catalogItem, resolvedVariants);

  return {
    tiers: effectiveBaseTiers,
    variants: resolvedVariants,
    packagingUnit,
  };
}

/**
 * Matches a requested variantLabel cleanly (case-insensitive & unit-normalized)
 * against resolved variants.
 */
export function findMatchingVariant(
  variants: ProductVariantNormalized[],
  variantLabel?: string | null
): ProductVariantNormalized | null {
  if (!variantLabel || !Array.isArray(variants) || variants.length === 0) return null;
  const rawTarget = variantLabel.trim().toLowerCase();
  const normTarget = normalizePackagingUnitLabel(variantLabel).toLowerCase();

  return (
    variants.find((v) => {
      const sRaw = (v.size || '').trim().toLowerCase();
      const cRaw = (v.color || '').trim().toLowerCase();
      const sNorm = normalizePackagingUnitLabel(v.size).toLowerCase();
      return (
        sRaw === rawTarget ||
        sNorm === normTarget ||
        (cRaw && (cRaw === rawTarget || cRaw === normTarget))
      );
    }) || null
  );
}

/**
 * Resolves pricing & display title for a line item (DB or catalog-only),
 * respecting an optional selected variantLabel consistently across Cart & Checkout.
 */
export function resolveLineItemPricing(params: {
  product: Record<string, unknown> | null;
  catalogItem?: Record<string, unknown> | null;
  variantLabel?: string | null;
  quantity: number;
  variantDbMap?: Map<string, Record<string, unknown>>;
}): {
  unitPriceINR: number;
  tiers: NormalizedWholesaleTier[];
  matchedVariant: ProductVariantNormalized | null;
  packagingUnit: string | null;
  displayTitle: string;
} {
  const { product, catalogItem, variantLabel, quantity, variantDbMap } = params;
  const { tiers, variants, packagingUnit } = resolveProductVariantsAndUnit({
    product,
    catalogItem,
    variantDbMap,
  });

  const baseTitle = normalizeProductTitle(
    String(product?.title || product?.name || catalogItem?.name || catalogItem?.title || 'Product'),
    'Product'
  );
  const matchedVariant = findMatchingVariant(variants, variantLabel);

  const syntheticProductForCalc = matchedVariant
    ? {
        price: matchedVariant.price,
        customerPrice: matchedVariant.price,
        _isINR: true,
        wholesaleTiers: matchedVariant.tiers,
        moq: product?.moq ?? catalogItem?.moq ?? 1,
      }
    : product
    ? {
        ...product,
        wholesaleTiers: tiers,
      }
    : {
        price: Number(catalogItem?.price || 0),
        customerPrice: Number(catalogItem?.price || 0),
        _isINR: true,
        wholesaleTiers: tiers,
        moq: catalogItem?.moq ?? 1,
      };

  // Compute tier-aware unit price in INR
  let unitPriceINR = matchedVariant ? matchedVariant.price : (product ? normalizeProductBasePriceToINR(product) : Number(catalogItem?.price || 0));
  const activeTiers = matchedVariant ? matchedVariant.tiers : tiers;
  if (Array.isArray(activeTiers) && activeTiers.length > 0 && unitPriceINR > 0) {
    const qty = Math.max(1, Number(quantity) || 1);
    const matching = activeTiers
      .filter((t) => t && t.price > 0 && qty >= t.minQty)
      .sort((a, b) => b.minQty - a.minQty);
    if (matching.length > 0) {
      unitPriceINR = matching[0].price;
    }
  }
  unitPriceINR = roundVariantPriceINR(unitPriceINR);

  const displayTitle =
    matchedVariant &&
    variants.length > 1 &&
    !baseTitle.toLowerCase().includes(matchedVariant.size.toLowerCase())
      ? `${baseTitle} — ${matchedVariant.size}`
      : baseTitle;

  void syntheticProductForCalc;

  return {
    unitPriceINR,
    tiers: activeTiers,
    matchedVariant,
    packagingUnit: matchedVariant?.size || packagingUnit,
    displayTitle,
  };
}

export function isSingleVariantMeasurement(label?: string | null): boolean {
  return isMeasurementUnitLabel(label);
}
