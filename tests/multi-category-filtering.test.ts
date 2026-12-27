import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  computeCatalogFacets,
  filterAndSortCatalogProducts,
  getSecondaryCategories,
} from "@/lib/product-filters";

describe("Multi-category suitable-for filtering (zero duplicate URLs)", () => {
  const sampleProducts = [
    {
      id: "multi-1",
      name: "Baby Shower Mould — Candle, Chocolate & Baking",
      category: "Culinary & Fondant Moulds",
      department: "Precision Studio Moulds",
      price: 250,
      inStock: true,
      tags: [
        "suitable-for:Candle & Pillar Moulds",
        "suitable-for:Soap & Bar Moulds",
      ],
    },
    {
      id: "single-1",
      name: "Ribbed Pillar Candle Mould",
      category: "Candle & Pillar Moulds",
      department: "Precision Studio Moulds",
      price: 199,
      inStock: true,
      tags: [],
    },
  ];

  it("extracts deduplicated secondary categories excluding the primary category", () => {
    expect(getSecondaryCategories(sampleProducts[0])).toEqual([
      "Candle & Pillar Moulds",
      "Soap & Bar Moulds",
    ]);
  });

  it("shows multi-use mould in every matching category filter and facet count", () => {
    const candleRes = filterAndSortCatalogProducts(sampleProducts, {
      category: "Candle & Pillar Moulds",
    });
    expect(candleRes.items.map((x) => x.id)).toContain("multi-1");
    expect(candleRes.items.map((x) => x.id)).toContain("single-1");

    const soapRes = filterAndSortCatalogProducts(sampleProducts, {
      category: "Soap & Bar Moulds",
    });
    expect(soapRes.items.map((x) => x.id)).toEqual(["multi-1"]);

    const culinaryRes = filterAndSortCatalogProducts(sampleProducts, {
      category: "Culinary & Fondant Moulds",
    });
    expect(culinaryRes.items.map((x) => x.id)).toEqual(["multi-1"]);

    const facets = computeCatalogFacets(sampleProducts);
    expect(facets.categories["Candle & Pillar Moulds"]).toBe(2);
    expect(facets.categories["Soap & Bar Moulds"]).toBe(1);
    expect(facets.categories["Culinary & Fondant Moulds"]).toBe(1);
  });

  it("backfills real suitable-for tags onto multi-use moulds in products.json without losing active products", () => {
    const raw = fs.readFileSync(path.resolve(process.cwd(), "src/lib/data/products.json"), "utf8");
    const products = JSON.parse(raw) as Array<{ id: string; category: string; tags?: string[] }>;
    // 6,281 - 47 unmatched readymade bases removed per v6 live inventory reconciliation = 6,234
    expect(products.length).toBeGreaterThanOrEqual(6234);

    const babyShawl = products.find((p) => p.id === "c5521516-6e7a-496d-b5da-132fdacd3871");
    expect(babyShawl?.tags).toContain("suitable-for:Candle & Pillar Moulds");
    expect(babyShawl?.tags).toContain("suitable-for:Soap & Bar Moulds");
  });
});
