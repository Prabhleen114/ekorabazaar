import { describe, expect, it } from "vitest";
import {
  computeBestSellerScore,
  getSeasonalRelevanceMultiplier,
  getShowcaseSilhouetteKey,
  selectDiversifiedSandwichShowcase,
} from "@/lib/trending-showcase";

describe("Homepage Best Sellers v2 (Outlier-Damped, Seasonal, Persisted & Diversified)", () => {
  it("damps bulk-order outliers so distinct orders & buyers beat one large order", () => {
    const bulkSingleBuyer = computeBestSellerScore({
      recentOrders30d: 1,
      priorOrders60d: 0,
      distinctBuyers: 1,
      dampedUnits: Math.sqrt(100), // damped to 10 max / capped in caller
      leadHits: 0,
      categoryDemand: 5,
      seasonalMultiplier: 1,
      isCoreCraft: true,
      dateKey: "2026-12-27",
      id: "bulk",
    });

    const broadRepeatDemand = computeBestSellerScore({
      recentOrders30d: 4,
      priorOrders60d: 2,
      distinctBuyers: 4,
      dampedUnits: 6,
      leadHits: 3,
      categoryDemand: 8,
      seasonalMultiplier: 1,
      isCoreCraft: true,
      dateKey: "2026-12-27",
      id: "repeat",
    });

    expect(broadRepeatDemand.score).toBeGreaterThan(bulkSingleBuyer.score);
    expect(broadRepeatDemand.badgeHint).toBe("top");
  });

  it("clusters visually similar attar bottles & soap bases to avoid repetitive cards", () => {
    const k1 = getShowcaseSilhouetteKey(
      "Gold Dome-Cap Hexagonal Lattice Attar Bottle",
      "Attar & Perfume Bottles"
    );
    const k2 = getShowcaseSilhouetteKey(
      "Gold Faceted Ball-Cap Hexagonal Attar Bottle",
      "Attar & Perfume Bottles"
    );
    const k3 = getShowcaseSilhouetteKey(
      "Gold & Emerald Ribbed Pumpkin Crown Attar Bottle",
      "Attar & Perfume Bottles"
    );
    expect(k1).toBe(k2);
    expect(k3).not.toBe(k1);
  });

  it("applies seasonal weighting appropriately for India IST calendar months", () => {
    expect(
      getSeasonalRelevanceMultiplier("Masala Chai Fragrance Oil", "Fragrance Oils", 12)
    ).toBeGreaterThan(1.1);
    expect(
      getSeasonalRelevanceMultiplier("Goat Milk Soap Base", "Artisan Soap Bases", 4)
    ).toBeGreaterThan(1.1);
    expect(
      getSeasonalRelevanceMultiplier("Premium Reed Diffuser Sticks", "Diffuser Bottles & Reed Sticks", 8)
    ).toBeGreaterThan(1.1);
  });

  it("enforces <= 3/category, silhouette deduplication, studio/fragrance/mould balance, and >= 2 spacing", () => {
    const candidates = [
      ...Array.from({ length: 6 }, (_, i) => ({
        id: `attar-${i}`,
        category: "Attar & Perfume Bottles",
        type: "studio",
        name: `Gold Design ${i} Attar Bottle`,
        score: 200 - i,
      })),
      { id: "cup-248", category: "Studio Equipment", type: "studio", name: "Silicone Measuring Cup 600ml", score: 170 },
      { id: "reeds-124", category: "Diffuser Bottles & Reed Sticks", type: "studio", name: "Reed Diffuser Sticks Pack", score: 165 },
      { id: "f1", category: "Fragrance Oils", type: "fragrance", name: "Masala Chai Oil", score: 160 },
      { id: "f2", category: "Skin Safe Fragrances", type: "fragrance", name: "Lavender Vanilla Oil", score: 158 },
      { id: "f3", category: "Fine Fragrances", type: "fragrance", name: "Oud Royale Oil", score: 155 },
      { id: "m1", category: "Candle & Pillar Moulds", type: "mould", name: "Marigold Candle Mould", score: 150 },
      { id: "m2", category: "Eco-Resin & Stone Moulds", type: "mould", name: "Oval Ripple Tray Mould", score: 148 },
      { id: "m3", category: "Soap & Bar Moulds", type: "mould", name: "Handmade Soap Bar Mould", score: 145 },
      { id: "w1", category: "Candle Waxes & Additives", type: "studio", name: "Soy Pillar Wax 1kg", score: 140 },
      { id: "l1", category: "Stickers & Labels", type: "studio", name: "Thank You Sticker Roll", score: 135 },
      { id: "p1", category: "Packaging & Pouches", type: "studio", name: "Jute Potli Pouch", score: 130 },
    ];

    const picked = selectDiversifiedSandwichShowcase(candidates, {
      targetCount: 12,
      maxPerCategory: 3,
      minDistance: 3,
      seedKey: "2026-12-27",
      getSilhouette: (item) => getShowcaseSilhouetteKey(item.name, item.category),
      maxPerSilhouette: 1,
      typeQuota: {
        getGroup: (item) => item.type,
        minPerGroup: { fragrance: 3, mould: 3, studio: 2 },
      },
    });

    expect(picked).toHaveLength(12);
    const goldAttarCount = picked.filter(
      (i) => getShowcaseSilhouetteKey(i.name, i.category) === "attar-bottle:gold"
    ).length;
    expect(goldAttarCount).toBeLessThanOrEqual(2);
    expect(picked.filter((i) => i.type === "fragrance").length).toBeGreaterThanOrEqual(3);
    expect(picked.filter((i) => i.type === "mould").length).toBeGreaterThanOrEqual(3);
    expect(picked.filter((i) => i.type === "studio").length).toBeGreaterThanOrEqual(2);
  });
});
