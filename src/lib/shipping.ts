import { isIndiaCountry } from '@/lib/checkout-countries';

export type ShippingMethod = 'STANDARD' | 'EXPRESS' | 'INTERNATIONAL';

export const STANDARD_SHIPPING_RATE_PER_KG = 100;
export const EXPRESS_SHIPPING_RATE_PER_KG = 200;
export const INTERNATIONAL_SHIPPING_RATE_PER_KG = 2000;
export const DEFAULT_ITEM_WEIGHT_KG = 0.25;

export const SHIPPING_RATES_PER_KG: Record<ShippingMethod, number> = {
  STANDARD: STANDARD_SHIPPING_RATE_PER_KG,
  EXPRESS: EXPRESS_SHIPPING_RATE_PER_KG,
  INTERNATIONAL: INTERNATIONAL_SHIPPING_RATE_PER_KG,
};

export interface ShippingLineItem {
  weightKg?: number | null;
  quantity: number;
  isGift?: boolean;
}

export interface ShippingBreakdown {
  method: ShippingMethod;
  country: string;
  totalWeightKg: number;
  billableWeightKg: number;
  ratePerKg: number;
  shippingChargeINR: number;
  customsPayableByBuyer: boolean;
}

export function roundWeightKg(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.round(value * 10000) / 10000;
}

export function getBillableWeightKg(totalWeightKg: number): number {
  const clean = roundWeightKg(totalWeightKg);
  if (clean <= 0) return 0;
  return Math.max(1, Math.ceil(clean));
}

export function resolveShippingMethod(
  requestedMethod?: string | null,
  country?: string | null
): ShippingMethod {
  if (!isIndiaCountry(country)) {
    return 'INTERNATIONAL';
  }
  if (String(requestedMethod || '').toUpperCase() === 'EXPRESS') {
    return 'EXPRESS';
  }
  return 'STANDARD';
}

/**
 * Parses an explicit weight/volume token (e.g. "500 g", "1 Kg", "250 ml", "1 Litre")
 * into kilograms. Ignores count units ("10 pcs", "Set of 4") and mould cavity ranges ("(20-25GM)").
 */
export function parseWeightKgFromText(raw?: string | null, isMouldTitle = false): number | null {
  if (!raw || typeof raw !== 'string') return null;
  let text = raw.trim();
  if (!text) return null;

  if (isMouldTitle) {
    text = text
      .replace(/\(\s*\d+(?:\.\d+)?\s*(?:-|to)\s*\d+(?:\.\d+)?\s*(?:g|gm|gms|gram|grams|ml|oz)[^)]*\)/gi, ' ')
      .replace(/\(\s*\d+(?:\.\d+)?\s*(?:g|gm|gms|gram|grams)\s*(?:approx|apox)\.?\s*\)/gi, ' ');
  }

  const match = text.match(
    /\b(\d+(?:\.\d+)?)\s*(kg|kgs|g|gm|gms|gram|grams|mg|ml|l|ltr|litre|litres|liter|liters)\b/i
  );
  if (!match) return null;

  const num = parseFloat(match[1]);
  if (!Number.isFinite(num) || num <= 0) return null;

  const unit = match[2].toLowerCase();
  if (unit === 'kg' || unit === 'kgs' || unit === 'l' || unit === 'ltr' || unit.startsWith('lit')) {
    return roundWeightKg(num);
  }
  if (unit === 'mg') {
    return roundWeightKg(num / 1_000_000);
  }
  // g, gm, gms, gram, grams, ml
  return roundWeightKg(num / 1000);
}

/**
 * Resolves the authoritative shipping weight (in kg) for one unit of a product or selected variant.
 * Priority:
 *  1. Linked variant DB row's weightKg
 *  2. Matched catalog variant's explicit weightKg / weight
 *  3. Explicit weight/volume parsed from variantLabel (e.g. "500 g", "5 Kg")
 *  4. Product DB weightKg or catalogItem weightKg / weight
 *  5. Explicit weight/volume parsed from packagingUnit or title
 *  6. Safe default (0.25 kg)
 */
export function resolveItemUnitWeightKg(params: {
  product?: Record<string, unknown> | null;
  catalogItem?: Record<string, unknown> | null;
  variantLabel?: string | null;
  packagingUnit?: string | null;
  variantDbMap?: Map<string, Record<string, unknown>>;
}): number {
  const { product, catalogItem, variantLabel, packagingUnit, variantDbMap } = params;

  const normalizedLabel = typeof variantLabel === 'string' ? variantLabel.trim().toLowerCase() : '';
  const candidateVariants = Array.isArray(catalogItem?.variants)
    ? (catalogItem.variants as Array<Record<string, unknown>>)
    : [];

  if (normalizedLabel && candidateVariants.length > 0) {
    const matched = candidateVariants.find(
      (v) => typeof v?.size === 'string' && v.size.trim().toLowerCase() === normalizedLabel
    );
    if (matched) {
      if (matched.id && variantDbMap) {
        const linkedRow = variantDbMap.get(String(matched.id));
        const linkedWeight = Number(linkedRow?.weightKg);
        if (Number.isFinite(linkedWeight) && linkedWeight > 0) {
          return roundWeightKg(linkedWeight);
        }
      }
      const varWeight = Number(matched.weightKg ?? matched.weight);
      if (Number.isFinite(varWeight) && varWeight > 0) {
        return roundWeightKg(varWeight);
      }
    }
  }

  if (variantLabel) {
    const parsedVariantWeight = parseWeightKgFromText(variantLabel, false);
    if (parsedVariantWeight && parsedVariantWeight > 0) {
      return parsedVariantWeight;
    }
  }

  const dbWeight = Number(product?.weightKg ?? product?.weight);
  if (Number.isFinite(dbWeight) && dbWeight > 0) {
    return roundWeightKg(dbWeight);
  }

  const catWeight = Number(catalogItem?.weightKg ?? catalogItem?.weight);
  if (Number.isFinite(catWeight) && catWeight > 0) {
    return roundWeightKg(catWeight);
  }

  const unitParsed = parseWeightKgFromText(packagingUnit, false);
  if (unitParsed && unitParsed > 0) {
    return unitParsed;
  }

  const title = String(product?.title || product?.name || catalogItem?.name || catalogItem?.title || '');
  const isMould = /\b(mould|mold|cavity|cavities|cutter|stamp)\b/i.test(title);
  const titleParsed = parseWeightKgFromText(title, isMould);
  if (titleParsed && titleParsed > 0) {
    return titleParsed;
  }

  return DEFAULT_ITEM_WEIGHT_KG;
}

export function calculateWeightBasedShipping(params: {
  items: ShippingLineItem[];
  shippingMethod?: string | null;
  country?: string | null;
}): ShippingBreakdown {
  const country = params.country?.trim() || 'India';
  const method = resolveShippingMethod(params.shippingMethod, country);
  const ratePerKg = SHIPPING_RATES_PER_KG[method];

  let rawWeight = 0;
  for (const item of params.items || []) {
    if (item.isGift) continue;
    const qty = Math.max(1, Number(item.quantity) || 1);
    const unitWeight =
      item.weightKg !== null && item.weightKg !== undefined && Number(item.weightKg) > 0
        ? Number(item.weightKg)
        : DEFAULT_ITEM_WEIGHT_KG;
    rawWeight += unitWeight * qty;
  }

  const totalWeightKg = roundWeightKg(rawWeight);
  const billableWeightKg = getBillableWeightKg(totalWeightKg);
  const shippingChargeINR = billableWeightKg * ratePerKg;

  return {
    method,
    country,
    totalWeightKg,
    billableWeightKg,
    ratePerKg,
    shippingChargeINR,
    customsPayableByBuyer: method === 'INTERNATIONAL',
  };
}
