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
 * Synchronizes existing wholesaleTiers when an admin updates the base selling price (in INR),
 * ensuring qty-1 tier matches the updated selling price and higher tiers never exceed it.
 */
export function syncWholesaleTiersWithSellingPrice(
  rawTiers: any,
  oldBasePriceINR: number,
  newSellingPriceINR: number,
  source?: string | null
): any {
  if (!Array.isArray(rawTiers) || rawTiers.length === 0) {
    return rawTiers;
  }

  const firstRaw = Number(rawTiers[0]?.price ?? rawTiers[0]?.priceINR ?? 0);
  const existingTiersInPaise =
    source === "EKORA_OFFICIAL" &&
    oldBasePriceINR > 0 &&
    firstRaw > oldBasePriceINR * 1.5;

  return rawTiers.map((tier: any) => {
    if (!tier || typeof tier !== "object") return tier;
    const minQty = Number(tier.minQty) || 1;
    const rawTierPrice = Number(tier.price ?? tier.priceINR ?? 0);
    const tierPriceINR =
      rawTierPrice > 0
        ? normalizeTierPriceToINR(rawTierPrice, oldBasePriceINR > 0 ? oldBasePriceINR : newSellingPriceINR)
        : newSellingPriceINR;

    let updatedTierINR = minQty <= 1 ? newSellingPriceINR : Math.min(tierPriceINR, newSellingPriceINR);
    updatedTierINR = updatedTierINR % 1 === 0 ? updatedTierINR : Number(updatedTierINR.toFixed(2));

    const discountPct =
      newSellingPriceINR > 0 && updatedTierINR < newSellingPriceINR
        ? Number((((newSellingPriceINR - updatedTierINR) / newSellingPriceINR) * 100).toFixed(1))
        : 0;

    const storedPrice = existingTiersInPaise
      ? Math.round(updatedTierINR * 100)
      : Math.round(updatedTierINR);

    return {
      ...tier,
      price: storedPrice,
      discountPct,
    };
  });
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
 * Resolves authoritative quantity tiers (in INR) solely from the database product record.
 * - If valid DB `wholesaleTiers` exist, normalizes and returns them.
 * - If DB `wholesaleTiers` are null/empty, returns a single base tier at DB `basePriceINR`
 *   without inventing discounts or falling back to stale static catalog tiers.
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
  const rawDbContainer = product.wholesaleTiers;
  const rawDbTiers = Array.isArray(rawDbContainer)
    ? rawDbContainer
    : (rawDbContainer && typeof rawDbContainer === "object" && Array.isArray(rawDbContainer.tiers))
    ? rawDbContainer.tiers
    : null;

  if (Array.isArray(rawDbTiers) && rawDbTiers.length > 0) {
    const validTiers = rawDbTiers
      .filter((t: any) => t && Number(t.price) > 0)
      .map((t: any) => {
        const tierINR = normalizeTierPriceToINR(Number(t.price), effectiveBase);
        const roundedINR = tierINR % 1 === 0 ? tierINR : Number(tierINR.toFixed(2));
        return {
          ...t,
          minQty: Number(t.minQty) || moq,
          maxQty: t.maxQty !== null && t.maxQty !== undefined ? Number(t.maxQty) : null,
          price: roundedINR,
          discountPct: typeof t.discountPct === 'number' ? t.discountPct : 0,
        };
      })
      .filter((t) => t.price > 0)
      .sort((a, b) => a.minQty - b.minQty);

    if (validTiers.length > 0) {
      return validTiers;
    }
  }

  return [{ minQty: moq, maxQty: null, price: effectiveBase, discountPct: 0 }];
}

/**
 * Normalizes a raw wholesale tier price to integer paise.
 * Handles backward compatibility where base price may be passed in paise.
 */
export function normalizeTierPriceToPaise(rawTierPrice: number, basePricePaiseOrINR: number): number {
  if (!rawTierPrice || isNaN(rawTierPrice) || rawTierPrice <= 0) return 0;
  const basePriceINR = basePricePaiseOrINR >= 100 ? basePricePaiseOrINR / 100 : basePricePaiseOrINR;
  const inr = normalizeTierPriceToINR(rawTierPrice, basePriceINR);
  return Math.round(inr * 100);
}

/**
 * Normalizes a raw wholesale tier price to Indian Rupees (INR).
 * Backward compatibility alias for normalizeTierPriceToINR.
 */
export function normalizeTierPriceToRupees(rawTierPrice: number, basePricePaiseOrINR: number): number {
  const basePriceINR = basePricePaiseOrINR >= 100 ? basePricePaiseOrINR / 100 : basePricePaiseOrINR;
  const inr = normalizeTierPriceToINR(rawTierPrice, basePriceINR);
  return inr % 1 === 0 ? inr : Number(inr.toFixed(2));
}

/**
 * Central Price Calculator:
 * Returns the effective unit price in Indian Rupees (INR) for the given quantity.
 *
 * Adheres strictly to the P0 Architectural Directive:
 * - One consistent INR pricing convention across the platform
 * - Never divides an already-rupee amount by 100
 * - Handles bulk wholesale volume tier qualification
 */
export function calculateItemPrice(
  product: any,
  quantity: number = 1
): number {
  if (!product) return 0;

  const basePriceINR = normalizeProductBasePriceToINR(product);
  if (basePriceINR <= 0 || isNaN(basePriceINR)) {
    return 0;
  }

  let effectivePriceINR = basePriceINR;

  const rawTiersContainer = product.wholesaleTiers || product.tiers;
  const rawTiers = Array.isArray(rawTiersContainer)
    ? rawTiersContainer
    : (rawTiersContainer && typeof rawTiersContainer === "object" && Array.isArray(rawTiersContainer.tiers))
    ? rawTiersContainer.tiers
    : null;
  if (Array.isArray(rawTiers) && rawTiers.length > 0) {
    // 1. Filter out invalid/zero tiers and normalize all tier prices to INR (Rupees)
    const validTiers = rawTiers
      .filter((t: any) => t && Number(t.price) > 0)
      .map((t: any) => ({
        ...t,
        minQty: Number(t.minQty) || 1,
        maxQty: t.maxQty !== null && t.maxQty !== undefined ? Number(t.maxQty) : Infinity,
        priceINR: normalizeTierPriceToINR(Number(t.price), basePriceINR)
      }))
      .filter((t: any) => t.priceINR > 0)
      .sort((a: any, b: any) => a.minQty - b.minQty);

    if (validTiers.length > 0) {
      // 2. Find matching tier for the requested quantity
      const directTier = validTiers.find((t: any) => {
        return quantity >= t.minQty && quantity <= t.maxQty;
      });

      if (directTier && directTier.priceINR > 0) {
        effectivePriceINR = directTier.priceINR;
      } else {
        // If quantity exceeds a capped tier, apply the highest valid volume tier
        const qualifyingTiers = validTiers.filter((t: any) => quantity >= t.minQty);
        if (qualifyingTiers.length > 0) {
          const highestQualifyingTier = qualifyingTiers[qualifyingTiers.length - 1];
          if (highestQualifyingTier && highestQualifyingTier.priceINR > 0) {
            effectivePriceINR = highestQualifyingTier.priceINR;
          }
        }
      }
    }
  }

  // Preserve decimals if present (e.g. 55.20), but keep clean integer where applicable
  return Math.max(0, effectivePriceINR % 1 === 0 ? effectivePriceINR : Number(effectivePriceINR.toFixed(2)));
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
