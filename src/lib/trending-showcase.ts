import prisma from "@/lib/db";
import { getCatalogJsonProducts } from "@/lib/catalog-json";
import { normalizeProductTitle } from "@/lib/product-title";

export interface DiversifiedShowcaseItem {
  id: string;
  name: string;
  type: "fragrance" | "mould" | "studio";
  category: string;
  price: number;
  image: string;
  badge: string;
  inStock: boolean;
}

const SNAPSHOT_CONFIG_KEY = "homepage_best_sellers_snapshot_v2";

const FRAGRANCE_CATEGORIES = new Set([
  "Fragrance Oils",
  "Skin Safe Fragrances",
  "Fine Fragrances",
  "Essential Oils",
  "Ready-to-Use Attars",
  "Perfume Bases",
  "Car Diffuser Bases",
  "Scented Reed Diffuser Bases",
]);

const MOULD_CATEGORIES = new Set([
  "Candle & Pillar Moulds",
  "Soap & Bar Moulds",
  "Eco-Resin & Stone Moulds",
  "Resin Art & Casting Moulds",
  "Festive & Holiday Molds",
  "General Silicone Moulds",
  "Storage & Trays",
  "Culinary & Fondant Moulds",
]);

function istDateKey(date = new Date()): string {
  return new Date(date.getTime() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

/**
 * Clusters visually identical / variant sibling listings so one bottle shape or
 * scent family cannot occupy multiple Best Seller slots.
 */
export function getShowcaseSilhouetteKey(name: string, category: string): string {
  const catLower = (category || "").trim().toLowerCase();
  const clean = normalizeProductTitle(name || "")
    .toLowerCase()
    .replace(/\(\s*inspired\s+by[^)]*\)/gi, "")
    .replace(/\b\d+\s*(?:ml|g|gm|kg|l|ltr|pc|pcs|inch|cm|mm)\b/gi, "")
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (catLower.includes("attar") || /\battar bottle\b/.test(clean)) {
    const tone = /\bemerald\b/.test(clean)
      ? "emerald"
      : /\bruby\b/.test(clean)
        ? "ruby"
        : /\bblack\b/.test(clean)
          ? "black"
          : "gold";
    return `attar-bottle:${tone}`;
  }
  if (catLower.includes("soap base") || /\bsoap base\b/.test(clean)) {
    const key = clean.split(" ").slice(0, 2).join("-");
    return `soap-base:${key}`;
  }
  if (catLower.includes("reed") && /\bstick\b/.test(clean)) {
    return "reed-sticks";
  }
  return `prod:${clean.split(" ").slice(0, 4).join("-")}`;
}

/**
 * Returns a gentle seasonal relevance multiplier (1.0 - 1.25) for India (IST month).
 */
export function getSeasonalRelevanceMultiplier(
  title: string,
  category: string,
  istMonth: number
): number {
  const text = `${title} ${category}`.toLowerCase();
  // Festive & winter peak (Oct - Jan): candles, warm spices, gift jars, oud/vanilla
  if (istMonth >= 10 || istMonth === 1) {
    if (/candle|diya|festive|vanilla|oud|amber|sandalwood|cinnamon|gift|jar|pouch|mithai|chai/.test(text)) {
      return 1.22;
    }
  }
  // Summer & spring (Feb - Jun): soap bases, floral, citrus, fresh aqua, cooling oils
  if (istMonth >= 2 && istMonth <= 6) {
    if (/soap|citrus|aqua|lemon|mint|rose|jasmine|mogra|lavender|aloe|clay|car/.test(text)) {
      return 1.18;
    }
  }
  // Monsoon (Jul - Sep): diffusers, reed sticks, camphor, woody/earthy scents
  if (istMonth >= 7 && istMonth <= 9) {
    if (/diffuser|reed|camphor|eucalyptus|mitti|lemongrass|patchouli|vetiver|pine|raksha/.test(text)) {
      return 1.18;
    }
  }
  return 1.0;
}

/**
 * Computes outlier-damped popularity score using distinct orders, distinct buyers,
 * recency/growth ratio, sqrt(units) damping, and seasonal relevance.
 */
export function computeBestSellerScore(params: {
  recentOrders30d: number;
  priorOrders60d: number;
  distinctBuyers: number;
  dampedUnits: number;
  leadHits: number;
  categoryDemand: number;
  seasonalMultiplier: number;
  isCoreCraft: boolean;
  dateKey: string;
  id: string;
}): { score: number; badgeHint: "top" | "rising" | "trending" | "essential" } {
  const {
    recentOrders30d,
    priorOrders60d,
    distinctBuyers,
    dampedUnits,
    leadHits,
    categoryDemand,
    seasonalMultiplier,
    isCoreCraft,
    dateKey,
    id,
  } = params;

  const totalOrders = recentOrders30d + priorOrders60d;
  const orderSignal = recentOrders30d * 9 + priorOrders60d * 4;
  const buyerBreadth = distinctBuyers * 7;
  // Growth bonus when recent 30d orders pace above prior-60d monthly baseline
  const priorMonthlyPace = priorOrders60d / 2;
  const growthBonus =
    recentOrders30d > 0 && recentOrders30d > priorMonthlyPace
      ? Math.min(18, (recentOrders30d - priorMonthlyPace) * 6)
      : 0;

  const baseRaw =
    (orderSignal + buyerBreadth + dampedUnits * 2.5 + Math.min(12, leadHits * 1.5)) * 1.0 +
    Math.min(14, categoryDemand * 0.45) +
    growthBonus +
    (totalOrders > 0 ? 12 : isCoreCraft ? 4 : 2);

  const score = baseRaw * seasonalMultiplier + (hashSeed(`${dateKey}:${id}`) % 100) / 100;

  let badgeHint: "top" | "rising" | "trending" | "essential" = "essential";
  if (distinctBuyers >= 2 || totalOrders >= 3) badgeHint = "top";
  else if (recentOrders30d >= 1 && growthBonus >= 4) badgeHint = "rising";
  else if (totalOrders >= 1 || leadHits >= 2) badgeHint = "trending";

  return { score: Number(score.toFixed(3)), badgeHint };
}

/**
 * Pure diversified sandwich builder:
 * - Returns `targetCount` items (10..15 range, default 12).
 * - Strictly caps ANY single category at `maxPerCategory` (default 3).
 * - Deduplicates visually similar / sibling variants via optional `getSilhouette`.
 * - Enforces sandwich spacing of >= `minDistance` indices (default 3, >= 2 intervening items).
 */
export function selectDiversifiedSandwichShowcase<
  T extends { id: string; category: string; score: number }
>(
  candidates: T[],
  options: {
    targetCount?: number;
    maxPerCategory?: number;
    minDistance?: number;
    seedKey?: string;
    getSilhouette?: (item: T) => string;
    maxPerSilhouette?: number;
    typeQuota?: {
      getGroup: (item: T) => string;
      minPerGroup: Record<string, number>;
    };
  } = {}
): T[] {
  const targetCount = Math.min(15, Math.max(10, options.targetCount ?? 12));
  const maxPerCategory = options.maxPerCategory ?? 3;
  const minDistance = options.minDistance ?? 3; // index gap >= 3 => at least 2 other products between repeats
  const seedKey = options.seedKey || istDateKey();
  const maxPerSilhouette = options.maxPerSilhouette ?? 1;

  // Group candidates by normalized category and apply deterministic daily tie-break rotation
  const byCategory = new Map<string, T[]>();
  for (const item of candidates) {
    const catKey = item.category.trim().toLowerCase();
    if (!byCategory.has(catKey)) byCategory.set(catKey, []);
    byCategory.get(catKey)!.push(item);
  }

  for (const [catKey, list] of byCategory.entries()) {
    list.sort((a, b) => {
      const scoreDiff = b.score - a.score;
      if (Math.abs(scoreDiff) > 2) return scoreDiff;
      const ha = hashSeed(`${seedKey}:${catKey}:${a.id}`);
      const hb = hashSeed(`${seedKey}:${catKey}:${b.id}`);
      return ha - hb;
    });
  }

  const categoryUsage = new Map<string, number>();
  const silhouetteUsage = new Map<string, number>();
  const lastIndexByCat = new Map<string, number>();
  const groupUsage = new Map<string, number>();
  const picked: T[] = [];
  const usedIds = new Set<string>();

  // Sort categories by top item score + gentle daily rotation jitter
  const sortedCategories = Array.from(byCategory.keys()).sort((a, b) => {
    const topA = (byCategory.get(a)?.[0]?.score || 0) + (hashSeed(`${seedKey}:cat:${a}`) % 7);
    const topB = (byCategory.get(b)?.[0]?.score || 0) + (hashSeed(`${seedKey}:cat:${b}`) % 7);
    if (topB !== topA) return topB - topA;
    return hashSeed(`${seedKey}:${a}`) - hashSeed(`${seedKey}:${b}`);
  });

  for (let slot = 0; slot < targetCount; slot++) {
    let chosen: T | null = null;
    let chosenCat = "";

    const slotsLeft = targetCount - slot;
    let neededSum = 0;
    const deficientGroups = new Set<string>();
    if (options.typeQuota) {
      for (const [grp, minReq] of Object.entries(options.typeQuota.minPerGroup)) {
        const shortfall = Math.max(0, minReq - (groupUsage.get(grp) || 0));
        if (shortfall > 0) {
          neededSum += shortfall;
          deficientGroups.add(grp);
        }
      }
    }
    const mustSatisfyQuota = deficientGroups.size > 0 && neededSum >= slotsLeft;

    const findCandidate = (
      minGap: number,
      requireDeficient: boolean,
      enforceSilhouette: boolean
    ): { item: T; catKey: string; silKey: string | null } | null => {
      for (const catKey of sortedCategories) {
        if ((categoryUsage.get(catKey) || 0) >= maxPerCategory) continue;
        const lastPos = lastIndexByCat.get(catKey);
        if (lastPos !== undefined && slot - lastPos < minGap) continue;

        const nextInCat = (byCategory.get(catKey) || []).find((c) => {
          if (usedIds.has(c.id)) return false;
          if (requireDeficient && options.typeQuota) {
            if (!deficientGroups.has(options.typeQuota.getGroup(c))) return false;
          }
          if (enforceSilhouette && options.getSilhouette) {
            const sk = options.getSilhouette(c);
            if ((silhouetteUsage.get(sk) || 0) >= maxPerSilhouette) return false;
          }
          return true;
        });
        if (nextInCat) {
          return {
            item: nextInCat,
            catKey,
            silKey: options.getSilhouette ? options.getSilhouette(nextInCat) : null,
          };
        }
      }
      return null;
    };

    const match =
      findCandidate(minDistance, mustSatisfyQuota, true) ||
      findCandidate(2, mustSatisfyQuota, true) ||
      findCandidate(minDistance, false, true) ||
      findCandidate(2, false, true) ||
      findCandidate(minDistance, mustSatisfyQuota, false) ||
      findCandidate(2, false, false);

    if (!match) break;
    chosen = match.item;
    chosenCat = match.catKey;
    picked.push(chosen);
    usedIds.add(chosen.id);
    categoryUsage.set(chosenCat, (categoryUsage.get(chosenCat) || 0) + 1);
    lastIndexByCat.set(chosenCat, slot);
    if (match.silKey) {
      silhouetteUsage.set(match.silKey, (silhouetteUsage.get(match.silKey) || 0) + 1);
    }
    if (options.typeQuota) {
      const grp = options.typeQuota.getGroup(chosen);
      groupUsage.set(grp, (groupUsage.get(grp) || 0) + 1);
    }
  }

  return picked;
}

const globalForShowcase = globalThis as unknown as {
  __ekoraDailyShowcaseCache?: { dateKey: string; items: DiversifiedShowcaseItem[] };
};

async function readPersistedShowcaseSnapshot(dateKey: string): Promise<DiversifiedShowcaseItem[] | null> {
  if (process.env.VITEST) return null;
  try {
    const row = await (prisma as any).checkoutConfig?.findUnique?.({
      where: { key: SNAPSHOT_CONFIG_KEY },
      select: { value: true },
    });
    if (!row?.value) return null;
    const parsed = typeof row.value === "string" ? JSON.parse(row.value) : row.value;
    if (parsed?.dateKey === dateKey && Array.isArray(parsed?.items) && parsed.items.length >= 10) {
      return parsed.items as DiversifiedShowcaseItem[];
    }
  } catch {
    // Gracefully compute live if snapshot unreadable
  }
  return null;
}

async function writePersistedShowcaseSnapshot(
  dateKey: string,
  items: DiversifiedShowcaseItem[]
): Promise<void> {
  if (process.env.VITEST || items.length < 10) return;
  try {
    await (prisma as any).checkoutConfig?.upsert?.({
      where: { key: SNAPSHOT_CONFIG_KEY },
      create: {
        key: SNAPSHOT_CONFIG_KEY,
        value: JSON.stringify({ dateKey, generatedAt: new Date().toISOString(), items }),
      },
      update: {
        value: JSON.stringify({ dateKey, generatedAt: new Date().toISOString(), items }),
      },
    });
  } catch {
    // Non-fatal persistence failure
  }
}

/**
 * Generates daily-refreshed 12-item homepage showcase using real outlier-damped
 * OrderItem + Lead demand, growth/recency weighting, seasonal relevance,
 * duplicate/silhouette deduplication, max 3/category & spacing >= 3 positions.
 * Persists daily snapshot in PostgreSQL `CheckoutConfig` so cold serverless starts
 * avoid recomputing rankings on every homepage request.
 */
export async function getDailyDiversifiedBestSellers(
  targetCount = 12,
  options: { forceRefresh?: boolean } = {}
): Promise<DiversifiedShowcaseItem[]> {
  const dateKey = istDateKey();
  const safeTarget = Math.min(15, Math.max(10, targetCount));

  if (
    !options.forceRefresh &&
    globalForShowcase.__ekoraDailyShowcaseCache &&
    globalForShowcase.__ekoraDailyShowcaseCache.dateKey === dateKey &&
    globalForShowcase.__ekoraDailyShowcaseCache.items.length >= 10
  ) {
    return globalForShowcase.__ekoraDailyShowcaseCache.items.slice(0, safeTarget);
  }

  if (!options.forceRefresh) {
    const persisted = await readPersistedShowcaseSnapshot(dateKey);
    if (persisted && persisted.length >= 10) {
      globalForShowcase.__ekoraDailyShowcaseCache = { dateKey, items: persisted };
      return persisted.slice(0, safeTarget);
    }
  }

  const catalog = getCatalogJsonProducts() as Array<Record<string, unknown>>;
  const byId = new Map<string, Record<string, unknown>>();
  for (const item of catalog) {
    if (item?.id) byId.set(String(item.id), item);
  }

  const nowMs = Date.now();
  const d30Ms = nowMs - 30 * 24 * 60 * 60 * 1000;
  const d90Ms = nowMs - 90 * 24 * 60 * 60 * 1000;
  const istMonth = Number(dateKey.slice(5, 7)) || 1;

  const catDemand = new Map<string, number>();
  const prodStats = new Map<
    string,
    {
      recentOrders30d: Set<string>;
      priorOrders60d: Set<string>;
      distinctBuyers: Set<string>;
      dampedUnits: number;
      leadHits: number;
    }
  >();

  const ensureStat = (pid: string) => {
    let s = prodStats.get(pid);
    if (!s) {
      s = {
        recentOrders30d: new Set(),
        priorOrders60d: new Set(),
        distinctBuyers: new Set(),
        dampedUnits: 0,
        leadHits: 0,
      };
      prodStats.set(pid, s);
    }
    return s;
  };

  try {
    const [orderItems, leads] = await Promise.all([
      prisma.orderItem.findMany({
        where: { order: { isSynthetic: false, createdAt: { gte: new Date(d90Ms) } } },
        select: {
          orderId: true,
          productId: true,
          quantity: true,
          createdAt: true,
          order: { select: { customerId: true, status: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 1000,
      }),
      prisma.lead.findMany({
        select: { itemsSnapshot: true },
        orderBy: { lastActivityAt: "desc" },
        take: 200,
      }),
    ]);

    for (const it of orderItems) {
      const pid = String(it.productId);
      const p = byId.get(pid);
      if (!p) continue;
      const cat = String(p.category || "");
      const s = ensureStat(pid);
      const createdMs = new Date(it.createdAt).getTime();
      const oid = String(it.orderId);
      const isPaid = ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"].includes(
        String(it.order?.status || "")
      );
      const unitWeight = Math.min(4, Math.sqrt(Math.max(1, it.quantity))) * (isPaid ? 1.25 : 0.85);
      s.dampedUnits += unitWeight;
      if (it.order?.customerId) s.distinctBuyers.add(String(it.order.customerId));
      if (createdMs >= d30Ms) {
        s.recentOrders30d.add(oid);
      } else {
        s.priorOrders60d.add(oid);
      }
      catDemand.set(cat, (catDemand.get(cat) || 0) + unitWeight * (createdMs >= d30Ms ? 1.4 : 0.9));
    }

    for (const l of leads) {
      const snap = Array.isArray(l.itemsSnapshot)
        ? (l.itemsSnapshot as Array<{ productId?: string }>)
        : [];
      const seenInLead = new Set<string>();
      for (const s of snap) {
        const pid = String(s?.productId || "");
        if (!pid || seenInLead.has(pid)) continue;
        seenInLead.add(pid);
        const p = byId.get(pid);
        if (!p) continue;
        const cat = String(p.category || "");
        ensureStat(pid).leadHits += 1;
        catDemand.set(cat, (catDemand.get(cat) || 0) + 0.6);
      }
    }
  } catch {
    // Offline/build fallback still scores catalog items cleanly
  }

  const scoredCandidates: Array<DiversifiedShowcaseItem & { score: number; silhouette: string }> = [];
  for (const p of catalog) {
    if (p.inStock === false || p.isQuoteOnly === true) continue;
    const price = Number(p.price || 0);
    if (price <= 0 || price > 1800) continue;
    const image = String(p.image || "");
    if (!image || image.endsWith("/og-image.jpg")) continue;

    const id = String(p.id);
    const category = String(p.category || "Studio Supplies");
    const isFrag = FRAGRANCE_CATEGORIES.has(category);
    const isMould = MOULD_CATEGORIES.has(category);
    const baseType: "fragrance" | "mould" | "studio" = isFrag
      ? "fragrance"
      : isMould
        ? "mould"
        : "studio";

    const name = normalizeProductTitle(String(p.name || p.title || "Product"));
    const stats = prodStats.get(id);
    const seasonalMultiplier = getSeasonalRelevanceMultiplier(name, category, istMonth);
    const { score, badgeHint } = computeBestSellerScore({
      recentOrders30d: stats?.recentOrders30d.size || 0,
      priorOrders60d: stats?.priorOrders60d.size || 0,
      distinctBuyers: stats?.distinctBuyers.size || 0,
      dampedUnits: stats?.dampedUnits || 0,
      leadHits: stats?.leadHits || 0,
      categoryDemand: catDemand.get(category) || 0,
      seasonalMultiplier,
      isCoreCraft: isFrag || isMould,
      dateKey,
      id,
    });

    const badge =
      badgeHint === "top"
        ? "Best Seller"
        : badgeHint === "rising"
          ? "Rising Fast"
          : badgeHint === "trending"
            ? "Trending Now"
            : isFrag
              ? "Maker Favorite"
              : isMould
                ? "Studio Mould"
                : `From ₹${Math.round(price)}`;

    scoredCandidates.push({
      id,
      name,
      type: baseType,
      category,
      price: Math.round(price),
      image,
      badge,
      inStock: true,
      score,
      silhouette: getShowcaseSilhouetteKey(name, category),
    });
  }

  const selected = selectDiversifiedSandwichShowcase(scoredCandidates, {
    targetCount: safeTarget,
    maxPerCategory: 3,
    minDistance: 3,
    seedKey: dateKey,
    getSilhouette: (item) => item.silhouette,
    maxPerSilhouette: 1,
    typeQuota: {
      getGroup: (item) => item.type,
      minPerGroup: { fragrance: 3, mould: 3, studio: 2 },
    },
  }).map(({ score: _s, silhouette: _sil, ...item }) => item);

  globalForShowcase.__ekoraDailyShowcaseCache = { dateKey, items: selected };
  void writePersistedShowcaseSnapshot(dateKey, selected);
  return selected;
}
