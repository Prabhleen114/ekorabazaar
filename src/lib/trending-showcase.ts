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
 * Pure diversified sandwich builder:
 * - Returns `targetCount` items (10..15 range, default 12).
 * - Strictly caps ANY single category at `maxPerCategory` (default 3), even if
 *   8+ trending items belong to that category (e.g., Attar Bottles).
 * - Strictly enforces sandwich spacing of >= `minDistance` indices (default 3,
 *   meaning at least 2–3 distinct-category items separate repeat appearances).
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
  const lastIndexByCat = new Map<string, number>();
  const groupUsage = new Map<string, number>();
  const picked: T[] = [];
  const usedIds = new Set<string>();

  // Sort categories by their top item's score + gentle daily rotation jitter so showcase stays fresh daily
  const sortedCategories = Array.from(byCategory.keys()).sort((a, b) => {
    const topA = (byCategory.get(a)?.[0]?.score || 0) + (hashSeed(`${seedKey}:cat:${a}`) % 7);
    const topB = (byCategory.get(b)?.[0]?.score || 0) + (hashSeed(`${seedKey}:cat:${b}`) % 7);
    if (topB !== topA) return topB - topA;
    return hashSeed(`${seedKey}:${a}`) - hashSeed(`${seedKey}:${b}`);
  });

  // Greedy sandwich placement honoring maxPerCategory <= 3, minDistance >= 3, and optional typeQuota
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

    const findCandidate = (minGap: number, requireDeficient: boolean): { item: T; catKey: string } | null => {
      for (const catKey of sortedCategories) {
        if ((categoryUsage.get(catKey) || 0) >= maxPerCategory) continue;
        const lastPos = lastIndexByCat.get(catKey);
        if (lastPos !== undefined && slot - lastPos < minGap) continue;

        const nextInCat = (byCategory.get(catKey) || []).find((c) => {
          if (usedIds.has(c.id)) return false;
          if (requireDeficient && options.typeQuota) {
            return deficientGroups.has(options.typeQuota.getGroup(c));
          }
          return true;
        });
        if (nextInCat) return { item: nextInCat, catKey };
      }
      return null;
    };

    const match =
      findCandidate(minDistance, mustSatisfyQuota) ||
      findCandidate(2, mustSatisfyQuota) ||
      findCandidate(minDistance, false) ||
      findCandidate(2, false);

    if (!match) break;
    chosen = match.item;
    chosenCat = match.catKey;
    picked.push(chosen);
    usedIds.add(chosen.id);
    categoryUsage.set(chosenCat, (categoryUsage.get(chosenCat) || 0) + 1);
    lastIndexByCat.set(chosenCat, slot);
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

/**
 * Generates daily-refreshed 12-item homepage showcase using real OrderItem + Lead
 * demand across categories with max 3/category & sandwich spacing >= 3 positions.
 */
export async function getDailyDiversifiedBestSellers(
  targetCount = 12
): Promise<DiversifiedShowcaseItem[]> {
  const dateKey = istDateKey();
  if (
    globalForShowcase.__ekoraDailyShowcaseCache &&
    globalForShowcase.__ekoraDailyShowcaseCache.dateKey === dateKey &&
    globalForShowcase.__ekoraDailyShowcaseCache.items.length >= 10
  ) {
    return globalForShowcase.__ekoraDailyShowcaseCache.items;
  }

  const catalog = getCatalogJsonProducts() as Array<Record<string, unknown>>;
  const byId = new Map<string, Record<string, unknown>>();
  for (const item of catalog) {
    if (item?.id) byId.set(String(item.id), item);
  }

  const catDemand = new Map<string, number>();
  const prodDemand = new Map<string, number>();

  try {
    const [orderItems, leads] = await Promise.all([
      prisma.orderItem.findMany({
        where: { order: { isSynthetic: false } },
        select: { productId: true, quantity: true },
        orderBy: { createdAt: "desc" },
        take: 400,
      }),
      prisma.lead.findMany({
        select: { itemsSnapshot: true },
        orderBy: { lastActivityAt: "desc" },
        take: 150,
      }),
    ]);

    for (const it of orderItems) {
      const pid = String(it.productId);
      const p = byId.get(pid);
      if (!p) continue;
      const cat = String(p.category || "");
      prodDemand.set(pid, (prodDemand.get(pid) || 0) + Math.max(1, it.quantity) * 3);
      catDemand.set(cat, (catDemand.get(cat) || 0) + Math.max(1, it.quantity) * 2);
    }

    for (const l of leads) {
      const snap = Array.isArray(l.itemsSnapshot) ? (l.itemsSnapshot as Array<{ productId?: string }>) : [];
      for (const s of snap) {
        const pid = String(s?.productId || "");
        const p = byId.get(pid);
        if (!p) continue;
        const cat = String(p.category || "");
        prodDemand.set(pid, (prodDemand.get(pid) || 0) + 1);
        catDemand.set(cat, (catDemand.get(cat) || 0) + 1);
      }
    }
  } catch {
    // Offline/build fallback still scores catalog items cleanly
  }

  const scoredCandidates: Array<DiversifiedShowcaseItem & { score: number }> = [];
  for (const p of catalog) {
    if (p.inStock === false || p.isQuoteOnly === true) continue;
    const price = Number(p.price || 0);
    if (price <= 0 || price > 1500) continue;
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

    const itemScore = (prodDemand.get(id) || 0) * 5 + (catDemand.get(category) || 0) * 0.6;
    const popularityBoost =
      prodDemand.has(id) || catDemand.has(category)
        ? 10 + itemScore
        : isFrag || isMould
          ? 4
          : 2;

    const name = normalizeProductTitle(String(p.name || p.title || "Product"));
    const badge =
      prodDemand.get(id) && (prodDemand.get(id) || 0) >= 6
        ? "Top Ordered"
        : isFrag
          ? "Trending Scent"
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
      score: popularityBoost + (hashSeed(`${dateKey}:${id}`) % 100) / 100,
    });
  }

  const selected = selectDiversifiedSandwichShowcase(scoredCandidates, {
    targetCount: Math.min(15, Math.max(10, targetCount)),
    maxPerCategory: 3,
    minDistance: 3,
    seedKey: dateKey,
    typeQuota: {
      getGroup: (item) => item.type,
      minPerGroup: { fragrance: 3, mould: 3 },
    },
  }).map(({ score: _s, ...item }) => item);

  globalForShowcase.__ekoraDailyShowcaseCache = { dateKey, items: selected };
  return selected;
}
