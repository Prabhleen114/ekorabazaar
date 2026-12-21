export {
  STANDARD_SHIPPING_BASE_INR,
  STANDARD_SHIPPING_BASE_WEIGHT_KG,
  STANDARD_SHIPPING_ADDITIONAL_RATE_PER_500G,
  STANDARD_SHIPPING_ADDITIONAL_RATE_PER_KG,
  EXPRESS_SHIPPING_RATE_PER_KG,
  INTERNATIONAL_SHIPPING_RATE_PER_KG,
  DEFAULT_ITEM_WEIGHT_KG,
  GLASS_PACKAGING_WEIGHT_KG,
  type ShippingMethod,
  type ShippingBreakdown,
  calculateWeightBasedShipping,
} from './shipping';

/**
 * Normalizes any product representation (DB, catalog JSON, seller product)
 * into a single canonical base price in Indian Rupees (INR).
 *
 * Enforces the system-wide INR pricing convention:
 * - Scraper/Admin/Seller DB products (stored in Rupees, e.g. 49, 91, 20, 240, 358) -> returns 49, 91, 20, 240, 358
 * - Catalog/Official DB products (stored in Paise, e.g. 24000, 6000, 33500) -> returns 240, 60, 335
 * - Static JSON catalog products (stored in Rupees, e.g. 45, 195, 20) -> returns 45, 195, 20
 */
export function normalizeProductBasePriceToINR(product: any): number {
  if (!product) return 0;

  // If already flagged or normalized to INR, never convert again
  if (product._isINR || product.currency === "INR") {
    const val = Number(product.customerPrice ?? product.price ?? 0);
    return isNaN(val) || val <= 0 ? 0 : val;
  }

  let raw = 0;
  if (product.customerPrice !== null && product.customerPrice !== undefined && Number(product.customerPrice) > 0) {
    raw = Number(product.customerPrice);
  } else if (product.price !== null && product.price !== undefined && Number(product.price) > 0) {
    raw = Number(product.price);
  }

  if (isNaN(raw) || raw <= 0) return 0;

  // 1. Explicit paise flags
  if (product.isPaise || product.unit === "paise") {
    return raw / 100;
  }

  // 2. Cross-reference with wholesale tiers if present (deterministic ground truth)
  const rawTiersContainer = product.wholesaleTiers || product.tiers;
  const rawTiers = Array.isArray(rawTiersContainer)
    ? rawTiersContainer
    : (rawTiersContainer && typeof rawTiersContainer === "object" && Array.isArray(rawTiersContainer.tiers))
    ? rawTiersContainer.tiers
    : null;
  if (Array.isArray(rawTiers) && rawTiers.length > 0) {
    const firstTierPrice = Number(rawTiers[0]?.price ?? rawTiers[0]?.priceINR);
    if (!isNaN(firstTierPrice) && firstTierPrice > 0) {
      // If raw is 50x+ the first tier, raw was stored in paise scale (e.g. 65000 paise vs ₹650 tier, or 22500 paise vs ₹225 tier)
      if (raw >= firstTierPrice * 50) {
        return raw / 100;
      }
      // If raw matches the first tier within normal discount/margin range (<= 1.5x)
      if (raw <= firstTierPrice * 1.5) {
        // CATALOG and EKORA_OFFICIAL tables store paise (e.g. 28000 paise base and 28000 paise tier)
        if (product.source === "CATALOG" || product.source === "EKORA_OFFICIAL") {
          return raw / 100;
        }
        // SELLER, SCRAPER, ADMIN, and static catalog JSON store Rupees (e.g. 358 rupees base and 358 rupees tier)
        return raw;
      }
    }
  }

  // 3. Fallback source-specific defaults for products without tiers or with empty tiers:
  // - CATALOG & EKORA_OFFICIAL: DB tables store paise (e.g. 24000 = ₹240, 28000 = ₹280)
  if (product.source === "CATALOG") return raw / 100;
  if (product.source === "EKORA_OFFICIAL") return raw / 100;

  // - SELLER, SCRAPER, ADMIN, and static catalog JSON store Rupees (e.g. 358, 237, 49)
  return raw;
}

/**
 * Returns true if the product's database source stores monetary integers in paise.
 */
export function isPaiseProductSource(source?: string | null): boolean {
  return source === "CATALOG" || source === "EKORA_OFFICIAL";
}

/**
 * Normalizes a product's MRP into Indian Rupees (INR), respecting the DB source convention.
 */
export function normalizeProductMrpToINR(product: any): number | null {
  if (!product) return null;
  const rawMrp = product.mrp;
  if (rawMrp === null || rawMrp === undefined) return null;
  const num = Number(rawMrp);
  if (isNaN(num) || num <= 0) return null;

  if (product._isINR || product.currency === "INR") {
    return num;
  }
  if (product.isPaise || product.unit === "paise" || isPaiseProductSource(product.source)) {
    return num / 100;
  }
  return num;
}

/**
 * Converts a Rupee (INR) integer/decimal amount into the product's existing DB storage unit
 * (paise for CATALOG/EKORA_OFFICIAL, integer Rupees for SELLER/SCRAPER/ADMIN).
 */
export function convertINRToProductStorageUnit(amountINR: number, source?: string | null): number {
  if (isNaN(amountINR) || amountINR <= 0) return 0;
  if (isPaiseProductSource(source)) {
    return Math.round(amountINR * 100);
  }
  return Math.round(amountINR);
}

/**
 * Converts a staged PRICE_CHANGED payload into the target Product.price storage unit
 * (paise for CATALOG/EKORA_OFFICIAL, integer rupees for SELLER/SCRAPER/ADMIN).
 */
export function resolveAppliedProductPrice(
  afterData: { price?: unknown; priceINR?: unknown; priceUnit?: unknown },
  targetSource?: string | null
): number {
  const priceINR = Number(afterData?.priceINR);
  if (Number.isFinite(priceINR) && priceINR > 0) {
    return convertINRToProductStorageUnit(priceINR, targetSource);
  }
  const rawPrice = Number(afterData?.price);
  if (!Number.isFinite(rawPrice) || rawPrice <= 0) {
    return 0;
  }
  if (afterData?.priceUnit === "paise") {
    return isPaiseProductSource(targetSource)
      ? Math.round(rawPrice)
      : Math.round(rawPrice / 100);
  }
  // Legacy staging rows stored after.price in rupees
  return convertINRToProductStorageUnit(rawPrice, targetSource);
}

/**
 * Bulk quantity pricing has been removed platform-wide.
 * Preserves object-shaped pack-size variants/unit (clearing any `tiers` arrays)
 * and strips legacy array-shaped bulk tier lists to `null`.
 */
export function syncWholesaleTiersWithSellingPrice(
  rawTiers: any,
  _oldBasePriceINR: number,
  _newSellingPriceINR: number,
  _source?: string | null
): any {
  if (rawTiers === null || rawTiers === undefined) {
    return rawTiers;
  }
  if (Array.isArray(rawTiers)) {
    return null;
  }
  if (typeof rawTiers === "object") {
    const obj = rawTiers as Record<string, unknown>;
    const hasUnit = typeof obj.unit === "string" && obj.unit.trim().length > 0;
    const hasVariants = Array.isArray(obj.variants) && obj.variants.length > 0;
    if (!hasUnit && !hasVariants) {
      return null;
    }
    return {
      ...(hasUnit ? { unit: obj.unit } : {}),
      tiers: [],
      ...(hasVariants
        ? {
            variants: (obj.variants as Array<Record<string, unknown>>).map((v) => ({
              ...v,
              tiers: [],
            })),
          }
        : {}),
    };
  }
  return null;
}

/**
 * Normalizes a raw wholesale tier price to Indian Rupees (INR).
 * Suitable for UI components, catalog display, and pricing tables.
 *
 * @param rawTierPrice The tier price authored (may be in rupees e.g. 140 or paise e.g. 14000)
 * @param basePriceINR The product base price in canonical INR (Rupees)
 */
export function normalizeTierPriceToINR(rawTierPrice: number, basePriceINR: number): number {
  if (!rawTierPrice || isNaN(rawTierPrice) || rawTierPrice <= 0) return 0;
  if (!basePriceINR || isNaN(basePriceINR) || basePriceINR <= 0) {
    return rawTierPrice >= 1000 ? rawTierPrice / 100 : rawTierPrice;
  }

  // If rawTierPrice > basePriceINR * 1.5, it was authored in paise scale (e.g. 14000 paise vs ₹240 base)
  if (rawTierPrice > basePriceINR * 1.5) {
    return rawTierPrice / 100;
  }
  // Otherwise, it was authored in rupee scale (e.g. 140 rupees vs ₹240 base)
  return rawTierPrice;
}

export interface NormalizedWholesaleTier {
  minQty: number;
  maxQty: number | null;
  price: number;
  discountPct: number;
  [key: string]: any;
}

/**
 * Resolves the authoritative flat unit price tier (in INR) for a database product record.
 * Bulk quantity discount tiers have been removed platform-wide.
 */
export function resolveDbProductTiersToINR(
  product: any,
  basePriceINR?: number
): NormalizedWholesaleTier[] {
  if (!product) return [];
  const effectiveBase =
    basePriceINR !== undefined && !isNaN(basePriceINR) && basePriceINR > 0
      ? basePriceINR
      : normalizeProductBasePriceToINR(product);

  if (!effectiveBase || isNaN(effectiveBase) || effectiveBase <= 0) {
    return [];
  }

  const moq = Math.max(1, Number(product.moq) || 1);
  return [{ minQty: moq, maxQty: null, price: effectiveBase, discountPct: 0 }];
}

/**
 * Normalizes a raw wholesale tier price to integer paise.
 * Defaults to `basePriceIsPaise = true` (matching legacy contract `basePaise`);
 * pass `basePriceIsPaise = false` when supplying a base price in INR rupees.
 */
export function normalizeTierPriceToPaise(
  rawTierPrice: number,
  basePricePaiseOrINR: number,
  basePriceIsPaise: boolean = true
): number {
  if (!rawTierPrice || isNaN(rawTierPrice) || rawTierPrice <= 0) return 0;
  const basePriceINR = basePriceIsPaise ? basePricePaiseOrINR / 100 : basePricePaiseOrINR;
  const inr = normalizeTierPriceToINR(rawTierPrice, basePriceINR);
  return Math.round(inr * 100);
}

/**
 * Normalizes a raw wholesale tier price to Indian Rupees (INR).
 * Defaults to `basePriceIsPaise = true` (matching legacy contract `basePaise`);
 * pass `basePriceIsPaise = false` when supplying a base price in INR rupees.
 */
export function normalizeTierPriceToRupees(
  rawTierPrice: number,
  basePricePaiseOrINR: number,
  basePriceIsPaise: boolean = true
): number {
  const basePriceINR = basePriceIsPaise ? basePricePaiseOrINR / 100 : basePricePaiseOrINR;
  const inr = normalizeTierPriceToINR(rawTierPrice, basePriceINR);
  return inr % 1 === 0 ? inr : Number(inr.toFixed(2));
}

/**
 * Central Price Calculator:
 * Returns the effective flat unit price in Indian Rupees (INR).
 *
 * Bulk quantity discount tiers have been removed platform-wide.
 */
export function calculateItemPrice(
  product: any,
  _quantity: number = 1
): number {
  if (!product) return 0;

  const basePriceINR = normalizeProductBasePriceToINR(product);
  if (basePriceINR <= 0 || isNaN(basePriceINR)) {
    return 0;
  }

  // Preserve decimals if present (e.g. 55.20), but keep clean integer where applicable
  return Math.max(0, basePriceINR % 1 === 0 ? basePriceINR : Number(basePriceINR.toFixed(2)));
}

/**
 * Calculates item price in integer paise (strictly for Razorpay boundary and order snapshots).
 */
export function calculateItemPricePaise(product: any, quantity: number = 1): number {
  return Math.round(calculateItemPrice(product, quantity) * 100);
}

/**
 * Converts Indian Rupees (INR) to Integer Paise.
 * Used strictly at the Razorpay payment gateway boundary and DB order persistence.
 */
export function inrToPaise(rupees: number): number {
  if (isNaN(rupees) || rupees <= 0) return 0;
  return Math.round(rupees * 100);
}

/**
 * Converts Integer Paise to Indian Rupees (INR).
 */
export function paiseToINR(paise: number): number {
  if (isNaN(paise) || paise <= 0) return 0;
  return paise / 100;
}
