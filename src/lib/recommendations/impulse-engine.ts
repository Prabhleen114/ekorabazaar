import { calculateItemPrice, normalizeProductBasePriceToINR, normalizeProductMrpToINR } from '@/lib/pricing';
import { normalizeProductTitle } from '@/lib/product-title';
import { resolveProductVariantsAndUnit } from '@/lib/variants';
import { isHeldOrRestrictedAuditItem } from '@/lib/catalogue-audit';

export const IMPULSE_MODEL_VERSION = 'v3_impulse_scored';
export const MIN_IMPULSE_PRICE_INR = 15;
export const HARD_MAX_IMPULSE_PRICE_INR = 1200;

export const BULK_CHEMICAL_RE =
  /\b(?:2\s*kg|5\s*kg|10\s*kg|25\s*kg|50\s*kg|200\s*kg|5\s*l(?:tr|itre)?|10\s*l(?:tr|itre)?|drum|carboy|laboratory\s*bulk|masterbatch)\b/i;

/**
 * Curated craft-domain complementarity graph grounded in Ekorabazaar's multi-item
 * order/lead baskets (fragrances <-> bottles/reeds/bases, waxes <-> jars/labels/cups,
 * soaps <-> skin-safe fragrances/tools, resin <-> measuring tools/decor).
 */
export const CATEGORY_COMPANIONS: Record<string, Record<string, number>> = {
  'Fragrance Oils': {
    'Attar & Perfume Bottles': 0.88,
    'Diffuser Bottles & Reed Sticks': 0.94,
    'Perfume Bases': 0.92,
    'Car Hanging Diffusers': 0.86,
    'Candle Jars & Containers': 0.82,
    'Studio Equipment': 0.8,
    'Skin Safe Fragrances': 0.72,
    'Packaging & Pouches': 0.85,
  },
  'Skin Safe Fragrances': {
    'Artisan Soap Bases': 0.92,
    'Soap Making Tools': 0.88,
    'Soap & Bar Moulds': 0.85,
    'Attar & Perfume Bottles': 0.78,
    'Studio Equipment': 0.82,
    'Diffuser Bottles & Reed Sticks': 0.8,
  },
  'Fine Fragrances': {
    'Attar & Perfume Bottles': 0.92,
    'Perfume Bases': 0.94,
    'Packaging & Pouches': 0.88,
    'Car Hanging Diffusers': 0.82,
    'Studio Equipment': 0.76,
  },
  'Essential Oils': {
    'Diffuser Bottles & Reed Sticks': 0.92,
    'Car Hanging Diffusers': 0.88,
    'Artisan Soap Bases': 0.82,
    'Studio Equipment': 0.8,
    'Candle Jars & Containers': 0.76,
  },
  'Artisan Soap Bases': {
    'Skin Safe Fragrances': 0.96,
    'Soap Making Tools': 0.94,
    'Soap & Bar Moulds': 0.9,
    'Essential Oils': 0.85,
    'Dry Flowers and Clays': 0.82,
    'Studio Equipment': 0.84,
  },
  'Soap & Bar Moulds': {
    'Artisan Soap Bases': 0.92,
    'Skin Safe Fragrances': 0.88,
    'Soap Making Tools': 0.92,
    'Studio Equipment': 0.82,
    'Dry Flowers and Clays': 0.78,
  },
  'Soap Making Tools': {
    'Artisan Soap Bases': 0.9,
    'Skin Safe Fragrances': 0.85,
    'Soap & Bar Moulds': 0.88,
    'Studio Equipment': 0.78,
  },
  'Candle Waxes & Additives': {
    'Wick Systems & Hardware': 0.98,
    'Candle Jars & Containers': 0.95,
    'Fragrance Oils': 0.92,
    'Metal Containers & Tins': 0.88,
    'Skin Safe Fragrances': 0.86,
    'Micas & Pigments': 0.84,
    'Stickers & Labels': 0.86,
    'Studio Equipment': 0.9,
    'Candle & Pillar Moulds': 0.82,
  },
  'Wick Systems & Hardware': {
    'Candle Waxes & Additives': 0.98,
    'Candle Jars & Containers': 0.94,
    'Fragrance Oils': 0.88,
    'Metal Containers & Tins': 0.85,
    'Stickers & Labels': 0.82,
    'Studio Equipment': 0.84,
  },
  'Candle & Soap Making': {
    'Candle Jars & Containers': 0.9,
    'Fragrance Oils': 0.9,
    'Skin Safe Fragrances': 0.88,
    'Studio Equipment': 0.88,
    'Stickers & Labels': 0.82,
    'Candle & Pillar Moulds': 0.82,
  },
  'Candle Jars & Containers': {
    'Fragrance Oils': 0.9,
    'Stickers & Labels': 0.88,
    'Studio Equipment': 0.85,
    'Metal Containers & Tins': 0.74,
    'Candle Waxes & Additives': 0.86,
  },
  'Candle & Pillar Moulds': {
    'Fragrance Oils': 0.88,
    'Studio Equipment': 0.86,
    'Candle Waxes & Additives': 0.86,
    'Stickers & Labels': 0.78,
    'Dry Flowers and Clays': 0.76,
  },
  'Eco-Resin & Stone Moulds': {
    'Studio Equipment': 0.94,
    'Dry Flowers and Clays': 0.84,
    'Resin & Concrete Craft': 0.86,
    'Candle & Pillar Moulds': 0.72,
  },
  'Resin & Concrete Craft': {
    'Studio Equipment': 0.92,
    'Eco-Resin & Stone Moulds': 0.88,
    'Dry Flowers and Clays': 0.84,
  },
  'Attar & Perfume Bottles': {
    'Fragrance Oils': 0.92,
    'Fine Fragrances': 0.9,
    'Perfume Bases': 0.9,
    'Packaging & Pouches': 0.86,
    'Studio Equipment': 0.78,
  },
  'Diffuser Bottles & Reed Sticks': {
    'Fragrance Oils': 0.94,
    'Essential Oils': 0.92,
    'Car Hanging Diffusers': 0.84,
    'Studio Equipment': 0.76,
  },
  'Car Hanging Diffusers': {
    'Diffuser Bottles & Reed Sticks': 0.88,
    'Fragrance Oils': 0.94,
    'Essential Oils': 0.88,
    'Packaging & Pouches': 0.82,
  },
  'Perfume Bases': {
    'Attar & Perfume Bottles': 0.92,
    'Fine Fragrances': 0.9,
    'Fragrance Oils': 0.88,
    'Studio Equipment': 0.82,
  },
  'Dry Flowers and Clays': {
    'Artisan Soap Bases': 0.88,
    'Candle Jars & Containers': 0.82,
    'Studio Equipment': 0.8,
  },
  'Studio Equipment': {
    'Fragrance Oils': 0.84,
    'Candle Jars & Containers': 0.84,
    'Artisan Soap Bases': 0.8,
    'Diffuser Bottles & Reed Sticks': 0.78,
  },
  'Cosmetic Preservatives & Chemicals': {
    'Skincare & Body Bases': 0.94,
    'Raw Butters & Carrier Oils': 0.92,
    'Hydrosols & Floral Waters': 0.88,
    'Haircare & Wash Bases': 0.88,
    'Cosmetic Jars & Bottles': 0.86,
    'Essential Oils': 0.82,
  },
  'Raw Butters & Carrier Oils': {
    'Cosmetic Preservatives & Chemicals': 0.92,
    'Skincare & Body Bases': 0.9,
    'Cosmetic Jars & Bottles': 0.88,
    'Essential Oils': 0.86,
    'Artisan Soap Bases': 0.84,
    'Food-Grade Flavor Oils': 0.8,
  },
  'Skincare & Body Bases': {
    'Cosmetic Jars & Bottles': 0.94,
    'Cosmetic Preservatives & Chemicals': 0.9,
    'Hydrosols & Floral Waters': 0.88,
    'Raw Butters & Carrier Oils': 0.86,
    'Skin Safe Fragrances': 0.84,
    'Essential Oils': 0.82,
  },
  'Haircare & Wash Bases': {
    'Cosmetic Jars & Bottles': 0.9,
    'Essential Oils': 0.88,
    'Cosmetic Preservatives & Chemicals': 0.86,
    'Hydrosols & Floral Waters': 0.82,
    'Skin Safe Fragrances': 0.8,
  },
  'Hydrosols & Floral Waters': {
    'Cosmetic Jars & Bottles': 0.9,
    'Dry Flowers and Clays': 0.88,
    'Skincare & Body Bases': 0.86,
    'Cosmetic Preservatives & Chemicals': 0.84,
  },
  'Micas & Pigments': {
    'Artisan Soap Bases': 0.92,
    'Candle Waxes & Additives': 0.88,
    'Resin & Concrete Craft': 0.88,
    'Soap & Bar Moulds': 0.86,
    'Eco-Resin & Stone Moulds': 0.84,
  },
  'Decor & Accessories': {
    'Candle Waxes & Additives': 0.88,
    'Wick Systems & Hardware': 0.86,
    'Fragrance Oils': 0.84,
    'Packaging Boxes & Mailers': 0.82,
    'Gift Bags & Pouches': 0.8,
  },
  'DIY & Starter Kits': {
    'Micas & Pigments': 0.88,
    'Fragrance Oils': 0.84,
    'Studio Equipment': 0.82,
    'Gift Bags & Pouches': 0.8,
  },
  'Silicone & Baking Molds': {
    'Candle Waxes & Additives': 0.9,
    'Artisan Soap Bases': 0.86,
    'Fragrance Oils': 0.86,
    'Micas & Pigments': 0.84,
    'Wick Systems & Hardware': 0.82,
    'Studio Equipment': 0.84,
  },
  'Festive & Holiday Molds': {
    'Candle Waxes & Additives': 0.92,
    'Fragrance Oils': 0.88,
    'Wick Systems & Hardware': 0.84,
    'Decor & Accessories': 0.82,
  },
};

export interface ImpulseProductCandidate {
  id: string;
  title: string;
  category?: string | null;
  price: number;
  customerPrice?: number | null;
  mrp?: number | null;
  stock: number;
  imageUrl?: string | null;
  status?: string;
  isActive?: boolean;
  supplierAvailable?: boolean;
  wholesaleTiers?: unknown;
  source?: string | null;
}

export interface ScoredImpulseRecommendation {
  id: string;
  title: string;
  price: number;
  originalPrice: number;
  image: string;
  category: string;
  silhouetteKey: string;
  closesGap: boolean;
  newGapAfter: number;
  score: number;
}

export interface ImpulseScoringContext {
  cartProductIds: string[];
  cartCategories: string[];
  cartSubtotalINR: number;
  gapINR: number;
  targetCount?: number;
  maxPerCategory?: number;
  maxPerSilhouette?: number;
  ruleScores?: Map<string, { lift: number; confidence: number; support: number }>;
  categoryRuleScores?: Map<string, { lift: number; confidence: number; support: number }>;
  velocityByProduct?: Map<string, { recentOrders: number; distinctBuyers: number; totalUnits: number }>;
  customerHistoryByProduct?: Map<string, number>;
}

/**
 * Dynamically adapts max add-on price ceiling to the customer's active basket size
 * (grounded in live order quantiles: p25 ₹246, median ₹473, p75 ₹958).
 */
export function computeDynamicImpulseCeilingINR(cartSubtotalINR: number, gapINR: number): number {
  const safeSubtotal = Math.max(0, Number(cartSubtotalINR) || 0);
  const safeGap = Math.max(0, Number(gapINR) || 0);

  let baseCeiling: number;
  if (safeSubtotal <= 0) {
    baseCeiling = 450;
  } else if (safeSubtotal < 500) {
    baseCeiling = Math.min(600, Math.max(320, Math.round(safeSubtotal * 0.95 + 120)));
  } else if (safeSubtotal < 1500) {
    baseCeiling = Math.min(850, Math.max(450, Math.round(safeSubtotal * 0.65)));
  } else if (safeSubtotal < 3500) {
    baseCeiling = 950;
  } else {
    baseCeiling = HARD_MAX_IMPULSE_PRICE_INR;
  }

  // Allow valid tier-gap closers when customer is within reach of ₹5,000 / ₹10,000 milestone
  if (safeGap > 0 && safeGap <= HARD_MAX_IMPULSE_PRICE_INR) {
    baseCeiling = Math.max(baseCeiling, Math.min(HARD_MAX_IMPULSE_PRICE_INR, Math.round(safeGap + 180)));
  }

  return Math.min(HARD_MAX_IMPULSE_PRICE_INR, Math.max(MIN_IMPULSE_PRICE_INR + 50, baseCeiling));
}

/**
 * Clusters visually/structurally similar items (e.g., 25 Gold Filigree Attar Bottles)
 * so one product family cannot monopolize all checkout add-on slots.
 */
export function getSilhouetteClusterKey(title: string, category: string): string {
  const catLower = (category || '').toLowerCase();
  const norm = normalizeProductTitle(title || '').toLowerCase();

  if (catLower.includes('attar') || /\battar bottle\b/.test(norm)) {
    return 'silhouette:attar-bottle';
  }
  if (catLower.includes('reed') || /\breed diffuser stick\b/.test(norm)) {
    return 'silhouette:reed-sticks';
  }
  if (/\bsoap base\b/.test(norm)) {
    return 'silhouette:soap-base';
  }
  if (/\bglass jar\b/.test(norm) && /\b100\s*ml\b/.test(norm)) {
    return 'silhouette:100ml-candle-jar';
  }
  if (/\bpouch\b/.test(norm) && /\bpotli\b/.test(norm)) {
    return 'silhouette:potli-pouch';
  }
  return `cat:${catLower}:${norm.split(/\s+/).slice(0, 3).join('-')}`;
}

export function isDurableMouldOrToolCategory(category: string): boolean {
  return /mould|mold|equipment|tool/i.test(category || '');
}

export function isEligibleImpulseCandidate(
  product: ImpulseProductCandidate,
  options: {
    excludeProductIds?: Set<string>;
    maxPriceINR?: number;
    minStock?: number;
  } = {}
): { eligible: boolean; priceINR: number; cleanTitle: string } {
  const { excludeProductIds, maxPriceINR = HARD_MAX_IMPULSE_PRICE_INR, minStock = 2 } = options;
  const pId = String(product.id || '');

  if (!pId || excludeProductIds?.has(pId) || isHeldOrRestrictedAuditItem(pId)) {
    return { eligible: false, priceINR: 0, cleanTitle: '' };
  }
  if (product.status && product.status !== 'PUBLISHED') {
    return { eligible: false, priceINR: 0, cleanTitle: '' };
  }
  if (product.isActive === false || product.supplierAvailable === false) {
    return { eligible: false, priceINR: 0, cleanTitle: '' };
  }
  if (Number(product.stock || 0) < minStock) {
    return { eligible: false, priceINR: 0, cleanTitle: '' };
  }
  if (!product.imageUrl || String(product.imageUrl).endsWith('/og-image.jpg')) {
    return { eligible: false, priceINR: 0, cleanTitle: '' };
  }

  const cleanTitle = normalizeProductTitle(product.title || 'Product', 'Product');
  if (!cleanTitle || BULK_CHEMICAL_RE.test(cleanTitle)) {
    return { eligible: false, priceINR: 0, cleanTitle: '' };
  }

  const priceINR = calculateItemPrice(product, 1);
  if (priceINR < MIN_IMPULSE_PRICE_INR || priceINR > maxPriceINR) {
    return { eligible: false, priceINR, cleanTitle };
  }

  // Variant completeness check: reject broken variant definitions with zero in-stock priced option
  const { variants } = resolveProductVariantsAndUnit({
    product: product as unknown as Record<string, unknown>,
  });
  if (variants && variants.length > 0) {
    const hasSellableVariant = variants.some((v) => v.inStock !== false && Number(v.price) >= MIN_IMPULSE_PRICE_INR);
    if (!hasSellableVariant) {
      return { eligible: false, priceINR, cleanTitle };
    }
  }

  return { eligible: true, priceINR, cleanTitle };
}

export function computePriceSuitability(
  priceINR: number,
  cartSubtotalINR: number,
  gapINR: number,
  ceilingINR: number
): number {
  const idealTarget =
    gapINR > 0 && gapINR <= ceilingINR
      ? Math.min(ceilingINR, gapINR)
      : cartSubtotalINR > 0
      ? Math.min(380, Math.max(45, cartSubtotalINR * 0.28))
      : 120;

  if (priceINR <= 0) return 0;

  // Sweet spot impulse add-on around ₹25–₹350 or near tier gap
  const ratioDiff = Math.abs(priceINR - idealTarget) / Math.max(60, idealTarget);
  let score = Math.max(0.15, Math.min(1.0, 1.0 - ratioDiff * 0.55));
  if (priceINR <= 150) score = Math.min(1.0, score + 0.12);
  if (gapINR > 0 && priceINR >= gapINR && priceINR <= Math.min(ceilingINR, gapINR + 250)) {
    score = 1.0;
  }
  return score;
}

export function computeCategoryAffinity(candidateCategory: string, cartCategories: string[]): number {
  if (!cartCategories.length) {
    // Broad studio accessories & consumables score slightly higher as cold discovery items
    if (/equipment|tool|reed|pouch|jar|fragrance|soap/i.test(candidateCategory)) return 0.72;
    return 0.5;
  }

  let best = 0.25;
  const candLower = candidateCategory.toLowerCase();
  for (const cartCat of cartCategories) {
    const directMap = CATEGORY_COMPANIONS[cartCat];
    if (directMap) {
      if (directMap[candidateCategory] !== undefined) {
        best = Math.max(best, directMap[candidateCategory]);
        continue;
      }
      for (const [key, val] of Object.entries(directMap)) {
        if (key.toLowerCase() === candLower) {
          best = Math.max(best, val);
        }
      }
    }
    // Same fragrance/candle family still makes sense if scent/container differs (moderate prior)
    if (cartCat.toLowerCase() === candLower) {
      best = Math.max(best, /mould|equipment/i.test(candLower) ? 0.38 : 0.62);
    }
  }
  return best;
}

/**
 * Multi-signal impulse scoring + silhouette/category diversity selection.
 */
export function scoreAndDiversifyImpulseRecs(
  candidates: ImpulseProductCandidate[],
  ctx: ImpulseScoringContext
): ScoredImpulseRecommendation[] {
  const targetCount = ctx.targetCount ?? 12;
  const maxPerCategory = ctx.maxPerCategory ?? 2;
  const maxPerSilhouette = ctx.maxPerSilhouette ?? 1;
  const excludeIds = new Set(ctx.cartProductIds.map(String));
  const ceilingINR = computeDynamicImpulseCeilingINR(ctx.cartSubtotalINR, ctx.gapINR);

  const seenTitles = new Set<string>();
  const scored: ScoredImpulseRecommendation[] = [];

  for (const p of candidates) {
    const check = isEligibleImpulseCandidate(p, {
      excludeProductIds: excludeIds,
      maxPriceINR: ceilingINR,
      minStock: 2,
    });
    if (!check.eligible) continue;

    const titleKey = check.cleanTitle.toLowerCase();
    if (seenTitles.has(titleKey)) continue;
    seenTitles.add(titleKey);

    const pId = String(p.id);
    const category = String(p.category || 'Supplies');
    const silhouetteKey = getSilhouetteClusterKey(check.cleanTitle, category);

    // 1. Apriori + Category rule signal normalized [0, 1]
    const prodRule = ctx.ruleScores?.get(pId);
    const catRule = ctx.categoryRuleScores?.get(pId);
    const rawRuleStrength = prodRule
      ? prodRule.lift * prodRule.confidence + prodRule.support * 0.5
      : catRule
      ? (catRule.lift * catRule.confidence) * 0.72
      : 0;
    const aprioriNorm = rawRuleStrength > 0 ? Math.min(1, rawRuleStrength / 4.5) : 0;

    // 2. Category complementarity signal [0, 1]
    const categoryRelevance = computeCategoryAffinity(category, ctx.cartCategories);

    // 3. Dynamic price suitability relative to cart value [0, 1]
    const priceSuitability = computePriceSuitability(
      check.priceINR,
      ctx.cartSubtotalINR,
      ctx.gapINR,
      ceilingINR
    );

    // 4. Recency & sales velocity [0, 1]
    const vel = ctx.velocityByProduct?.get(pId);
    const recencyVelocity = vel
      ? Math.min(1, vel.recentOrders * 0.16 + vel.distinctBuyers * 0.14 + Math.min(vel.totalUnits, 20) * 0.02)
      : 0;

    // 5. Inventory depth confidence [0, 1]
    const stockNum = Number(p.stock || 0);
    const stockConfidence = stockNum >= 25 ? 1.0 : stockNum >= 8 ? 0.75 : 0.45;

    // 6. Personal purchase history affinity
    const pastOrders = ctx.customerHistoryByProduct?.get(pId) || 0;
    let personalRepeatAffinity = 0.35;
    if (pastOrders > 0) {
      personalRepeatAffinity = isDurableMouldOrToolCategory(category)
        ? 0.05 // avoid re-recommending durable moulds already bought
        : Math.min(1.0, 0.7 + pastOrders * 0.15); // favour consumables customer reorders
    }

    const closesGap =
      ctx.gapINR > 0 &&
      ctx.gapINR <= HARD_MAX_IMPULSE_PRICE_INR &&
      check.priceINR >= ctx.gapINR;

    const gapCloserBoost =
      closesGap && check.priceINR <= ctx.gapINR + 280 ? 0.24 : closesGap ? 0.08 : 0;

    const totalScore =
      0.30 * aprioriNorm +
      0.24 * categoryRelevance +
      0.18 * priceSuitability +
      0.12 * recencyVelocity +
      0.08 * stockConfidence +
      0.08 * personalRepeatAffinity +
      gapCloserBoost;

    const normalizedMrp = normalizeProductMrpToINR(p);
    const mrpNum = normalizedMrp && normalizedMrp > check.priceINR ? Math.round(normalizedMrp) : 0;
    const custNum = p.customerPrice
      ? Math.round(normalizeProductBasePriceToINR({ ...p, price: p.customerPrice }))
      : 0;
    const originalPrice = mrpNum > check.priceINR ? mrpNum : custNum > check.priceINR ? custNum : check.priceINR;

    scored.push({
      id: pId,
      title: check.cleanTitle,
      price: check.priceINR,
      originalPrice,
      image: String(p.imageUrl),
      category,
      silhouetteKey,
      closesGap,
      newGapAfter: Math.max(0, ctx.gapINR - check.priceINR),
      score: Number(totalScore.toFixed(5)),
    });
  }

  scored.sort((a, b) => b.score - a.score || a.price - b.price || a.id.localeCompare(b.id));

  // Diversity & non-consecutive interleaving selection
  const pool = [...scored];
  const picked: ScoredImpulseRecommendation[] = [];
  const categoryCounts = new Map<string, number>();
  const silhouetteCounts = new Map<string, number>();

  while (picked.length < targetCount && pool.length > 0) {
    const lastCat = picked.length > 0 ? picked[picked.length - 1].category.toLowerCase() : null;

    // Pass 1: find best candidate respecting category cap, silhouette cap, and non-consecutive category
    let chosenIdx = pool.findIndex((item) => {
      const cKey = item.category.toLowerCase();
      return (
        cKey !== lastCat &&
        (categoryCounts.get(cKey) || 0) < maxPerCategory &&
        (silhouetteCounts.get(item.silhouetteKey) || 0) < maxPerSilhouette
      );
    });

    // Pass 2: allow consecutive only if category/silhouette caps still hold
    if (chosenIdx === -1) {
      chosenIdx = pool.findIndex((item) => {
        const cKey = item.category.toLowerCase();
        return (
          (categoryCounts.get(cKey) || 0) < maxPerCategory &&
          (silhouetteCounts.get(item.silhouetteKey) || 0) < maxPerSilhouette
        );
      });
    }

    // Pass 3: relax silhouette cap to maxPerSilhouette + 1 only if needed to fill minimum shelf
    if (chosenIdx === -1 && picked.length < Math.min(targetCount, 8)) {
      chosenIdx = pool.findIndex((item) => {
        const cKey = item.category.toLowerCase();
        return (
          (categoryCounts.get(cKey) || 0) < maxPerCategory &&
          (silhouetteCounts.get(item.silhouetteKey) || 0) < maxPerSilhouette + 1
        );
      });
    }

    if (chosenIdx === -1) break;

    const [pickedItem] = pool.splice(chosenIdx, 1);
    const cKey = pickedItem.category.toLowerCase();
    picked.push(pickedItem);
    categoryCounts.set(cKey, (categoryCounts.get(cKey) || 0) + 1);
    silhouetteCounts.set(
      pickedItem.silhouetteKey,
      (silhouetteCounts.get(pickedItem.silhouetteKey) || 0) + 1
    );
  }

  return picked;
}
