import { isIndiaCountry } from '@/lib/checkout-countries';
import { normalizeVariantOptionLabel } from '@/lib/variants';

export type ShippingMethod = 'STANDARD' | 'EXPRESS' | 'INTERNATIONAL';

export const STANDARD_SHIPPING_BASE_INR = 90;
export const STANDARD_SHIPPING_BASE_WEIGHT_KG = 1;
export const STANDARD_SHIPPING_ADDITIONAL_RATE_PER_500G = 25;
export const STANDARD_SHIPPING_ADDITIONAL_RATE_PER_KG = STANDARD_SHIPPING_ADDITIONAL_RATE_PER_500G * 2;
export const EXPRESS_SHIPPING_RATE_PER_KG = 200;
export const INTERNATIONAL_SHIPPING_RATE_PER_KG = 2000;
export const DEFAULT_ITEM_WEIGHT_KG = 0.25;
export const GLASS_PACKAGING_WEIGHT_KG = 0.05;
export const WEIGHT_SLAB_KG = 0.5;

export interface ShippingWeightMatrixTier {
  maxWeightKg: number;
  label: string;
  standardINR: number;
  expressINR: number;
  internationalINR: number;
}

export const SHIPPING_WEIGHT_MATRIX: ShippingWeightMatrixTier[] = [
  { maxWeightKg: 0.5, label: 'Up to 500 g', standardINR: 90, expressINR: 100, internationalINR: 1000 },
  { maxWeightKg: 1, label: '501 g – 1 kg', standardINR: 90, expressINR: 200, internationalINR: 2000 },
  { maxWeightKg: 1.5, label: '1.01 kg – 1.5 kg', standardINR: 115, expressINR: 300, internationalINR: 3000 },
  { maxWeightKg: 2, label: '1.51 kg – 2 kg', standardINR: 140, expressINR: 400, internationalINR: 4000 },
  { maxWeightKg: 2.5, label: '2.01 kg – 2.5 kg', standardINR: 165, expressINR: 500, internationalINR: 5000 },
  { maxWeightKg: 3, label: '2.51 kg – 3 kg', standardINR: 190, expressINR: 600, internationalINR: 6000 },
  { maxWeightKg: 3.5, label: '3.01 kg – 3.5 kg', standardINR: 215, expressINR: 700, internationalINR: 7000 },
  { maxWeightKg: 4, label: '3.51 kg – 4 kg', standardINR: 240, expressINR: 800, internationalINR: 8000 },
];

export const SHIPPING_RATES_PER_KG: Record<ShippingMethod, number> = {
  STANDARD: STANDARD_SHIPPING_ADDITIONAL_RATE_PER_KG,
  EXPRESS: EXPRESS_SHIPPING_RATE_PER_KG,
  INTERNATIONAL: INTERNATIONAL_SHIPPING_RATE_PER_KG,
};

export interface ShippingLineItem {
  weightKg?: number | null;
  quantity: number;
  isGift?: boolean;
  isDigital?: boolean;
  isGlass?: boolean;
  /** Set true when weightKg already came from resolveItemUnitWeightKg() so +50g glass padding is never double-counted. */
  weightIncludesGlass?: boolean;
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
  const rounded = Math.round(value * 1_000_000) / 1_000_000;
  return rounded > 0 ? rounded : 0.000001;
}

/**
 * Computes billable weight using 500 g (0.5 kg) slabs.
 * E.g. 100 ml (0.1 kg) -> 0.5 kg slab; 600 g (0.6 kg) -> 1.0 kg slab; 1.1 kg -> 1.5 kg slab.
 */
export function getBillableWeightKg(totalWeightKg: number): number {
  const clean = roundWeightKg(totalWeightKg);
  if (clean <= 0) return 0;
  const slabs = Math.max(1, Math.ceil(clean / WEIGHT_SLAB_KG - 1e-9));
  return roundWeightKg(slabs * WEIGHT_SLAB_KG);
}

/**
 * Standard shipping (India): ₹90 base up to 1 kg, then +₹25 per additional 500 g slab
 * evaluated on the 500 g slab weight (e.g. 1.0 kg -> ₹90, 1.5 kg -> ₹115, 2.0 kg -> ₹140, 2.5 kg -> ₹165).
 */
export function getStandardShippingChargeINR(weightKg: number): number {
  const billableWeightKg = getBillableWeightKg(weightKg);
  if (billableWeightKg <= 0) return 0;
  const additionalHalfKgSlabs = Math.ceil(
    Math.max(0, billableWeightKg - STANDARD_SHIPPING_BASE_WEIGHT_KG) / WEIGHT_SLAB_KG - 1e-9
  );
  return (
    STANDARD_SHIPPING_BASE_INR +
    additionalHalfKgSlabs * STANDARD_SHIPPING_ADDITIONAL_RATE_PER_500G
  );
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

const MOULD_TITLE_RE = /\b(mould|mold|cavity|cavities|cutter|stamp)\b/i;
const VESSEL_OR_SCALE_TITLE_RE = /\b(melter|double\s*boiler|boiler\s*pot|weighing\s*scale|kitchen\s*scale|measuring\s*(?:jug|cup)|pouring\s*(?:measuring\s*)?jug|pouring\s*funnel|funnel\s*pitcher|funnel|beaker)\b/i;
const NON_GLASS_EMPTY_PACKAGING_RE =
  /\b(?:acrylic\b.*\bjar|diamond\s+jars?|zip\s*lock|kraft\s*paper|plastic\s+bags?|spray\s*mist|empty\s+paint\s+pots?|tin\s+box|candle\s+tin|pvc\s+box|clear\s+bottle\s+empty)\b/i;
const CONSUMABLE_OVERRIDE_RE =
  /\b(?:jar\s+wax|for\s+(?:candle\s+)?jars?|soap\s*base|wax|oil|butter|fragrance|hydrosol|extract|scrub|gel|cream|powder|glycerin|solvent|pigment|colour|color)\b/i;
const GLASS_ITEM_RE = /\b(glass|borosil|borosilicate)\b/i;
const GLASS_VESSEL_NO_WORD_RE = /\b(crystal\s+(?:candle\s+)?jar|classic\s+(?:diamond|crown\s+crystal)\s+jar|short\s+(?:green|orange|blue)\s+jar)\b/i;
const NON_GLASS_MATERIAL_RE = /\b(silicone|polycarbonate|acrylic|plastic|bpa\s*free|hdpe|pet\b|aluminium|aluminum|tin\b|metal|paper|kraft|jute|organza|potli|ceramic|terracotta|rattan|reed\s*stick|fibre\s*reed|walnut|making\s*kit|string\s*ball\s*light|led\b|fairy\s*light|granual|granuals|granule|granules)\b/i;
const GLASS_CATEGORY_RE = /^(?:Car Hanging Diffusers|Attar & Perfume Bottles)$/i;
const WEIGHT_OR_VOLUME_TOKEN_RE = /\b\d+(?:\.\d+)?\s*(kg|kgs|g|gm|gms|gram|grams|mg|ml|l|ltr|litre|litres|liter|liters)\b/i;
const EXPLICIT_COUNT_UNIT_RE = /\b(\d+)\s*(?:pcs|pc|pieces|piece)\b/i;
const PACK_OF_COUNT_RE = /\b(?:set|pack)\s+of\s+(\d+)\b(?![\s/]*\/)/i;

/**
 * Returns true when a product represents a glass bottle, jar, container, or glass packaging item
 * (excluding silicone moulds, polycarbonate/acrylic/plastic/metal items, waxes, and craft granules).
 */
export function isGlassItem(params: {
  product?: Record<string, unknown> | null;
  catalogItem?: Record<string, unknown> | null;
  variantLabel?: string | null;
  packagingUnit?: string | null;
}): boolean {
  const { product, catalogItem, variantLabel, packagingUnit } = params;
  if (product?.isGlass === true || catalogItem?.isGlass === true) return true;
  if (product?.isGlass === false || catalogItem?.isGlass === false) return false;

  const title = String(product?.title || product?.name || catalogItem?.name || catalogItem?.title || '');
  // Strip lid/cap/closure/pump accessory clauses so "Glass Jar with Aluminum Lid" stays classified as glass
  const stripAccessoryMaterial = (s: string) =>
    s.replace(/\b(?:with|w\/|and)\s+(?:a\s+)?(?:[\w-]+\s+){0,3}(?:cap|caps|lid|lids|closure|closures|cover|covers|pump|pumps|dropper|droppers|sprayer|sprayers|spray|atomizer|nozzle|collar|ring|stopper|cork)\b/gi, ' ');
  const primaryTitle = stripAccessoryMaterial(title);
  if (MOULD_TITLE_RE.test(title) || NON_GLASS_MATERIAL_RE.test(primaryTitle)) {
    return false;
  }

  const labelAndUnit = `${String(variantLabel || '')} ${String(packagingUnit || '')}`;
  if (NON_GLASS_MATERIAL_RE.test(stripAccessoryMaterial(labelAndUnit))) {
    return false;
  }

  const directText = `${primaryTitle} ${stripAccessoryMaterial(labelAndUnit)}`;
  if (GLASS_ITEM_RE.test(directText) || GLASS_VESSEL_NO_WORD_RE.test(directText)) {
    return true;
  }

  const category = String(product?.category || catalogItem?.category || '').trim();
  if (GLASS_CATEGORY_RE.test(category)) {
    return true;
  }

  return false;
}

function parsePieceCountFromText(raw?: string | null, allowBareNumber = false): number | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw
    .trim()
    // Ignore slash-separated title option lists such as "Pack of 1/6/96"
    .replace(/\b(?:pack|set)\s+of\s+\d+\s*\/[\d/\s]+/gi, ' ');
  if (!cleaned) return null;

  const explicitPcs = cleaned.match(EXPLICIT_COUNT_UNIT_RE);
  if (explicitPcs) {
    const n = parseInt(explicitPcs[1], 10);
    if (Number.isFinite(n) && n > 0) return n;
  }

  const packOf = cleaned.match(PACK_OF_COUNT_RE);
  if (packOf) {
    const n = parseInt(packOf[1], 10);
    if (Number.isFinite(n) && n > 0) return n;
  }

  if (allowBareNumber) {
    const segments = cleaned.split('/').map((s) => s.trim()).filter(Boolean);
    for (let i = segments.length - 1; i >= 0; i--) {
      if (/^\d+$/.test(segments[i])) {
        const n = parseInt(segments[i], 10);
        if (Number.isFinite(n) && n > 0) return n;
      }
    }
  }

  return null;
}

function canTreatBareVariantAsPieceCount(candidateVariants: Array<Record<string, unknown>>): boolean {
  if (candidateVariants.length === 0) return false;
  let hasPureWeightVariant = false;
  let hasCountVariant = false;

  for (const v of candidateVariants) {
    const size = typeof v?.size === 'string' ? v.size.trim() : '';
    if (!size) continue;
    if (EXPLICIT_COUNT_UNIT_RE.test(size) || PACK_OF_COUNT_RE.test(size)) {
      hasCountVariant = true;
    }
    // Check if this variant is purely a weight/volume option (e.g. "100g", "1Kg", not compound "8 gram / 25")
    if (!size.includes('/') && WEIGHT_OR_VOLUME_TOKEN_RE.test(size)) {
      hasPureWeightVariant = true;
    }
  }

  return hasCountVariant || !hasPureWeightVariant;
}

/**
 * Resolves how many individual items are inside one sold unit/pack (e.g. "50 PCS" -> 50),
 * keeping pack piece count separate from cart order quantity.
 */
export function resolvePackPieceCount(params: {
  product?: Record<string, unknown> | null;
  catalogItem?: Record<string, unknown> | null;
  variantLabel?: string | null;
  packagingUnit?: string | null;
}): { packCount: number; fromVariant: boolean } {
  const { product, catalogItem, variantLabel, packagingUnit } = params;
  const title = String(product?.title || product?.name || catalogItem?.name || catalogItem?.title || '');
  const candidateVariants = Array.isArray(catalogItem?.variants)
    ? (catalogItem.variants as Array<Record<string, unknown>>)
    : [];
  const allowBare = canTreatBareVariantAsPieceCount(candidateVariants);

  if (typeof variantLabel === 'string' && variantLabel.trim()) {
    const varCount = parsePieceCountFromText(variantLabel, allowBare);
    if (varCount && varCount > 0) {
      return { packCount: varCount, fromVariant: true };
    }
    // Check if packagingUnit or title specifies a fixed pack count (e.g. "Pack of 6 - 90ml", "Set of 12 - 100ml")
    // when variantLabel only names the vessel volume/weight (e.g. "90ml") and no variant defines its own pack count.
    if (WEIGHT_OR_VOLUME_TOKEN_RE.test(variantLabel)) {
      const hasCountVariants = candidateVariants.some((v) => {
        const s = typeof v?.size === 'string' ? v.size : '';
        return EXPLICIT_COUNT_UNIT_RE.test(s) || PACK_OF_COUNT_RE.test(s);
      });
      if (!hasCountVariants && !MOULD_TITLE_RE.test(title)) {
        const unitPackCount =
          typeof packagingUnit === 'string' && packagingUnit.trim()
            ? parsePieceCountFromText(packagingUnit, false)
            : null;
        if (unitPackCount && unitPackCount > 1) {
          return { packCount: unitPackCount, fromVariant: false };
        }
        const titlePackCount = parsePieceCountFromText(title, false);
        if (titlePackCount && titlePackCount > 1) {
          return { packCount: titlePackCount, fromVariant: false };
        }
      }
      return { packCount: 1, fromVariant: true };
    }
  }

  if (typeof packagingUnit === 'string' && packagingUnit.trim()) {
    const unitCount = parsePieceCountFromText(packagingUnit, false);
    if (unitCount && unitCount > 0) {
      return { packCount: unitCount, fromVariant: false };
    }
  }

  if (!MOULD_TITLE_RE.test(title)) {
    const titleCount = parsePieceCountFromText(title, false);
    if (titleCount && titleCount > 0) {
      return { packCount: titleCount, fromVariant: false };
    }
    if (allowBare) {
      const trailingBare = title.match(/(?:^|\s-\s*)(\d+)\s*$/);
      if (trailingBare) {
        const n = parseInt(trailingBare[1], 10);
        if (Number.isFinite(n) && n > 0) {
          return { packCount: n, fromVariant: false };
        }
      }
    }
  }

  return { packCount: 1, fromVariant: false };
}

/**
 * Parses an explicit weight/volume token (e.g. "500 g", "1 Kg", "100 ml", "1 Litre")
 * into kilograms using 100 ml == 100 gm (0.1 kg) equivalence.
 * Ignores count units ("10 pcs", "Set of 4"), mould casting capacities, and vessel/scale capacities.
 */
export function parseWeightKgFromText(raw?: string | null, isMouldTitle = false): number | null {
  if (!raw || typeof raw !== 'string') return null;
  let text = raw.trim();
  if (!text) return null;

  if (isMouldTitle || MOULD_TITLE_RE.test(text)) {
    // Mould titles describe finished soap/candle cavity output weight, not silicone mould shipping weight
    return null;
  }

  if (NON_GLASS_EMPTY_PACKAGING_RE.test(text) && !CONSUMABLE_OVERRIDE_RE.test(text)) {
    // Empty non-glass containers/pouches/acrylic jars state fill capacity (e.g. "100g Acrylic Jar", "1 kg Zip Lock"), not tare weight
    return null;
  }

  // Strip capacity clauses and scale ranges (e.g. "Max 1000 ml Capacity", "0 to 10 kg")
  text = text
    .replace(/\b(?:max\s+)?\d+(?:\.\d+)?\s*(?:ml|l|ltr|litre|litres|liter|liters|kg|kgs|g|gm|gms)\s+capacity\b/gi, ' ')
    .replace(/\b0\s*(?:to|-)\s*\d+(?:\.\d+)?\s*(?:kg|kgs|g|gm|gms)\b/gi, ' ');

  if (VESSEL_OR_SCALE_TITLE_RE.test(text)) {
    text = text.replace(/\b\d+(?:\.\d+)?\s*(?:ml|l|ltr|litre|litres|liter|liters|kg|kgs)\b/gi, ' ');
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
  // g, gm, gms, gram, grams, ml (100 ml == 100 gm == 0.1 kg)
  return roundWeightKg(num / 1000);
}

function isWeightCompatibleWithExpected(candidateKg: number, expectedNetKg: number): boolean {
  if (!Number.isFinite(candidateKg) || candidateKg <= 0) return false;
  const minAllowed = expectedNetKg * 0.8;
  const maxAllowed = Math.max(expectedNetKg * 1.5, expectedNetKg + 0.05);
  return candidateKg >= minAllowed && candidateKg <= maxAllowed;
}

function resolvePackBaseWeightKg(params: {
  product?: Record<string, unknown> | null;
  catalogItem?: Record<string, unknown> | null;
  variantLabel?: string | null;
  packagingUnit?: string | null;
  variantDbMap?: Map<string, Record<string, unknown>>;
  packCount: number;
  fromVariant: boolean;
}): number {
  const { product, catalogItem, variantLabel, packagingUnit, variantDbMap, packCount, fromVariant } = params;

  const normalizedLabel = typeof variantLabel === 'string' ? variantLabel.trim().toLowerCase() : '';
  const normalizedUnitLabel = typeof variantLabel === 'string'
    ? normalizeVariantOptionLabel(variantLabel).trim().toLowerCase()
    : '';
  const candidateVariants = Array.isArray(catalogItem?.variants)
    ? (catalogItem.variants as Array<Record<string, unknown>>)
    : [];
  const title = String(product?.title || product?.name || catalogItem?.name || catalogItem?.title || '');
  const isMould = MOULD_TITLE_RE.test(title);
  // Protect vessel capacity tokens ("16 Litres", "10 Litres", "0.6 Litres") and non-glass empty container
  // fill capacities ("100 g Acrylic Jar") even when extracted into packagingUnit/variantLabel without the vessel noun.
  const isCapacityOnlyContext =
    isMould ||
    VESSEL_OR_SCALE_TITLE_RE.test(title) ||
    (NON_GLASS_EMPTY_PACKAGING_RE.test(title) && !CONSUMABLE_OVERRIDE_RE.test(title));

  const parsedVariantWeight = variantLabel
    ? parseWeightKgFromText(variantLabel, isCapacityOnlyContext && !CONSUMABLE_OVERRIDE_RE.test(variantLabel))
    : null;
  const unitParsed = parseWeightKgFromText(
    packagingUnit,
    isCapacityOnlyContext && !CONSUMABLE_OVERRIDE_RE.test(String(packagingUnit || ''))
  );
  const titleParsed = parseWeightKgFromText(title, isMould);
  const perPieceNetWeight =
    parsedVariantWeight ??
    unitParsed ??
    (titleParsed && (candidateVariants.length <= 1 || fromVariant) ? titleParsed : null);

  if (normalizedLabel && candidateVariants.length > 0) {
    const matched = candidateVariants.find((v) => {
      if (typeof v?.size !== 'string') return false;
      const raw = v.size.trim().toLowerCase();
      const norm = normalizeVariantOptionLabel(v.size).trim().toLowerCase();
      return raw === normalizedLabel || (normalizedUnitLabel !== '' && norm === normalizedUnitLabel);
    });
    if (matched) {
      const expectedPackKg = perPieceNetWeight ? roundWeightKg(perPieceNetWeight * packCount) : null;
      if (matched.id && variantDbMap) {
        const linkedRow = variantDbMap.get(String(matched.id));
        const linkedWeight = Number(linkedRow?.weightKg);
        if (
          Number.isFinite(linkedWeight) &&
          linkedWeight > 0 &&
          (!expectedPackKg || isWeightCompatibleWithExpected(linkedWeight, expectedPackKg))
        ) {
          return roundWeightKg(linkedWeight);
        }
      }
      const varWeight = Number(matched.weightKg ?? matched.weight);
      if (
        Number.isFinite(varWeight) &&
        varWeight > 0 &&
        (!expectedPackKg || isWeightCompatibleWithExpected(varWeight, expectedPackKg))
      ) {
        return roundWeightKg(varWeight);
      }
    }
  }

  if (parsedVariantWeight && parsedVariantWeight > 0) {
    return roundWeightKg(parsedVariantWeight * packCount);
  }

  const dbWeight = Number(product?.weightKg ?? product?.weight);
  const catWeight = Number(catalogItem?.weightKg ?? catalogItem?.weight);

  // Explicit per-piece net weight/volume overrides stale product.weightKg and scales by packCount
  if (perPieceNetWeight && perPieceNetWeight > 0) {
    const expectedPackKg = roundWeightKg(perPieceNetWeight * packCount);
    if (
      !fromVariant &&
      Number.isFinite(dbWeight) &&
      dbWeight > 0 &&
      isWeightCompatibleWithExpected(dbWeight, expectedPackKg)
    ) {
      return roundWeightKg(dbWeight);
    }
    if (
      !fromVariant &&
      Number.isFinite(catWeight) &&
      catWeight > 0 &&
      isWeightCompatibleWithExpected(catWeight, expectedPackKg)
    ) {
      return roundWeightKg(catWeight);
    }
    return expectedPackKg;
  }

  if (Number.isFinite(dbWeight) && dbWeight > 0) {
    // Stored DB weight on a single-SKU pack already represents that SKU's pack weight;
    // when a buyer picks a multi-piece variant (e.g. 50 PCS) without per-piece ml/g, scale from unit weight.
    return roundWeightKg(fromVariant && packCount > 1 ? dbWeight * packCount : dbWeight);
  }

  if (Number.isFinite(catWeight) && catWeight > 0) {
    return roundWeightKg(fromVariant && packCount > 1 ? catWeight * packCount : catWeight);
  }

  if (titleParsed && titleParsed > 0) {
    return roundWeightKg(titleParsed * packCount);
  }

  if (packCount > 4) {
    // Prevent unweighed bulk multipacks (e.g. 100/1000 wicks or stickers) from multiplying 250g * count
    return roundWeightKg(1 + (packCount - 4) * 0.02);
  }

  return roundWeightKg(DEFAULT_ITEM_WEIGHT_KG * packCount);
}

function findMatchedVariantRecord(
  catalogItem?: Record<string, unknown> | null,
  variantLabel?: string | null
): Record<string, unknown> | null {
  if (!variantLabel || !Array.isArray(catalogItem?.variants)) return null;
  const normalizedLabel = variantLabel.trim().toLowerCase();
  const normalizedUnitLabel = normalizeVariantOptionLabel(variantLabel).trim().toLowerCase();
  return (
    (catalogItem.variants as Array<Record<string, unknown>>).find((v) => {
      if (typeof v?.size !== 'string') return false;
      const raw = v.size.trim().toLowerCase();
      const norm = normalizeVariantOptionLabel(v.size).trim().toLowerCase();
      return raw === normalizedLabel || (normalizedUnitLabel !== '' && norm === normalizedUnitLabel);
    }) || null
  );
}

/**
 * Resolves the authoritative shipping weight (in kg) for one unit/pack of a product or selected variant.
 * Treats ml/g/kg in variant or packaging unit as authoritative (100 ml == 100 gm), accounts for
 * multi-piece pack variants (e.g. 10 PCS, 50 PCS, 100 PCS), and adds +50 g (0.05 kg) per individual glass item.
 */
export function resolveItemUnitWeightKg(params: {
  product?: Record<string, unknown> | null;
  catalogItem?: Record<string, unknown> | null;
  variantLabel?: string | null;
  packagingUnit?: string | null;
  variantDbMap?: Map<string, Record<string, unknown>>;
}): number {
  const { packCount, fromVariant } = resolvePackPieceCount(params);
  const basePackWeightKg = resolvePackBaseWeightKg({
    ...params,
    packCount,
    fromVariant,
  });
  const matchedVariant = findMatchedVariantRecord(params.catalogItem, params.variantLabel);
  const alreadyIncludesGlass =
    params.product?.weightIncludesGlass === true ||
    params.catalogItem?.weightIncludesGlass === true ||
    matchedVariant?.weightIncludesGlass === true;
  const glassExtraKg = !alreadyIncludesGlass && isGlassItem(params) ? GLASS_PACKAGING_WEIGHT_KG * packCount : 0;
  return roundWeightKg(basePackWeightKg + glassExtraKg);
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
    if (item.isGift || item.isDigital) continue;
    const qty = Math.max(1, Number(item.quantity) || 1);
    const hasExplicitWeight =
      item.weightKg !== null &&
      item.weightKg !== undefined &&
      Number.isFinite(Number(item.weightKg));
    const baseUnitWeight = hasExplicitWeight && Number(item.weightKg) > 0
      ? Number(item.weightKg)
      : hasExplicitWeight && item.isGlass && Number(item.weightKg) === 0
      ? 0
      : DEFAULT_ITEM_WEIGHT_KG;
    const glassExtra =
      item.isGlass && !item.weightIncludesGlass ? GLASS_PACKAGING_WEIGHT_KG : 0;
    rawWeight += (baseUnitWeight + glassExtra) * qty;
  }

  const totalWeightKg = roundWeightKg(rawWeight);
  const billableWeightKg = getBillableWeightKg(totalWeightKg);
  const shippingChargeINR =
    method === 'STANDARD'
      ? getStandardShippingChargeINR(billableWeightKg)
      : Math.round(billableWeightKg * ratePerKg * 100) / 100;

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
