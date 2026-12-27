import {
  isPaiseProductSource,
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
  stock?: number;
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
  'request pack size',
  'pack size on request',
  'per listed pack',
  'per listing',
  'size unverified',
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

/**
 * Normalizes spacing and unit formatting across single or compound (" / "-separated) variant labels.
 * E.g. "Wine Red / 10gram" -> "Wine Red / 10 g", "100 pcs / 10*3mm(small)" -> "100 pcs / 10*3mm (small)".
 */
export function normalizeVariantOptionLabel(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const collapsed = raw.trim().replace(/\s+/g, ' ');
  if (!collapsed) return '';
  if (!collapsed.includes('/')) {
    return normalizePackagingUnitLabel(collapsed.replace(/(\S)\(/g, '$1 (')) || collapsed;
  }
  return collapsed
    .split('/')
    .map((seg) => {
      const cleanSeg = seg.trim().replace(/\s+/g, ' ').replace(/(\S)\(/g, '$1 (');
      return normalizePackagingUnitLabel(cleanSeg) || cleanSeg;
    })
    .filter(Boolean)
    .join(' / ');
}

function canonicalVariantKey(v: { size?: string; color?: string }): string {
  const normSegs = normalizeVariantOptionLabel(v.size || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  const normColor = String(v.color || '').trim().replace(/\s+/g, ' ').toLowerCase();
  return `${normSegs}||${normColor}`;
}

function preferDisplayLabel(current: string, candidate: string): string {
  const isAllCaps = (s: string) => s === s.toUpperCase() && s !== s.toLowerCase();
  const isAllLower = (s: string) => s === s.toLowerCase() && s !== s.toUpperCase();
  if (isAllCaps(current) && !isAllCaps(candidate)) return candidate;
  if (isAllLower(current) && !isAllLower(candidate) && !isAllCaps(candidate)) return candidate;
  return current;
}

function dedupeResolvedVariants(variants: ProductVariantNormalized[]): ProductVariantNormalized[] {
  if (variants.length <= 1) return variants;
  const byKey = new Map<string, ProductVariantNormalized>();
  for (const v of variants) {
    const key = canonicalVariantKey(v);
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, v);
      continue;
    }
    const existingInStock = existing.inStock !== false;
    const candidateInStock = v.inStock !== false;
    const preferCandidate =
      (!existingInStock && candidateInStock) ||
      (existingInStock === candidateInStock &&
        Math.abs(existing.price - v.price) <= 1 &&
        preferDisplayLabel(existing.size, v.size) !== existing.size);

    const kept = preferCandidate ? { ...v } : { ...existing };
    const other = preferCandidate ? existing : v;
    if (!kept.weightKg && other.weightKg) kept.weightKg = other.weightKg;
    if (!kept.image && other.image) kept.image = other.image;
    if (!kept.color && other.color) kept.color = other.color;
    if (!kept.hex && other.hex) kept.hex = other.hex;
    if (kept.tiers.length === 0 && other.tiers.length > 0) kept.tiers = other.tiers;
    kept.size = preferDisplayLabel(kept.size, other.size);
    byKey.set(key, kept);
  }
  return Array.from(byKey.values());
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
  _rawTiers: unknown,
  variantBaseINR: number,
  moq = 1,
  _containerInPaise = false
): NormalizedWholesaleTier[] {
  return variantBaseINR > 0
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
    const rawWholesaleObj = rawWholesale as Record<string, unknown>;
    const variantPrices = dbObjVariants
      .map((v) => Number(v?.price || 0))
      .filter((n) => Number.isFinite(n) && n > 0);
    const firstVarRaw = variantPrices[0] || 0;
    const isExplicitInr =
      rawWholesaleObj.currency === 'INR' ||
      rawWholesaleObj.unit === 'INR' ||
      rawWholesaleObj.unit === 'rupees';
    const isExplicitPaise =
      rawWholesaleObj.isPaise === true ||
      rawWholesaleObj.unit === 'paise' ||
      rawWholesaleObj.currency === 'PAISE';
    let objVariantsInPaise = false;
    if (isExplicitPaise) {
      objVariantsInPaise = true;
    } else if (!isExplicitInr && dbBaseInr > 0 && variantPrices.length > 0) {
      const matchesBaseInr = variantPrices.some(
        (vp) => Math.abs(vp - dbBaseInr) <= Math.max(1, dbBaseInr * 0.1)
      );
      const matchesBasePaise = variantPrices.some(
        (vp) => Math.abs(vp - dbBaseInr * 100) <= Math.max(100, dbBaseInr * 10)
      );
      if (matchesBasePaise && !matchesBaseInr) {
        objVariantsInPaise = true;
      } else if (!matchesBaseInr && isPaiseProductSource(product?.source as string | null | undefined)) {
        objVariantsInPaise = firstVarRaw >= dbBaseInr * 10;
      } else if (!matchesBaseInr) {
        objVariantsInPaise = firstVarRaw >= dbBaseInr * 50;
      }
    }
    resolvedVariants = dbObjVariants
      .map((v, idx) => {
        const size = normalizeVariantOptionLabel(String(v?.size || '')) || String(v?.size || `Option ${idx + 1}`);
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
        const rawStock =
          typeof v?.stock === 'number' && Number.isFinite(v.stock)
            ? Math.max(0, Math.floor(v.stock))
            : undefined;
        return {
          ...(v?.id ? { id: String(v.id) } : {}),
          size,
          price,
          tiers,
          inStock:
            v?.inStock !== false &&
            (rawStock !== undefined ? rawStock > 0 : true) &&
            (product ? Number(product.stock ?? 0) > 0 : true),
          ...(rawStock !== undefined ? { stock: rawStock } : {}),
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
        const size = normalizeVariantOptionLabel(String(v?.size || '')) || String(v?.size || '');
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

        const rawStock =
          typeof v?.stock === 'number' && Number.isFinite(v.stock)
            ? Math.max(0, Math.floor(v.stock))
            : undefined;
        return {
          ...(vid ? { id: vid } : {}),
          size,
          price,
          tiers,
          inStock:
            v?.inStock !== false &&
            (rawStock !== undefined ? rawStock > 0 : true) &&
            (product ? Number(product.stock ?? 0) > 0 : true),
          ...(rawStock !== undefined ? { stock: rawStock } : {}),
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

  resolvedVariants = dedupeResolvedVariants(resolvedVariants);

  // Safeguard against severely inverted bulk-drum pricing (e.g. a 215 Kg drum priced <= 20 Kg pack)
  if (resolvedVariants.length > 1) {
    const parseWeightKg = (v: ProductVariantNormalized): number | null => {
      if (typeof v.weightKg === 'number' && v.weightKg > 0) return v.weightKg;
      const m = v.size.match(/(\d+(?:\.\d+)?)\s*(kg|kgs|l|ltr|litre|litres|liter|liters)\b/i);
      return m ? Number(m[1]) : null;
    };
    const maxNonDrumKgPrice = resolvedVariants.reduce((max, v) => {
      if (/drum/i.test(v.size)) return max;
      const kg = parseWeightKg(v);
      if (kg !== null && kg >= 5 && v.price > max) return v.price;
      return max;
    }, 0);
    if (maxNonDrumKgPrice > 0) {
      resolvedVariants = resolvedVariants.map((v) => {
        const kg = parseWeightKg(v);
        return /drum/i.test(v.size) && kg !== null && kg >= 50 && v.price <= maxNonDrumKgPrice
          ? { ...v, inStock: false, stock: 0 }
          : v;
      });
    }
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
  const normTarget = normalizeVariantOptionLabel(variantLabel).toLowerCase();

  return (
    variants.find((v) => {
      const sRaw = (v.size || '').trim().toLowerCase();
      const cRaw = (v.color || '').trim().toLowerCase();
      const sNorm = normalizeVariantOptionLabel(v.size).toLowerCase();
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

  // Compute flat unit price in INR (bulk quantity discounts have been removed platform-wide)
  const rawUnitPrice = matchedVariant
    ? matchedVariant.price
    : product
    ? normalizeProductBasePriceToINR(product)
    : Number(catalogItem?.price || 0);
  const unitPriceINR = roundVariantPriceINR(rawUnitPrice);
  const activeTiers = matchedVariant ? matchedVariant.tiers : tiers;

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

/**
 * Formats an explicit standard unit comparison string (e.g. "₹280/Kg", "₹32/100 g", "₹4/pc")
 * ONLY when priceINR > 0 and an explicit net weight, volume, or multi-piece count (> 1) is verified.
 * Never invents missing quantities.
 */
export function formatPricePerStandardUnit(
  priceINR: number,
  packagingLabel?: string | null
): string | null {
  if (!Number.isFinite(priceINR) || priceINR <= 0 || !packagingLabel) return null;
  const text = String(packagingLabel).trim();
  if (!text) return null;

  // Match weight / volume e.g. "100 g", "500 ml", "1 Kg", "1.5 Litres", "Pack of 50 pcs", "10 moulds"
  const measMatch = text.match(
    /^(\d+(?:\.\d+)?)\s*(ml|l|ltr|litre|litres|liter|liters|g|gm|gms|gram|grams|kg|kgs)\b/i
  );
  if (measMatch) {
    const val = parseFloat(measMatch[1]);
    const unit = measMatch[2].toLowerCase();
    if (!Number.isFinite(val) || val <= 0) return null;

    if (unit === 'g' || unit === 'gm' || unit === 'gms' || unit === 'gram' || unit === 'grams') {
      if (val >= 1000) {
        const perKg = Math.round(priceINR / (val / 1000));
        return `₹${perKg.toLocaleString('en-IN')}/Kg`;
      }
      const per100g = priceINR / (val / 100);
      const formatted = per100g >= 10 ? Math.round(per100g).toLocaleString('en-IN') : per100g.toFixed(1);
      return `₹${formatted}/100 g`;
    }
    if (unit === 'kg' || unit === 'kgs') {
      const perKg = priceINR / val;
      const formatted = perKg >= 10 ? Math.round(perKg).toLocaleString('en-IN') : perKg.toFixed(1);
      return `₹${formatted}/Kg`;
    }
    if (unit === 'ml') {
      if (val >= 1000) {
        const perL = Math.round(priceINR / (val / 1000));
        return `₹${perL.toLocaleString('en-IN')}/L`;
      }
      const per100ml = priceINR / (val / 100);
      const formatted = per100ml >= 10 ? Math.round(per100ml).toLocaleString('en-IN') : per100ml.toFixed(1);
      return `₹${formatted}/100 ml`;
    }
    if (unit === 'l' || unit === 'ltr' || unit === 'litre' || unit === 'litres' || unit === 'liter' || unit === 'liters') {
      const perL = priceINR / val;
      const formatted = perL >= 10 ? Math.round(perL).toLocaleString('en-IN') : perL.toFixed(1);
      return `₹${formatted}/L`;
    }
  }

  // Match multi-piece counts (> 1) e.g. "Set of 12 pcs", "50 pcs", "10 moulds"
  const setMatch = text.match(/\b(?:set|pack|pair)\s+of\s+(\d+)\s*(?:pcs|pc|pieces|piece|moulds|mould)?\b/i);
  const directCountMatch = text.match(/^(\d+)\s*(pcs|pc|pieces|piece|moulds|mould|packs|pack|sets|set|pairs|pair|sheets|sheet)\b/i);
  const count = setMatch
    ? parseInt(setMatch[1], 10)
    : directCountMatch
    ? parseInt(directCountMatch[1], 10)
    : 0;
  if (count > 1) {
    const unitNoun = directCountMatch && directCountMatch[2].toLowerCase().startsWith('mould') ? 'mould' : 'pc';
    const perUnit = priceINR / count;
    const formatted = perUnit >= 10 ? Math.round(perUnit).toLocaleString('en-IN') : perUnit.toFixed(2).replace(/\.00$/, '');
    return `₹${formatted}/${unitNoun}`;
  }

  return null;
}
