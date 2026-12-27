import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import seedData from "@/lib/data/operations-seed-data.json";
import { selectDiversifiedSandwichShowcase } from "@/lib/trending-showcase";

describe("Trending Showcase, Inspired-by Naming, Clean Schema & 5x3 Potli Pouch", () => {
  it("caps any single trending category at <= 3 and enforces >= 2 intervening items between repeats", () => {
    const candidates = [
      // 8 top-trending items all from Attar & Perfume Bottles
      ...Array.from({ length: 8 }, (_, idx) => ({
        id: `attar-bottle-${idx + 1}`,
        category: "Attar & Perfume Bottles",
        type: "studio",
        score: 200 - idx,
      })),
      { id: "frag-1", category: "Fragrance Oils", type: "fragrance", score: 150 },
      { id: "frag-2", category: "Fragrance Oils", type: "fragrance", score: 149 },
      { id: "frag-3", category: "Skin Safe Fragrances", type: "fragrance", score: 148 },
      { id: "frag-4", category: "Fine Fragrances", type: "fragrance", score: 147 },
      { id: "mould-1", category: "Eco-Resin & Stone Moulds", type: "mould", score: 140 },
      { id: "mould-2", category: "Candle & Pillar Moulds", type: "mould", score: 139 },
      { id: "mould-3", category: "Soap & Bar Moulds", type: "mould", score: 138 },
      { id: "mould-4", category: "Resin Art & Casting Moulds", type: "mould", score: 137 },
      { id: "wax-1", category: "Candle & Soap Making", type: "studio", score: 130 },
      { id: "car-1", category: "Car Hanging Diffusers", type: "studio", score: 120 },
      { id: "jar-1", category: "Jars & Tins", type: "studio", score: 110 },
    ];

    const picked = selectDiversifiedSandwichShowcase(candidates, {
      targetCount: 12,
      maxPerCategory: 3,
      minDistance: 3,
      seedKey: "2026-12-27",
      typeQuota: {
        getGroup: (item) => item.type,
        minPerGroup: { fragrance: 3, mould: 3 },
      },
    });

    expect(picked.length).toBeGreaterThanOrEqual(10);
    expect(picked.length).toBeLessThanOrEqual(15);
    expect(picked).toHaveLength(12);

    const catCounts = new Map<string, number>();
    const lastIdx = new Map<string, number>();
    for (let i = 0; i < picked.length; i++) {
      const cat = picked[i].category;
      catCounts.set(cat, (catCounts.get(cat) || 0) + 1);
      const prev = lastIdx.get(cat);
      if (prev !== undefined) {
        expect(i - prev).toBeGreaterThanOrEqual(2);
      }
      lastIdx.set(cat, i);
    }

    expect(catCounts.get("Attar & Perfume Bottles") || 0).toBeLessThanOrEqual(3);
    for (const count of catCounts.values()) {
      expect(count).toBeLessThanOrEqual(3);
    }

    const fragranceCount = picked.filter((i) => i.type === "fragrance").length;
    const mouldCount = picked.filter((i) => i.type === "mould").length;
    expect(fragranceCount).toBeGreaterThanOrEqual(3);
    expect(mouldCount).toBeGreaterThanOrEqual(3);

    // Verify daily rotation changes sequence when seedKey changes
    const nextDay = selectDiversifiedSandwichShowcase(candidates, {
      targetCount: 12,
      maxPerCategory: 3,
      minDistance: 3,
      seedKey: "2026-12-28",
      typeQuota: {
        getGroup: (item) => item.type,
        minPerGroup: { fragrance: 3, mould: 3 },
      },
    });
    expect(nextDay.map((i) => i.id)).not.toEqual(picked.map((i) => i.id));
  });

  it("removes all houseTransferINR / transfer price fields from schema and seed data", () => {
    const schemaSrc = fs.readFileSync(path.join(process.cwd(), "prisma/schema.prisma"), "utf8");
    expect(schemaSrc).not.toMatch(/houseTransferINR/i);

    for (const vl of seedData.variantLinks as Array<Record<string, unknown>>) {
      expect("houseTransferINR" in vl).toBe(false);
    }
    for (const ps of seedData.pricingSchedule as Array<Record<string, unknown>>) {
      expect("houseTransferINR" in ps).toBe(false);
      expect("spreadINR" in ps).toBe(false);
      expect("spreadPct" in ps).toBe(false);
    }
  });

  it("includes (Inspired by ...) on high-end perfume reference formulations DS-01..08 & FRM-086/087", () => {
    const expected = [
      ["DS-01", "Davidoff Cool Water Man"],
      ["DS-02", "Davidoff Cool Water Man"],
      ["DS-03", "Versace Dylan Blue"],
      ["DS-04", "Versace Eros"],
      ["DS-05", "Versace Bright Crystal"],
      ["DS-06", "Burberry Weekend Men"],
      ["DS-07", "Versace Bright Crystal"],
      ["DS-08", "Acqua Di Gio"],
      ["FRM-086", "Kayali Vanilla 28"],
      ["FRM-087", "Tom Ford Tobacco Vanille"],
    ];

    for (const [code, brand] of expected) {
      const f = seedData.formulations.find((row) => row.code === code);
      expect(f, `Missing formulation ${code}`).toBeDefined();
      expect(f?.commercialName).toContain(`(Inspired by ${brand})`);
    }
  });

  it("exports product 0fe94d2f-db91-4437-b2f1-e5bd6e6e6f5a with 5x3 name, ₹20/₹220/₹800 Natural & Cream variants, and studio images", () => {
    const productsPath = path.join(process.cwd(), "src/lib/data/products.json");
    const products = JSON.parse(fs.readFileSync(productsPath, "utf8")) as Array<Record<string, unknown>>;
    const pouch = products.find((p) => p.id === "0fe94d2f-db91-4437-b2f1-e5bd6e6e6f5a");
    expect(pouch).toBeDefined();
    expect(String(pouch?.name || "").toLowerCase()).toContain(
      "5 × 3 inch, perfect for car freshener and attar bottles"
    );
    expect(pouch?.inStock).toBe(true);
    expect(pouch?.isQuoteOnly).toBe(false);
    expect(pouch?.price).toBe(20);

    const images = (pouch?.images as string[]) || [];
    expect(images).toContain("/images/products/pouch-natural-5x3.webp");
    expect(images).toContain("/images/products/pouch-cream-gold-5x3.webp");
    expect(fs.existsSync(path.join(process.cwd(), "public/images/products/pouch-natural-5x3.webp"))).toBe(true);
    expect(fs.existsSync(path.join(process.cwd(), "public/images/products/pouch-cream-gold-5x3.webp"))).toBe(true);

    const variants = (pouch?.variants as Array<Record<string, unknown>>) || [];
    expect(variants).toHaveLength(6);
    expect(variants.map((v) => v.size)).toEqual(
      expect.arrayContaining([
        "1 pc / Natural",
        "1 pc / Cream",
        "Pack of 12 pcs / Natural",
        "Pack of 12 pcs / Cream",
        "Pack of 50 pcs / Natural",
        "Pack of 50 pcs / Cream",
      ])
    );
    expect(variants.find((v) => v.size === "1 pc / Natural")?.price).toBe(20);
    expect(variants.find((v) => v.size === "Pack of 12 pcs / Cream")?.price).toBe(220);
    expect(variants.find((v) => v.size === "Pack of 50 pcs / Natural")?.price).toBe(800);
  });
});
